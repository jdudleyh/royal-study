import { PIECES, colOf, rowOf } from '../engine/board';
import type { Piece, Position, Square } from '../engine/types';

export const PIECE_NAMES: Readonly<Record<Piece, string>> = {
  K: 'king',
  Q: 'queen',
  R: 'rook',
  B: 'bishop',
  N: 'knight',
};

/** Chess-style name: a = left column, 1 = bottom row. */
export function squareName(square: Square): string {
  return `${'abc'.charAt(colOf(square))}${3 - rowOf(square)}`;
}

export function describePosition(position: Position): string {
  return PIECES.map((piece) => `${PIECE_NAMES[piece]} ${squareName(position[piece])}`).join(', ');
}
