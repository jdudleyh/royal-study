import { describe, expect, test } from 'vitest';
import { int, next, pick } from '../../src/engine/rng';

describe('rng', () => {
  test('is deterministic and advances its state', () => {
    const [a, s1] = next(42);
    expect(next(42)).toEqual([a, s1]);
    expect(next(s1)[0]).not.toBe(a);
  });

  test('state survives JSON', () => {
    const [, state] = next(42);
    expect(next(JSON.parse(JSON.stringify(state)) as number)).toEqual(next(state));
  });

  test('int covers 0..n-1 roughly evenly', () => {
    const counts = [0, 0, 0, 0, 0];
    let state = 7;
    for (let i = 0; i < 5000; i++) {
      const [value, after] = int(state, 5);
      counts[value]!++;
      state = after;
    }
    expect(counts).toHaveLength(5);
    for (const count of counts) {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });

  test('int rejects a non-positive or fractional range', () => {
    expect(() => int(1, 0)).toThrow();
    expect(() => int(1, 2.5)).toThrow();
  });

  test('pick returns an element and rejects an empty list', () => {
    expect(['a', 'b', 'c']).toContain(pick(3, ['a', 'b', 'c'])[0]);
    expect(() => pick(3, [])).toThrow();
  });
});
