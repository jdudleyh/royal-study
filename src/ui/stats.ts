import type { Level, Round } from '../engine/types';

const STATS_KEY = 'royal-study/stats';

export type Tally = Readonly<{
  /** Games played to the end. */
  games: number;
  rounds: number;
  points: number;
  perfectReads: number;
  /** Rounds solved without undo, and their total moves above optimal. */
  solved: number;
  extraMoves: number;
  /** Points in a row: now, and the best ever. */
  streak: number;
  bestStreak: number;
}>;

/** One tally per level and one for everything. */
export type Stats = Readonly<Record<'all' | Level, Tally>>;

const EMPTY_TALLY: Tally = {
  games: 0,
  rounds: 0,
  points: 0,
  perfectReads: 0,
  solved: 0,
  extraMoves: 0,
  streak: 0,
  bestStreak: 0,
};

export const EMPTY_STATS: Stats = {
  all: EMPTY_TALLY,
  1: EMPTY_TALLY,
  2: EMPTY_TALLY,
  3: EMPTY_TALLY,
};

function update(stats: Stats, level: Level, change: (tally: Tally) => Tally): Stats {
  return { ...stats, all: change(stats.all), [level]: change(stats[level]) };
}

export function addRound(stats: Stats, level: Level, { result, usedUndo }: Round): Stats {
  if (!result) return stats;
  // Undo hides the moves that were taken back, so those rounds can't be averaged.
  const counts = result.outcome === 'matched' && !usedUndo;
  return update(stats, level, (tally) => {
    const streak = result.point ? tally.streak + 1 : 0;
    return {
      ...tally,
      rounds: tally.rounds + 1,
      points: tally.points + (result.point ? 1 : 0),
      perfectReads: tally.perfectReads + (result.perfectRead ? 1 : 0),
      solved: tally.solved + (counts ? 1 : 0),
      extraMoves: tally.extraMoves + (counts ? result.movesUsed - result.optimal : 0),
      streak,
      bestStreak: Math.max(tally.bestStreak, streak),
    };
  });
}

export function addGame(stats: Stats, level: Level): Stats {
  return update(stats, level, (tally) => ({ ...tally, games: tally.games + 1 }));
}

function readTally(value: unknown): Tally {
  const saved = (typeof value === 'object' && value !== null ? value : {}) as Partial<Tally>;
  const entries = Object.keys(EMPTY_TALLY).map((key) => {
    const count = saved[key as keyof Tally];
    return [key, Number.isFinite(count) ? count : 0];
  });
  return Object.fromEntries(entries) as Tally;
}

/** Never throws; anything missing or damaged counts as 0. */
export function loadStats(): Stats {
  try {
    const saved = JSON.parse(localStorage.getItem(STATS_KEY) ?? '{}') as Partial<Stats> | null;
    return {
      all: readTally(saved?.all),
      1: readTally(saved?.[1]),
      2: readTally(saved?.[2]),
      3: readTally(saved?.[3]),
    };
  } catch {
    return EMPTY_STATS;
  }
}

export function saveStats(stats: Stats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Not saved; the game works without stats.
  }
}
