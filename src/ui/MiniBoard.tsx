import { DARK_SQUARES, SQUARES } from '../engine/board';
import type { Position } from '../engine/types';
import { Pieces } from './Pieces';

/** A small board to look at, not to play on. */
export function MiniBoard({ position }: { position: Position }) {
  return (
    <div className="mini-board">
      {SQUARES.map((square) => (
        <div key={square} className={DARK_SQUARES.includes(square) ? 'dark' : 'light'} />
      ))}
      <Pieces position={position} />
    </div>
  );
}
