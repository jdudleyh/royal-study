import { PIECES, colOf, rowOf } from '../engine/board';
import type { Piece, Position } from '../engine/types';

/** One piece in a 48x48 box, without its base. Plain leaves room for a face. */
export function Shape({ piece, plain = false }: { piece: Piece; plain?: boolean }) {
  switch (piece) {
    case 'K':
      return (
        <>
          <path className="cross" d="M22.3 4h3.4v3.8h3.8v3.4h-3.8V16h-3.4v-4.8h-3.8V7.8h3.8z" />
          <path d="M16 37 12 23c-1-5 6-9 12-5 6-4 13 0 12 5l-4 14z" />
          {!plain && <path className="detail" d="M24 19v13" />}
        </>
      );
    case 'Q':
      return (
        <>
          <path d="M16 37 9 15l8.5 8L24 11l6.5 12L39 15l-7 22z" />
          <circle className="ball left" cx="9" cy="13" r="3" />
          <circle className="ball middle" cx="24" cy="8.5" r="3" />
          <circle className="ball right" cx="39" cy="13" r="3" />
        </>
      );
    case 'R':
      return (
        <>
          <path d="M12 8h5.5v4h3.7V8h5.6v4h3.7V8H36v10l-4 4v15H16V22l-4-4z" />
          <path className="detail" d="M16.5 22h15" />
        </>
      );
    case 'B':
      return (
        <>
          <circle className="dot" cx="24" cy="7.5" r="3" />
          <path d="M24 11c-8 6-12 15-7 22l1 4h12l1-4c5-7 1-16-7-22z" />
          {!plain && <path className="detail" d="M24 20v9M19.5 24.5h9" />}
        </>
      );
    case 'N':
      return (
        <>
          <path d="M15 37c0-8 7-10 7-15-3 1-5 4-8 5-3 0-5-3-4-6 3-3 4-8 9-11l1-5 5 4c9 2 13 12 10 28z" />
          {!plain && <circle className="eye" cx="20" cy="15.5" r="1.6" />}
        </>
      );
  }
}

type Drag = Readonly<{ piece: Piece; dx: number; dy: number }>;

/** The five pieces, laid over a 3x3 board. Moving one slides it to its new square. */
export function Pieces({ position, drag }: { position: Position; drag?: Drag | null }) {
  return (
    <div className="pieces" aria-hidden="true">
      {PIECES.map((piece) => {
        const square = position[piece];
        const dragged = drag?.piece === piece ? drag : null;
        const x = `calc(${colOf(square) * 100}% + ${dragged?.dx ?? 0}px)`;
        const y = `calc(${rowOf(square) * 100}% + ${dragged?.dy ?? 0}px)`;
        return (
          <svg
            key={piece}
            viewBox="0 0 48 48"
            className={dragged ? 'piece dragged' : 'piece'}
            style={{ transform: `translate(${x}, ${y})` }}
          >
            <Shape piece={piece} />
            <rect x="11" y="37" width="26" height="5" rx="1.5" />
          </svg>
        );
      })}
    </div>
  );
}
