import type { Piece, Position, Square } from './types';

/** All pieces, in position-key order. */
export const PIECES: readonly Piece[] = ['K', 'Q', 'R', 'B', 'N'];

export const SQUARES: readonly Square[] = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export const DARK_SQUARES: readonly Square[] = [0, 2, 4, 6, 8];

export const CENTER: Square = 4;

export function rowOf(square: Square): number {
  return Math.floor(square / 3);
}

export function colOf(square: Square): number {
  return square % 3;
}

export function isOnBoard(row: number, col: number): boolean {
  return row >= 0 && row < 3 && col >= 0 && col < 3;
}

/** Row and column must be on the board. */
export function squareAt(row: number, col: number): Square {
  return (row * 3 + col) as Square;
}

/** Placement constraints, RULES §2. */
export function isLegalPosition(position: Position): boolean {
  const occupied = new Set(PIECES.map((piece) => position[piece]));
  return (
    occupied.size === PIECES.length &&
    DARK_SQUARES.includes(position.B) &&
    position.N !== CENTER
  );
}

/** Five digits: the squares of K, Q, R, B, N in that order. */
export function encodePosition(position: Position): string {
  return `${position.K}${position.Q}${position.R}${position.B}${position.N}`;
}

/** Throws if the key is malformed or describes an illegal position. */
export function decodePosition(key: string): Position {
  if (!/^[0-8]{5}$/.test(key)) throw new Error(`Malformed position key: "${key}"`);
  const squareOf = (index: number) => Number(key.charAt(index)) as Square;
  const position: Position = {
    K: squareOf(0),
    Q: squareOf(1),
    R: squareOf(2),
    B: squareOf(3),
    N: squareOf(4),
  };
  if (!isLegalPosition(position)) throw new Error(`Illegal position key: "${key}"`);
  return position;
}
