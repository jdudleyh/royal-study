import { describe, expect, test } from 'vitest';
import { computerAction, computerPlan } from '../../src/engine/computer';
import type { Skill } from '../../src/engine/computer';
import { DEFAULT_DUEL_SETTINGS, applyDuelAction, createDuel } from '../../src/engine/duel';
import type { DuelAction, DuelState, Player } from '../../src/engine/duel';
import { optimalCost } from '../../src/engine/solver';
import type { Level } from '../../src/engine/types';

const SKILLS: readonly Skill[] = ['novice', 'club', 'master'];

function apply(state: DuelState, action: DuelAction | null): DuelState {
  if (!action) throw new Error('Nothing to do');
  const result = applyDuelAction(state, action);
  if (!result.ok) throw new Error(`${action.type}: ${result.reason}`);
  return result.state;
}

function games(count: number, level: Level = 1): DuelState[] {
  return Array.from({ length: count }, (_, i) =>
    createDuel({ ...DEFAULT_DUEL_SETTINGS, level }, 100 + i),
  );
}

const optimalOf = ({ round, settings }: DuelState) =>
  optimalCost(round.startBoard, round.target, settings.level);

/** What the computer does about a call by the other player. */
function answer(state: DuelState, skill: Skill, value: number): DuelAction | null {
  return computerAction(apply(state, { type: 'call', player: 0, value }), skill, 1);
}

test.each([1, 2, 3] as Level[])('never loses a round it executes, at level %i', (level) => {
  for (const skill of SKILLS) {
    for (let state of games(8, level)) {
      state = apply(apply(state, computerAction(state, skill, 1)), { type: 'pass', player: 0 });
      while (state.phase === 'executing') state = apply(state, computerAction(state, skill, 1));
      expect(state.round.result).toMatchObject({ winner: 1, outcome: 'matched' });
      expect(state.round.result!.movesUsed).toBe(optimalOf(state));
    }
  }
});

describe('its number', () => {
  test.each([
    ['novice', [2, 3, 4]],
    ['club', [0, 1, 2]],
    ['master', [0]],
  ] as const)('%s is above optimal by one of %j', (skill, expected) => {
    const extras = games(40).map((s) => computerPlan(s, skill, 1).estimate - optimalOf(s));
    expect([...new Set(extras)].sort()).toEqual(expected);
  });

  test('is the same every time the same game is played', () => {
    const [state] = games(1);
    const plan = computerPlan(state!, 'novice', 1);
    const called = apply(state!, { type: 'call', player: 0, value: 20 });
    expect(computerPlan(called, 'novice', 1)).toEqual(plan);
  });

  test('takes longer on harder cards, and better players are faster', () => {
    const mean = (skill: Skill) =>
      games(40).reduce((sum, s) => sum + computerPlan(s, skill, 1).thinkSeconds, 0) / 40;
    expect(mean('novice')).toBeGreaterThan(mean('club'));
    expect(mean('club')).toBeGreaterThan(mean('master'));
  });
});

describe('challenging', () => {
  test('master beats any call above optimal, and only those', () => {
    for (const state of games(20)) {
      const optimal = optimalOf(state);
      expect(answer(state, 'master', optimal + 1)).toMatchObject({ type: 'challenge', value: optimal });
      expect(answer(state, 'master', optimal)).toEqual({ type: 'pass', player: 1 });
    }
  });

  test('club beats a call exactly when its own number is lower', () => {
    for (const state of games(20)) {
      const { estimate } = computerPlan(state, 'club', 1);
      expect(answer(state, 'club', estimate + 1)).toMatchObject({ type: 'challenge', value: estimate });
      expect(answer(state, 'club', estimate)?.type).toBe('pass');
    }
  });

  test('novice sometimes misses a narrow chance, but never an absurdly high call', () => {
    const answers = games(40).map((s) => answer(s, 'novice', computerPlan(s, 'novice', 1).estimate + 1));
    expect(new Set(answers.map((action) => action?.type))).toEqual(new Set(['pass', 'challenge']));
    for (const state of games(40)) expect(answer(state, 'novice', 99)?.type).toBe('challenge');
  });
});

/** Plays two computers against each other; whoever knows its number first calls. */
function playMatch(skills: readonly [Skill, Skill], seed: number): DuelState {
  let state = createDuel(DEFAULT_DUEL_SETTINGS, seed);
  while (state.phase !== 'gameOver') {
    const seconds = ([0, 1] as const).map((p) => computerPlan(state, skills[p], p).thinkSeconds);
    const first: Player = seconds[0]! <= seconds[1]! ? 0 : 1;
    const turn = ([first, first === 0 ? 1 : 0] as const)
      .map((p) => computerAction(state, skills[p], p))
      .find((action) => action !== null);
    state = apply(state, turn ?? { type: 'nextRound' });
  }
  return state;
}

test('better players win more matches', { timeout: 30_000 }, () => {
  const wins = (skills: readonly [Skill, Skill]) =>
    Array.from({ length: 10 }, (_, seed) => playMatch(skills, seed)).filter(
      ({ scores }) => scores[0] > scores[1],
    ).length;
  expect(wins(['master', 'club'])).toBeGreaterThanOrEqual(8);
  expect(wins(['club', 'novice'])).toBeGreaterThanOrEqual(8);
});
