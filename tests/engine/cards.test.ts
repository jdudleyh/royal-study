import { describe, expect, test } from 'vitest';
import { encodePosition, isLegalPosition } from '../../src/engine/board';
import { allLegalPositions, drawCard } from '../../src/engine/cards';
import { optimalCost } from '../../src/engine/solver';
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

  test('throws when no card is far enough away', () => {
    expect(() => drawCard(1, { from, level: 1, minDistance: 14 })).toThrow();
  });
});
