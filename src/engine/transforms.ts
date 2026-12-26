import { colOf, rowOf, squareAt } from './board';
import type { Level, Orientation, Position, Square, TransformOp } from './types';

/** Transforms a player may use at each level, RULES §4. Each use costs 1. */
export const ALLOWED_OPS: Readonly<Record<Level, readonly TransformOp[]>> = {
  1: [],
  2: ['rotCW', 'rotCCW'],
  3: ['rotCW', 'rotCCW', 'flipH', 'flipV'],
};

/** A shortest sequence of operations that produces each orientation. */
export const ORIENTATION_OPS: Readonly<Record<Orientation, readonly TransformOp[]>> = {
  identity: [],
  rot90: ['rotCW'],
  rot270: ['rotCCW'],
  flipH: ['flipH'],
  flipV: ['flipV'],
  rot180: ['rotCW', 'rotCW'],
  transpose: ['rotCW', 'flipH'],
  antiTranspose: ['rotCW', 'flipV'],
};

export const ORIENTATIONS = Object.keys(ORIENTATION_OPS) as readonly Orientation[];

/** Minimum cost of each orientation; ones missing from a level are unreachable there. */
export const ORIENTATION_MIN_COST: Readonly<
  Record<Level, Readonly<Partial<Record<Orientation, number>>>>
> = {
  1: { identity: 0 },
  2: { identity: 0, rot90: 1, rot270: 1, rot180: 2 },
  3: {
    identity: 0,
    rot90: 1,
    rot270: 1,
    flipH: 1,
    flipV: 1,
    rot180: 2,
    transpose: 2,
    antiTranspose: 2,
  },
};

function transformSquare(square: Square, op: TransformOp): Square {
  const row = rowOf(square);
  const col = colOf(square);
  switch (op) {
    case 'rotCW':
      return squareAt(col, 2 - row);
    case 'rotCCW':
      return squareAt(2 - col, row);
    case 'flipH':
      return squareAt(row, 2 - col);
    case 'flipV':
      return squareAt(2 - row, col);
  }
}

export function applyTransform(position: Position, op: TransformOp): Position {
  return {
    K: transformSquare(position.K, op),
    Q: transformSquare(position.Q, op),
    R: transformSquare(position.R, op),
    B: transformSquare(position.B, op),
    N: transformSquare(position.N, op),
  };
}

export function applyOrientation(position: Position, orientation: Orientation): Position {
  return ORIENTATION_OPS[orientation].reduce(applyTransform, position);
}
