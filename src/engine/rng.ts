/**
 * Seeded mulberry32 generator. The state is a plain number (a seed is a valid
 * state), and every function returns `[value, nextState]` instead of mutating.
 */
export type RngState = number;

/** A number in [0, 1). */
export function next(state: RngState): [value: number, state: RngState] {
  const advanced = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(advanced ^ (advanced >>> 15), 1 | advanced);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 2 ** 32, advanced];
}

/** An integer in 0..n-1. */
export function int(state: RngState, n: number): [value: number, state: RngState] {
  if (!Number.isInteger(n) || n < 1) throw new Error(`int() needs a positive integer, got ${n}`);
  const [value, after] = next(state);
  return [Math.floor(value * n), after];
}

export function pick<T>(state: RngState, items: readonly T[]): [item: T, state: RngState] {
  if (items.length === 0) throw new Error('pick() needs a non-empty list');
  const [index, after] = int(state, items.length);
  return [items[index] as T, after];
}
