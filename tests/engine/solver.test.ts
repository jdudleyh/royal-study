import { describe, expect, test } from 'vitest';
import { decodePosition, encodePosition } from '../../src/engine/board';
import { allLegalPositions, drawCard } from '../../src/engine/cards';
import { applyMove, legalMoves } from '../../src/engine/moves';
import {
  bfsFrom,
  distance,
  optimalCost,
  solve,
  targetsCloserThan,
} from '../../src/engine/solver';
import { applyTransform } from '../../src/engine/transforms';
import type { Level, Position } from '../../src/engine/types';

const LEVELS: readonly Level[] = [1, 2, 3];
const BOX_PHOTO: Position = { K: 6, Q: 5, R: 4, B: 0, N: 1 };

function randomPairs(seed: number, count: number): [Position, Position][] {
  const pairs: [Position, Position][] = [];
  let rng = seed;
  for (let i = 0; i < count; i++) {
    const [from, afterFrom] = drawCard(rng);
    const [target, afterTarget] = drawCard(afterFrom);
    pairs.push([from, target]);
    rng = afterTarget;
  }
  return pairs;
}

describe('bfsFrom and distance', () => {
  test('reach all 7,560 positions, none more than 13 moves away', () => {
    const all = allLegalPositions();
    for (const index of [0, 1234, 4000, 7559]) {
      const distances = bfsFrom(all[index]!);
      expect(distances.size).toBe(7560);
      expect(Math.max(...distances.values())).toBeLessThanOrEqual(13);
    }
  });

  test('are 0 to itself, 1 to each neighbor, and symmetric', () => {
    expect(distance(BOX_PHOTO, BOX_PHOTO)).toBe(0);
    for (const move of legalMoves(BOX_PHOTO)) {
      expect(distance(BOX_PHOTO, applyMove(BOX_PHOTO, move))).toBe(1);
    }
    for (const [from, target] of randomPairs(5, 5)) {
      expect(distance(from, target)).toBe(distance(target, from));
    }
  });

  test('reach the maximum of 13 for the RULES §7 example', () => {
    const from: Position = { K: 0, Q: 1, R: 3, B: 6, N: 5 };
    const to: Position = { K: 6, Q: 8, R: 2, B: 0, N: 3 };
    expect(distance(from, to)).toBe(13);
    expect(Math.max(...bfsFrom(from).values())).toBe(13);
  });

  test('throw for an unreachable position', () => {
    expect(() => distance(BOX_PHOTO, { K: 6, Q: 5, R: 1, B: 0, N: 4 })).toThrow();
  });
});

describe('optimalCost', () => {
  test('uses a transform only when the level allows it', () => {
    const rotated = applyTransform(BOX_PHOTO, 'rotCW');
    const flipped = applyTransform(BOX_PHOTO, 'flipH');
    expect(optimalCost(BOX_PHOTO, rotated, 1)).toBe(distance(BOX_PHOTO, rotated));
    expect(optimalCost(BOX_PHOTO, rotated, 1)).toBeGreaterThan(1);
    expect(optimalCost(BOX_PHOTO, rotated, 2)).toBe(1);
    expect(optimalCost(BOX_PHOTO, flipped, 2)).toBeGreaterThan(1);
    expect(optimalCost(BOX_PHOTO, flipped, 3)).toBe(1);
  });

  test.each([
    [2, 10, '01265', '06483'],
    [3, 9, '01245', '48523'],
  ] as const)('at level %i reaches the RULES §7 maximum of %i', (level, max, fromKey, targetKey) => {
    const from = decodePosition(fromKey);
    expect(optimalCost(from, decodePosition(targetKey), level)).toBe(max);
    const costs = allLegalPositions().map((target) => optimalCost(from, target, level));
    expect(Math.max(...costs)).toBe(max);
  });

  test('takes under 50 ms without a cached search', () => {
    const times = randomPairs(77, 5).map(([from, target]) => {
      const start = performance.now();
      optimalCost(from, target, 3);
      return performance.now() - start;
    });
    // Median, so one garbage-collection pause doesn't fail the build.
    expect(times.sort((a, b) => a - b)[2]).toBeLessThan(50);
  });
});

describe('targetsCloserThan', () => {
  test.each(LEVELS)('matches optimalCost for every card at level %i', (level) => {
    for (const limit of [3, 6]) {
      const expected = allLegalPositions()
        .filter((target) => optimalCost(BOX_PHOTO, target, level) < limit)
        .map(encodePosition);
      const actual = targetsCloserThan(BOX_PHOTO, level, limit);
      expect([...actual].sort()).toEqual(expected.sort());
    }
  });
});

describe('200 seeded random pairs', () => {
  test('average out as RULES §7 says', { timeout: 30_000 }, () => {
    // Both levels per pair, so they share one cached search.
    const costs = randomPairs(11, 200).map(
      ([from, to]) => [optimalCost(from, to, 1), optimalCost(from, to, 3)] as const,
    );
    const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
    const level1 = costs.map(([cost]) => cost);
    const level3 = costs.map(([, cost]) => cost);
    expect(Math.abs(mean(level1) - 7.2)).toBeLessThan(0.5);
    expect(Math.abs(mean(level3) - 5.4)).toBeLessThan(0.5);
    const shortened = level3.filter((cost, i) => cost < level1[i]!).length / costs.length;
    expect(Math.abs(shortened - 2 / 3)).toBeLessThan(0.1);
  });

  test('respect the RULES §7 bounds, and every plan reaches its target', { timeout: 30_000 }, () => {
    for (const [from, target] of randomPairs(2024, 200)) {
      const [level1, level2, level3] = LEVELS.map((level) => optimalCost(from, target, level)) as [
        number,
        number,
        number,
      ];
      expect(level1).toBeLessThanOrEqual(13);
      expect(level2).toBeLessThanOrEqual(level1);
      expect(level2).toBeLessThanOrEqual(10);
      expect(level3).toBeLessThanOrEqual(level2);
      expect(level3).toBeLessThanOrEqual(9);

      for (const level of LEVELS) {
        const plan = solve(from, target, level);
        const board = plan.moves.reduce(applyMove, from);
        const card = plan.transformOps.reduce(applyTransform, target);
        expect(encodePosition(board)).toBe(encodePosition(card));
        expect(plan.moves.length + plan.transformOps.length).toBe(plan.cost);
        expect(plan.cost).toBe(optimalCost(from, target, level));
      }
    }
  });
});
