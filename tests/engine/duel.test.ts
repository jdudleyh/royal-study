import { describe, expect, test } from 'vitest';
import { DEFAULT_DUEL_SETTINGS, applyDuelAction, createDuel, replayDuel } from '../../src/engine/duel';
import type { DuelAction, DuelSettings, DuelState, Player } from '../../src/engine/duel';
import { legalMoves } from '../../src/engine/moves';
import { solutionFrames } from '../../src/engine/solutionFrames';
import type { Level } from '../../src/engine/types';

function start(settings: Partial<DuelSettings> = {}, seed = 42): DuelState {
  return createDuel({ ...DEFAULT_DUEL_SETTINGS, ...settings }, seed);
}

function play(state: DuelState, ...actions: DuelAction[]): DuelState {
  return actions.reduce((current, action) => {
    const result = applyDuelAction(current, action);
    if (!result.ok) throw new Error(`${action.type}: ${result.reason}`);
    return result.state;
  }, state);
}

function expectRejected(state: DuelState, action: unknown): void {
  const result = applyDuelAction(state, action as DuelAction);
  expect(result, JSON.stringify(action)).toEqual({ ok: false, reason: expect.any(String) });
}

function solution({ round, settings }: DuelState, player: Player): DuelAction[] {
  return solutionFrames(round.startBoard, round.target, settings.level).flatMap(
    ({ step }): DuelAction[] => {
      if (!step) return [];
      if (step.type === 'transform') return [{ type: 'transform', player, op: step.op }];
      return [{ type: 'move', player, piece: step.move.piece, to: step.move.to }];
    },
  );
}

const call = (player: Player, value: number): DuelAction => ({ type: 'call', player, value });
const challenge = (player: Player, value: number): DuelAction => ({
  type: 'challenge',
  player,
  value,
});

describe('bidding, RULES §5', () => {
  test('either player may call first, once', () => {
    for (const player of [0, 1] as const) {
      const state = play(start(), call(player, 9));
      expect(state).toMatchObject({ phase: 'answering', round: { call: { player, value: 9 } } });
      expectRejected(state, call(0, 8));
      expectRejected(state, call(1, 8));
    }
  });

  test('a challenge must be strictly lower and come from the other player', () => {
    const state = play(start(), call(0, 9));
    expectRejected(state, challenge(1, 9));
    expectRejected(state, challenge(1, 10));
    expectRejected(state, challenge(1, 0));
    expectRejected(state, challenge(0, 8));
    const challenged = play(state, challenge(1, 8));
    expect(challenged.phase).toBe('executing');
    expectRejected(challenged, challenge(0, 7)); // one challenge per round
  });

  test('without a challenge the caller executes', () => {
    const called = play(start(), call(0, 9));
    expectRejected(called, { type: 'pass', player: 0 });
    for (const end of [{ type: 'pass', player: 1 }, { type: 'timeout' }] as DuelAction[]) {
      const state = play(called, end);
      expect(state.phase).toBe('executing');
      const { piece, to } = legalMoves(state.board)[0]!;
      expectRejected(state, { type: 'move', player: 1, piece, to });
      play(state, { type: 'move', player: 0, piece, to });
    }
  });
});

describe('scoring, RULES §5', () => {
  test.each([1, 2, 3] as Level[])('keeping the bid wins the round at level %i', (level) => {
    for (const player of [0, 1] as const) {
      const state = start({ level });
      const plan = solution(state, player);
      const other = player === 0 ? 1 : 0;
      const called = play(state, call(player, plan.length), { type: 'timeout' }, ...plan);
      const beaten = play(state, call(other, plan.length + 1), challenge(player, plan.length), ...plan);
      for (const end of [called, beaten]) {
        expect(end.phase).toBe('roundOver');
        expect(end.scores[player]).toBe(1);
        expect(end.scores[other]).toBe(0);
        expect(end.round.result).toEqual({
          winner: player,
          outcome: 'matched',
          movesUsed: plan.length,
          optimal: plan.length,
        });
      }
    }
  });

  test('the round goes to the other player once the bid cannot be kept', () => {
    const state = start();
    const plan = solution(state, 1);
    const short = play(state, call(0, 9), challenge(1, plan.length - 1), ...plan.slice(0, -2));
    expect(short.phase).toBe('executing');
    const over = play(short, plan.at(-2)!);
    expect(over.round.result).toMatchObject({ winner: 0, outcome: 'overBid' });
    expect(over.scores).toEqual([1, 0]);
  });

  test('giving up loses the round', () => {
    const state = play(start(), call(1, 9), { type: 'pass', player: 0 });
    expectRejected(state, { type: 'giveUp', player: 0 });
    const over = play(state, { type: 'giveUp', player: 1 });
    expect(over.round.result).toMatchObject({ winner: 0, outcome: 'gaveUp' });
  });

  test('the first to 6 points wins, however many cards it takes', () => {
    let state = start();
    for (let card = 1; card <= 11; card++) {
      const loser: Player = card % 2 === 0 ? 0 : 1;
      expect(state.phase).toBe('studying');
      state = play(state, call(loser, 9), { type: 'timeout' }, { type: 'giveUp', player: loser });
      state = play(state, { type: 'nextRound' });
    }
    expect(state).toMatchObject({ phase: 'gameOver', scores: [6, 5] });
    expectRejected(state, { type: 'nextRound' });
    expect(replayDuel(state.settings, state.seed, state.actionLog)).toEqual({ ok: true, state });
  });

  test('the next card starts from where the pieces stand', () => {
    const state = play(start(), call(0, 9), { type: 'timeout' });
    const { piece, to } = legalMoves(state.board)[0]!;
    const moved = play(state, { type: 'move', player: 0, piece, to }, { type: 'giveUp', player: 0 });
    const next = play(moved, { type: 'nextRound' });
    expect(next.round.startBoard).toEqual(moved.board);
  });
});

test('corrupt data is reported, not thrown', () => {
  const good = DEFAULT_DUEL_SETTINGS;
  const bad: unknown[] = [
    null,
    {},
    { ...good, level: 4 },
    { ...good, difficulty: 'x' },
    { ...good, answerSeconds: 0 },
    { ...good, targetPoints: 0 },
  ];
  for (const settings of bad) expect(replayDuel(settings as DuelSettings, 1, []).ok).toBe(false);
  expect(replayDuel(good, 1.5, []).ok).toBe(false);
  expect(replayDuel(good, 1, null as unknown as DuelAction[]).ok).toBe(false);
  for (const action of [null, 'x', {}, { type: 'call', player: 2, value: 3 }, call(0, 1.5)]) {
    expectRejected(start(), action);
  }
});
