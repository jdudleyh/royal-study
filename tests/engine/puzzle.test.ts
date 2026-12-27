import { describe, expect, test } from 'vitest';
import { drawCard } from '../../src/engine/cards';
import { DEFAULT_SETTINGS, applyAction, createGame, replay } from '../../src/engine/game';
import { decodePuzzle, encodePuzzle } from '../../src/engine/serialize';
import { optimalCost, solve } from '../../src/engine/solver';
import type { Action, Level, Puzzle, Settings } from '../../src/engine/types';

const [from, next] = drawCard(8);
const [target] = drawCard(next, { from, level: 1 });
const puzzle: Puzzle = { from, target };
const settings: Settings = { ...DEFAULT_SETTINGS, maxCards: 1, targetPoints: 1, puzzle };

describe('puzzle codes', () => {
  test('round-trip at every level', () => {
    for (const level of [1, 2, 3] as Level[]) {
      expect(decodePuzzle(encodePuzzle(level, puzzle))).toEqual({ level, puzzle });
    }
  });

  test('anything malformed, illegal or already solved gives null', () => {
    const good = encodePuzzle(1, puzzle);
    const [, start] = good.split('-');
    const bad = ['', 'x', good.slice(0, -1), `${good}0`, good.replace(/^1/, '4'), `1-${start}-${start}`];
    bad.push(`1-${start}-00000`, `1-${start}-99999`, `1-${start}-65410`); // clash, off board, bishop on light
    for (const code of bad) expect(decodePuzzle(code), code).toBeNull();
  });
});

describe('a puzzle game', () => {
  test('plays exactly the given card, then ends', () => {
    let state = createGame(settings, 0);
    expect(state.board).toEqual(from);
    expect(state.round).toMatchObject({ startBoard: from, target, card: target });
    const actions: Action[] = [
      { type: 'bid', value: optimalCost(from, target, 1) },
      ...solve(from, target, 1).moves.map(({ piece, to }): Action => ({ type: 'move', piece, to })),
      { type: 'nextRound' },
    ];
    for (const action of actions) {
      const result = applyAction(state, action);
      if (!result.ok) throw new Error(result.reason);
      state = result.state;
    }
    expect(state).toMatchObject({ phase: 'gameOver', score: 1 });
    expect(replay(settings, 0, actions)).toEqual({ ok: true, state });
  });

  test('bad puzzles are rejected without throwing', () => {
    const bad: unknown[] = [
      undefined,
      'x',
      {},
      { from, target: null },
      { from, target: from },
      { from, target: { ...target, K: 9 } },
      { from, target: { ...target, K: target.Q } },
    ];
    for (const value of bad) {
      expect(replay({ ...settings, puzzle: value as Puzzle }, 0, []).ok).toBe(false);
    }
    expect(replay({ ...settings, maxCards: 2 }, 0, []).ok).toBe(false);
  });
});
