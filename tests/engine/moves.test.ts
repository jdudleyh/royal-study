import { describe, expect, test } from 'vitest';
import { encodePosition, isLegalPosition } from '../../src/engine/board';
import { allLegalPositions } from '../../src/engine/cards';
import { applyMove, legalMoves } from '../../src/engine/moves';
import type { Piece, Position } from '../../src/engine/types';

const BOX_PHOTO: Position = { K: 6, Q: 5, R: 4, B: 0, N: 1 };

function destinations(position: Position, piece: Piece): number[] {
  return legalMoves(position)
    .filter((m) => m.piece === piece)
    .map((m) => m.to)
    .sort();
}

describe('legalMoves', () => {
  test('box photo position has exactly the 8 expected moves', () => {
    const moves = legalMoves(BOX_PHOTO).map((m) => `${m.piece} ${m.from}-${m.to}`);
    expect(moves.sort()).toEqual(
      ['K 6-3', 'K 6-7', 'Q 5-2', 'Q 5-7', 'Q 5-8', 'R 4-3', 'R 4-7', 'N 1-8'].sort(),
    );
  });

  test('knight on 0 with 5 and 7 empty has exactly 2 moves, jumping blockers', () => {
    expect(destinations({ N: 0, K: 1, Q: 3, B: 4, R: 8 }, 'N')).toEqual([5, 7]);
  });

  test('bishop on 4 with all corners empty has 4 moves', () => {
    expect(destinations({ B: 4, K: 1, Q: 3, R: 5, N: 7 }, 'B')).toEqual([0, 2, 6, 8]);
  });

  test('rook on 0 blocked on 1 cannot reach 2 but slides down the open file', () => {
    expect(destinations({ R: 0, K: 1, Q: 5, B: 8, N: 7 }, 'R')).toEqual([3, 6]);
  });

  test('queen slides in straight lines and diagonals', () => {
    expect(destinations({ Q: 0, K: 5, R: 7, B: 2, N: 3 }, 'Q')).toEqual([1, 4, 8]);
  });

  test('king moves one square only', () => {
    expect(destinations({ K: 0, Q: 5, R: 7, B: 8, N: 2 }, 'K')).toEqual([1, 3, 4]);
  });
});

describe('applyMove', () => {
  test('moves one piece and leaves the input unchanged', () => {
    const before = { ...BOX_PHOTO };
    expect(applyMove(BOX_PHOTO, { piece: 'N', from: 1, to: 8 })).toEqual({ ...BOX_PHOTO, N: 8 });
    expect(BOX_PHOTO).toEqual(before);
  });

  test('throws on a capture, a blocked slide, and a wrong origin', () => {
    expect(() => applyMove(BOX_PHOTO, { piece: 'K', from: 6, to: 4 })).toThrow();
    expect(() => applyMove(BOX_PHOTO, { piece: 'B', from: 0, to: 8 })).toThrow();
    expect(() => applyMove(BOX_PHOTO, { piece: 'N', from: 3, to: 8 })).toThrow();
  });
});

describe('state space (RULES §2)', () => {
  test('every move is legal and reversible, and all 7,560 positions are connected', () => {
    const start = allLegalPositions()[0]!;
    const seen = new Set([encodePosition(start)]);
    const queue = [start];
    let badMoves = 0;
    for (const position of queue) {
      for (const move of legalMoves(position)) {
        const next = applyMove(position, move);
        const reversible = legalMoves(next).some(
          (m) => m.piece === move.piece && m.to === move.from,
        );
        if (!isLegalPosition(next) || !reversible) badMoves++;
        const key = encodePosition(next);
        if (!seen.has(key)) {
          seen.add(key);
          queue.push(next);
        }
      }
    }
    expect(badMoves).toBe(0);
    expect(seen.size).toBe(7560);
  });
});
