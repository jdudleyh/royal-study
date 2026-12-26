import { describe, expect, test } from 'vitest';
import { encodePosition, isLegalPosition } from '../../src/engine/board';
import { allLegalPositions } from '../../src/engine/cards';
import {
  ALLOWED_OPS,
  ORIENTATIONS,
  ORIENTATION_MIN_COST,
  applyOrientation,
  applyTransform,
} from '../../src/engine/transforms';
import type { Level, Position, TransformOp } from '../../src/engine/types';

const SAMPLE: Position = { K: 6, Q: 5, R: 4, B: 0, N: 1 };

function chain(position: Position, ...ops: TransformOp[]): Position {
  return ops.reduce(applyTransform, position);
}

describe('applyTransform', () => {
  test('maps squares the right way round', () => {
    expect(applyTransform(SAMPLE, 'rotCW')).toEqual({ K: 0, Q: 7, R: 4, B: 2, N: 5 });
    expect(applyTransform(SAMPLE, 'rotCCW')).toEqual({ K: 8, Q: 1, R: 4, B: 6, N: 3 });
    expect(applyTransform(SAMPLE, 'flipH')).toEqual({ K: 8, Q: 3, R: 4, B: 2, N: 1 });
    expect(applyTransform(SAMPLE, 'flipV')).toEqual({ K: 0, Q: 5, R: 4, B: 6, N: 7 });
  });

  test('inverse and repeated operations cancel out', () => {
    expect(chain(SAMPLE, 'rotCW', 'rotCCW')).toEqual(SAMPLE);
    expect(chain(SAMPLE, 'flipH', 'flipH')).toEqual(SAMPLE);
    expect(chain(SAMPLE, 'flipV', 'flipV')).toEqual(SAMPLE);
    expect(chain(SAMPLE, 'rotCW', 'rotCW', 'rotCW', 'rotCW')).toEqual(SAMPLE);
  });
});

describe('orientations', () => {
  test('all 8 keep every legal position legal', () => {
    let illegal = 0;
    for (const position of allLegalPositions()) {
      for (const orientation of ORIENTATIONS) {
        if (!isLegalPosition(applyOrientation(position, orientation))) illegal++;
      }
    }
    expect(illegal).toBe(0);
  });

  test('are 8 distinct layouts', () => {
    const keys = ORIENTATIONS.map((o) => encodePosition(applyOrientation(SAMPLE, o)));
    expect(new Set(keys).size).toBe(8);
  });

  test('transpose and anti-transpose mirror along the right diagonal', () => {
    expect(applyOrientation(SAMPLE, 'transpose')).toEqual({ K: 2, Q: 7, R: 4, B: 0, N: 3 });
    expect(applyOrientation(SAMPLE, 'antiTranspose')).toEqual({ K: 6, Q: 1, R: 4, B: 8, N: 5 });
  });
});

describe('ORIENTATION_MIN_COST', () => {
  test('matches RULES §4', () => {
    expect(ORIENTATION_MIN_COST[1]).toEqual({ identity: 0 });
    expect(ORIENTATION_MIN_COST[2]).toEqual({ identity: 0, rot90: 1, rot270: 1, rot180: 2 });
    expect(ORIENTATION_MIN_COST[3]).toEqual({
      identity: 0,
      rot90: 1,
      rot270: 1,
      flipH: 1,
      flipV: 1,
      rot180: 2,
      transpose: 2,
      antiTranspose: 2,
    });
  });

  test.each([1, 2, 3] as Level[])('level %i agrees with searching the allowed ops', (level) => {
    const costs = new Map([[encodePosition(SAMPLE), 0]]);
    const queue = [SAMPLE];
    for (const position of queue) {
      for (const op of ALLOWED_OPS[level]) {
        const next = applyTransform(position, op);
        const key = encodePosition(next);
        if (costs.has(key)) continue;
        costs.set(key, costs.get(encodePosition(position))! + 1);
        queue.push(next);
      }
    }
    const table = ORIENTATIONS.flatMap((o) => {
      const cost = ORIENTATION_MIN_COST[level][o];
      return cost === undefined ? [] : [[encodePosition(applyOrientation(SAMPLE, o)), cost] as const];
    });
    expect(new Map(table)).toEqual(costs);
  });
});
