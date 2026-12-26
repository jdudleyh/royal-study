import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { DARK_SQUARES, PIECES, SQUARES, isOnBoard, squareAt } from '../engine/board';
import type { Piece, Position, Square } from '../engine/types';
import { PIECE_NAMES, squareName } from './notation';
import { Pieces } from './Pieces';

/** A press only becomes a drag after moving this far, so taps stay taps. */
const DRAG_THRESHOLD_PX = 10;

type Press = Readonly<{ piece: Piece; pointerId: number; x: number; y: number }>;

type Props = Readonly<{
  position: Position;
  /** Whether pieces can be picked up now. */
  active: boolean;
  selected: Piece | null;
  destinations: readonly Square[];
  onTap: (square: Square) => void;
  onSelect: (piece: Piece) => void;
  onDrop: (piece: Piece, square: Square) => void;
}>;

export function Board({ position, active, selected, destinations, onTap, onSelect, onDrop }: Props) {
  const boardRef = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  const ignoreClick = useRef(false);
  const [drag, setDrag] = useState<{ piece: Piece; dx: number; dy: number } | null>(null);

  const pieceOn = (square: Square) => PIECES.find((piece) => position[piece] === square);

  function squareUnder(event: PointerEvent): Square | null {
    const box = boardRef.current!.getBoundingClientRect();
    const row = Math.floor(((event.clientY - box.top) / box.height) * 3);
    const col = Math.floor(((event.clientX - box.left) / box.width) * 3);
    return isOnBoard(row, col) ? squareAt(row, col) : null;
  }

  function onPointerDown(event: PointerEvent) {
    if (!active || !event.isPrimary || event.button !== 0) return;
    const square = squareUnder(event);
    const piece = square === null ? undefined : pieceOn(square);
    if (piece) {
      press.current = { piece, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    }
  }

  function onPointerMove(event: PointerEvent) {
    const start = press.current;
    if (!start || event.pointerId !== start.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!drag) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      boardRef.current!.setPointerCapture(event.pointerId);
      onSelect(start.piece);
    }
    setDrag({ piece: start.piece, dx, dy });
  }

  function endPress(event: PointerEvent, dropped: boolean) {
    const start = press.current;
    if (!start || event.pointerId !== start.pointerId) return;
    press.current = null;
    if (!drag) return; // a tap; the square's click handles it
    setDrag(null);
    ignoreClick.current = true;
    setTimeout(() => (ignoreClick.current = false));
    const square = squareUnder(event);
    if (dropped && square !== null) onDrop(start.piece, square);
  }

  return (
    <div
      ref={boardRef}
      className={active ? 'board active' : 'board'}
      role="group"
      aria-label="Board"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => endPress(event, true)}
      onPointerCancel={(event) => endPress(event, false)}
    >
      {SQUARES.map((square) => {
        const piece = pieceOn(square);
        const isDestination = destinations.includes(square);
        const isSelected = piece !== undefined && piece === selected;
        const classes = ['square', DARK_SQUARES.includes(square) ? 'dark' : 'light'];
        if (isDestination) classes.push('destination');
        if (isSelected) classes.push('selected');
        const contents = piece ? PIECE_NAMES[piece] : isDestination ? 'can move here' : 'empty';
        return (
          <button
            key={square}
            type="button"
            className={classes.join(' ')}
            aria-label={`${squareName(square)}, ${contents}`}
            aria-pressed={piece ? isSelected : undefined}
            onClick={() => {
              if (!ignoreClick.current) onTap(square);
            }}
          />
        );
      })}
      <Pieces position={position} drag={drag} />
    </div>
  );
}
