import { useCallback, useEffect, useState } from 'react';
import { DARK_SQUARES, PIECES, SQUARES, colOf, rowOf } from '../engine/board';
import { applyMove, legalMoves } from '../engine/moves';
import type { Move, Position } from '../engine/types';
import { Character } from './Character';
import { prefersReducedMotion } from './platform';

const SECONDS_BETWEEN_MOVES = 1.9;
const START: Position = { K: 4, Q: 2, R: 0, B: 7, N: 6 };

type Scene = Readonly<{ position: Position; last: Move | null }>;

/** Any legal move, by a different piece from last time so nobody paces back and forth. */
function wander({ position, last }: Scene): Scene {
  const moves = legalMoves(position);
  const others = moves.filter(({ piece }) => piece !== last?.piece);
  const from = others.length > 0 ? others : moves;
  const move = from[Math.floor(Math.random() * from.length)];
  return move ? { position: applyMove(position, move), last: move } : { position, last };
}

/** The start screen's board, where the pieces wander about by the rules. A tap hurries them. */
export function LiveBoard() {
  const [scene, setScene] = useState<Scene>({ position: START, last: null });
  const step = useCallback(() => setScene(wander), []);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const timer = setTimeout(step, SECONDS_BETWEEN_MOVES * 1000);
    return () => clearTimeout(timer);
  }, [scene, step]);

  return (
    <div className="live-board" aria-hidden="true" onClick={step}>
      <div className="mini-board">
        {SQUARES.map((square) => (
          <div key={square} className={DARK_SQUARES.includes(square) ? 'dark' : 'light'} />
        ))}
        <div className="pieces">
          {PIECES.map((piece) => {
            const at = scene.position[piece];
            const transform = `translate(${colOf(at) * 100}%, ${rowOf(at) * 100}%)`;
            return <Character key={piece} piece={piece} className="piece" style={{ transform }} />;
          })}
        </div>
      </div>
    </div>
  );
}
