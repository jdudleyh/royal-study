import { describe, expect, test } from 'vitest';
import { DEFAULT_SETTINGS, applyAction, createGame, replay } from '../../src/engine/game';
import { decodeGame, encodeGame, sharedGame } from '../../src/engine/serialize';
import { solve } from '../../src/engine/solver';
import type { Action, GameState, Level, Puzzle, Settings } from '../../src/engine/types';

function act(state: GameState, ...actions: Action[]): GameState {
  return actions.reduce((current, action) => {
    const result = applyAction(current, action);
    if (!result.ok) throw new Error(result.reason);
    return result.state;
  }, state);
}

const giveUpCard = (state: GameState) =>
  act(state, { type: 'bid', value: 5 }, { type: 'giveUp' }, { type: 'nextRound' });

function solveCard(state: GameState): GameState {
  const { startBoard, target } = state.round;
  const { cost, transformOps, moves } = solve(startBoard, target, state.settings.level);
  return act(
    state,
    { type: 'bid', value: cost },
    ...transformOps.map((op): Action => ({ type: 'transform', op })),
    ...moves.map(({ piece, to }): Action => ({ type: 'move', piece, to })),
    { type: 'nextRound' },
  );
}

/** Plays to the end, solving every card but the given ones. */
function play(start: GameState, givenUp: readonly number[]): GameState {
  let state = start;
  while (state.phase !== 'gameOver') {
    state = givenUp.includes(state.history.length) ? giveUpCard(state) : solveCard(state);
  }
  return state;
}

const cardsOf = ({ history }: GameState) =>
  history.map(({ startBoard, target }) => ({ from: startBoard, target }));

function open(code: string): Settings {
  const game = decodeGame(code);
  if (!game) throw new Error(`Bad code: ${code}`);
  return { ...DEFAULT_SETTINGS, ...game, maxCards: game.cards.length };
}

const original = play(createGame({ ...DEFAULT_SETTINGS, level: 3, maxCards: 5 }, 12), [1, 3]);
const code = encodeGame(sharedGame(original));

describe('game codes', () => {
  test('round-trip with every level, mode and timer', () => {
    const { cards } = sharedGame(original);
    for (const level of [1, 2, 3] as Level[]) {
      for (const mode of ['practice', 'challenge'] as const) {
        for (const studyTimerSeconds of [null, 30, 120]) {
          const game = { level, mode, studyTimerSeconds, cards };
          expect(decodeGame(encodeGame(game))).toEqual(game);
        }
      }
    }
  });

  test('anything malformed or illegal gives null', () => {
    const [head, digits = ''] = code.split('-');
    const start = digits.slice(0, 5);
    const bad = ['', 'x', `${head}-`, code.slice(0, -1), `${code}0`, `4p0-${digits}`, `1x0-${digits}`];
    bad.push(`1p-${digits}`, `${code}${start}${start}`, `${code}${start}00000`, `${code}${start}65410`);
    for (const value of bad) expect(decodeGame(value), value).toBeNull();
  });
});

describe('a shared game', () => {
  test('has the same cards and starting positions, whatever happens on each', () => {
    for (const givenUp of [[], [0], [0, 2, 4], [0, 1, 2, 3, 4]]) {
      const copy = play(createGame(open(code), 0), givenUp);
      expect(cardsOf(copy)).toEqual(cardsOf(original));
      expect(copy.score).toBe(5 - givenUp.length);
      expect(replay(copy.settings, 0, copy.actionLog)).toEqual({ ok: true, state: copy });
    }
  });

  test('puts the board on the next starting position after giving up mid-way', () => {
    const copy = giveUpCard(createGame(open(code), 0));
    expect(copy.board).toEqual(original.history[1]!.startBoard);
    expect(copy.round.startBoard).toEqual(copy.board);
  });

  test('ends early at the target points, and shares all its cards again', () => {
    const long = play(createGame({ ...DEFAULT_SETTINGS, maxCards: 10 }, 3), [0, 1, 2]);
    expect(long.history).toHaveLength(9);
    const longCode = encodeGame(sharedGame(long));
    const copy = play(createGame(open(longCode), 0), []);
    expect(copy.score).toBe(6);
    expect(copy.history).toHaveLength(6);
    expect(encodeGame(sharedGame(copy))).toBe(longCode);
  });

  test('bad cards are rejected without throwing', () => {
    const settings = open(code);
    const [card] = settings.cards!;
    const bad: unknown[] = [undefined, 'x', {}, [], [null], [{ from: card!.from, target: card!.from }]];
    for (const cards of bad) {
      const maxCards = Array.isArray(cards) ? cards.length : 1;
      expect(replay({ ...settings, maxCards, cards: cards as Puzzle[] }, 0, []).ok).toBe(false);
    }
    expect(replay({ ...settings, maxCards: 4 }, 0, []).ok).toBe(false);
    expect(replay({ ...settings, puzzle: card! }, 0, []).ok).toBe(false);
  });
});
