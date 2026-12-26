import { PIECES, colOf, isOnBoard, rowOf, squareAt } from './board';
import type { Move, Piece, Position, Square } from './types';

type Step = readonly [row: number, col: number];

const STRAIGHT: readonly Step[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const DIAGONAL: readonly Step[] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const KNIGHT: readonly Step[] = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];

const MOVEMENT: Readonly<Record<Piece, { steps: readonly Step[]; slides: boolean }>> = {
  K: { steps: [...STRAIGHT, ...DIAGONAL], slides: false },
  Q: { steps: [...STRAIGHT, ...DIAGONAL], slides: true },
  R: { steps: STRAIGHT, slides: true },
  B: { steps: DIAGONAL, slides: true },
  N: { steps: KNIGHT, slides: false },
};

/** Every legal move, RULES §3: no captures, sliders stop at blockers, knight jumps. */
export function legalMoves(position: Position): Move[] {
  const occupied = new Set<Square>(PIECES.map((piece) => position[piece]));
  const moves: Move[] = [];
  for (const piece of PIECES) {
    const from = position[piece];
    const { steps, slides } = MOVEMENT[piece];
    for (const [dRow, dCol] of steps) {
      let row = rowOf(from) + dRow;
      let col = colOf(from) + dCol;
      while (isOnBoard(row, col)) {
        const to = squareAt(row, col);
        if (occupied.has(to)) break;
        moves.push({ piece, from, to });
        if (!slides) break;
        row += dRow;
        col += dCol;
      }
    }
  }
  return moves;
}

/** Returns the new position. Throws if the move is illegal. */
export function applyMove(position: Position, move: Move): Position {
  const isLegal = legalMoves(position).some(
    (m) => m.piece === move.piece && m.from === move.from && m.to === move.to,
  );
  if (!isLegal) throw new Error(`Illegal move: ${move.piece} ${move.from}-${move.to}`);
  return { ...position, [move.piece]: move.to };
}
