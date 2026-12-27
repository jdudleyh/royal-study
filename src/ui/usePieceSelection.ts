import { useState } from 'react';
import { PIECES } from '../engine/board';
import { legalMoves } from '../engine/moves';
import type { Piece, Position, Square } from '../engine/types';

/** Picking up a piece and choosing where it goes, by tapping or dragging. */
export function usePieceSelection(
  board: Position,
  active: boolean,
  onMove: (piece: Piece, to: Square) => void,
) {
  const [selected, setSelected] = useState<Piece | null>(null);

  const destinations =
    active && selected
      ? legalMoves(board).flatMap((move) => (move.piece === selected ? [move.to] : []))
      : [];

  function drop(piece: Piece, to: Square) {
    if (to === board[piece]) return; // dropped where it started; stays selected
    onMove(piece, to);
    setSelected(null);
  }

  function tap(square: Square) {
    if (!active) return;
    if (selected && destinations.includes(square)) {
      drop(selected, square);
      return;
    }
    const piece = PIECES.find((candidate) => board[candidate] === square);
    setSelected(piece && piece !== selected ? piece : null);
  }

  return { selected, destinations, drop, tap, select: setSelected, clear: () => setSelected(null) };
}
