import { beforeEach, describe, expect, test } from 'vitest';
import { createGame, DEFAULT_SETTINGS } from '../../src/engine/game';
import type { Round, RoundResult } from '../../src/engine/types';
import { EMPTY_STATS, addGame, addRound, loadStats, saveStats } from '../../src/ui/stats';

beforeEach(() => localStorage.clear());

const { round } = createGame(DEFAULT_SETTINGS, 1);

function finished(result: Partial<RoundResult>, usedUndo = false): Round {
  return {
    ...round,
    usedUndo,
    result: {
      outcome: 'matched',
      movesUsed: 6,
      optimal: 6,
      point: true,
      bidTooHigh: false,
      perfectRead: false,
      ...result,
    },
  };
}

describe('addRound', () => {
  test('counts points, perfect reads and the best streak', () => {
    const win = finished({ perfectRead: true });
    const loss = finished({ point: false, outcome: 'gaveUp', movesUsed: 2 });
    const stats = [win, win, win, loss, win].reduce((s, r) => addRound(s, 1, r), EMPTY_STATS);
    expect(stats[1]).toMatchObject({
      rounds: 5,
      points: 4,
      perfectReads: 4,
      solved: 4,
      streak: 1,
      bestStreak: 3,
    });
  });

  test('averages moves above optimal only over cards solved without undo', () => {
    const rounds = [
      finished({ movesUsed: 9, point: false }),
      finished({ movesUsed: 7 }),
      finished({ movesUsed: 8, point: false }, true),
      finished({ outcome: 'gaveUp', movesUsed: 1, point: false }),
    ];
    const stats = rounds.reduce((s, r) => addRound(s, 1, r), EMPTY_STATS);
    expect(stats[1]).toMatchObject({ rounds: 4, solved: 2, extraMoves: 4 });
  });

  test('keeps levels apart and adds them up under all', () => {
    let stats = addRound(EMPTY_STATS, 1, finished({}));
    stats = addRound(stats, 3, finished({}));
    stats = addGame(stats, 3);
    expect(stats[1]).toMatchObject({ rounds: 1, games: 0, bestStreak: 1 });
    expect(stats[2].rounds).toBe(0);
    expect(stats[3]).toMatchObject({ rounds: 1, games: 1, bestStreak: 1 });
    expect(stats.all).toMatchObject({ rounds: 2, games: 1, bestStreak: 2 });
  });
});

describe('storage', () => {
  test('round-trips', () => {
    const stats = addGame(addRound(EMPTY_STATS, 2, finished({})), 2);
    saveStats(stats);
    expect(loadStats()).toEqual(stats);
  });

  test('damaged data counts as 0', () => {
    for (const data of ['{', 'null', '[]', '7', '{"1":{"rounds":"x"},"all":null}']) {
      localStorage.setItem('royal-study/stats', data);
      expect(loadStats()).toEqual(EMPTY_STATS);
    }
  });
});
