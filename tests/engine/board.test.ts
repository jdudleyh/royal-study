import { describe, expect, test } from 'vitest';
import {
  DARK_SQUARES,
  SQUARES,
  colOf,
  decodePosition,
  encodePosition,
  isLegalPosition,
  rowOf,
  squareAt,
} from '../../src/engine/board';
import type { Position } from '../../src/engine/types';

const BOX_PHOTO: Position = { K: 6, Q: 5, R: 4, B: 0, N: 1 };

describe('squares', () => {
  test('are row-major with row 0 on top', () => {
    expect([rowOf(0), colOf(0)]).toEqual([0, 0]);
    expect([rowOf(5), colOf(5)]).toEqual([1, 2]);
    expect([rowOf(6), colOf(6)]).toEqual([2, 0]);
    for (const s of SQUARES) expect(squareAt(rowOf(s), colOf(s))).toBe(s);
  });

  test('dark squares are the corners and the center', () => {
    expect([...DARK_SQUARES]).toEqual([0, 2, 4, 6, 8]);
  });
});

describe('isLegalPosition', () => {
  test('accepts the box photo position', () => {
    expect(isLegalPosition(BOX_PHOTO)).toBe(true);
  });

  test('rejects two pieces on one square', () => {
    expect(isLegalPosition({ ...BOX_PHOTO, K: 5 })).toBe(false);
  });

  test('rejects a bishop on any light square', () => {
    for (const B of [1, 3, 5, 7] as const) {
      const others = SQUARES.filter((s) => s !== B && s !== 4);
      const [K, Q, R, N] = others as [Position['K'], Position['Q'], Position['R'], Position['N']];
      expect(isLegalPosition({ K, Q, R, B, N })).toBe(false);
    }
  });

  test('rejects a knight on the center', () => {
    expect(isLegalPosition({ K: 6, Q: 5, R: 1, B: 0, N: 4 })).toBe(false);
  });
});

describe('position key', () => {
  test('is five digits in KQRBN order', () => {
    expect(encodePosition(BOX_PHOTO)).toBe('65401');
  });

  test('round-trips', () => {
    expect(decodePosition(encodePosition(BOX_PHOTO))).toEqual(BOX_PHOTO);
  });

  test('rejects malformed or illegal keys', () => {
    for (const key of ['', '6540', '654011', '65409', 'abcde', '65501', '65104']) {
      expect(() => decodePosition(key)).toThrow();
    }
  });
});
