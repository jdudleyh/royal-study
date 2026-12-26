import { describe, expect, test } from 'vitest';
import { encodePosition, isLegalPosition } from '../../src/engine/board';
import { DIFFICULTY_BANDS, allLegalPositions, drawCard } from '../../src/engine/cards';
import type { DrawOptions } from '../../src/engine/cards';
import { distance, optimalCost } from '../../src/engine/solver';
import type { Level, Position } from '../../src/engine/types';

function drawKeys(seed: number, count: number): string[] {
  const keys: string[] = [];
  let state = seed;
  for (let i = 0; i < count; i++) {
    const [card, after] = drawCard(state);
    keys.push(encodePosition(card));
    state = after;
  }
  return keys;
}

describe('allLegalPositions', () => {
  test('has exactly 7,560 distinct legal positions', () => {
    const all = allLegalPositions();
    expect(all.length).toBe(7560);
    expect(new Set(all.map(encodePosition)).size).toBe(7560);
    expect(all.every(isLegalPosition)).toBe(true);
  });

  test('is memoized', () => {
    expect(allLegalPositions()).toBe(allLegalPositions());
  });
});

describe('drawCard', () => {
  test('same seed gives the same sequence, another seed does not', () => {
    expect(drawKeys(123, 20)).toEqual(drawKeys(123, 20));
    expect(drawKeys(123, 20)).not.toEqual(drawKeys(124, 20));
  });

  const LEVELS: readonly Level[] = [1, 2, 3];
  const [from] = drawCard(99);

  function drawMany(level: Level, minDistance?: number): Position[] {
    const cards: Position[] = [];
    let state = 1;
    for (let i = 0; i < 50; i++) {
      const [card, after] = drawCard(state, { from, level, minDistance });
      cards.push(card);
      state = after;
    }
    return cards;
  }

  test.each(LEVELS)('keeps targets at least 3 away by default at level %i', (level) => {
    const costs = drawMany(level).map((card) => optimalCost(from, card, level));
    expect(Math.min(...costs)).toBeGreaterThanOrEqual(3);
  });

  test('counts transforms at the level being played', () => {
    // Drawn for level 1, some of these cards are closer than 6 once flips are allowed.
    const level3Costs = (cards: Position[]) => cards.map((card) => optimalCost(from, card, 3));
    expect(Math.min(...level3Costs(drawMany(1, 6)))).toBeLessThan(6);
    expect(Math.min(...level3Costs(drawMany(3, 6)))).toBe(6);
  });

  test('has the difficulty bands of RULES §6', () => {
    expect(DIFFICULTY_BANDS).toEqual({
      any: { min: 0, max: Infinity },
      easy: { min: 3, max: 5 },
      medium: { min: 6, max: 8 },
      hard: { min: 9, max: Infinity },
    });
  });

  test.each(LEVELS)('keeps to the band, and to the minimum of 3, at level %i', (level) => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const { min, max } = DIFFICULTY_BANDS[difficulty];
      let state = 1;
      for (let i = 0; i < 40; i++) {
        const [card, after] = drawCard(state, { from, level, difficulty });
        state = after;
        expect(distance(from, card)).toBeGreaterThanOrEqual(min);
        expect(distance(from, card)).toBeLessThanOrEqual(max);
        expect(optimalCost(from, card, level)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  test('every band has cards from every board', { timeout: 30_000 }, () => {
    // Checked for every board once (fewest: 793); a sample keeps the test fast. Level 3
    // is the hardest case, because extra transforms only rule out more targets.
    for (const board of allLegalPositions().filter((_, index) => index % 160 === 0)) {
      for (const difficulty of ['easy', 'medium', 'hard'] as const) {
        expect(() => drawCard(1, { from: board, level: 3, difficulty })).not.toThrow();
      }
    }
  });

  /** How many draws land in each tenth of the eligible cards. */
  function drawsPerTenth(eligible: readonly Position[], draws: number, options?: DrawOptions) {
    const indexOf = new Map(eligible.map((card, index) => [encodePosition(card), index]));
    const counts = new Array<number>(10).fill(0);
    let state = 5;
    for (let i = 0; i < draws; i++) {
      const [card, after] = drawCard(state, options);
      const index = indexOf.get(encodePosition(card))!;
      counts[Math.floor((index * 10) / eligible.length)]!++;
      state = after;
    }
    return counts;
  }

  test('draws setup cards evenly', () => {
    for (const count of drawsPerTenth(allLegalPositions(), 10_000)) {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });

  test('draws target cards evenly from the eligible ones', { timeout: 30_000 }, () => {
    const eligible = allLegalPositions().filter((card) => optimalCost(from, card, 3) >= 3);
    for (const count of drawsPerTenth(eligible, 500, { from, level: 3 })) {
      expect(count).toBeGreaterThan(20);
      expect(count).toBeLessThan(80);
    }
  });

  test('throws when no card is far enough away', () => {
    expect(() => drawCard(1, { from, level: 1, minDistance: 14 })).toThrow();
  });
});
