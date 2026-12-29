import type { CSSProperties } from 'react';
import type { Piece } from '../engine/types';
import { PIECES } from '../engine/board';
import { Shape } from './Pieces';
import { useTricks } from './useTricks';

type Eye = readonly [x: number, y: number];

const EYES: Readonly<Record<Piece, readonly Eye[]>> = {
  K: [[20.2, 25.5], [27.8, 25.5]],
  Q: [[19.8, 28], [28.2, 28]],
  R: [[20.4, 27.5], [27.6, 27.5]],
  B: [[20.6, 23.5], [27.4, 23.5]],
  N: [[20, 15.5]],
};

type Props = Readonly<{
  piece: Piece;
  /** Asleep, it has its eyes shut. */
  awake?: boolean;
  className?: string;
  style?: CSSProperties;
}>;

/** A piece with a face. Decoration only: on the boards you play on, pieces stay plain. */
export function Character({ piece, awake = true, className = '', style }: Props) {
  const performing = useTricks(piece, awake);
  const eyes = EYES[piece];
  const [, eyeLine] = eyes[0]!;
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={`character ${performing ? 'performing ' : ''}${className}`}
      style={style}
      data-piece={piece}
    >
      <g className="body">
        <Shape piece={piece} plain />
        {eyes.map(([x, y]) =>
          awake ? (
            <ellipse key={x} className="eye" cx={x} cy={y} rx="1.8" ry="2.3" />
          ) : (
            <path key={x} className="detail" d={`M${x - 2.2} ${y}q2.2 2.2 4.4 0`} />
          ),
        )}
        {awake && eyes.length === 2 && (
          <path className="detail" d={`M21.8 ${eyeLine + 4.4}q2.2 2 4.4 0`} />
        )}
      </g>
      <rect x="11" y="37" width="26" height="5" rx="1.5" />
    </svg>
  );
}

/** The whole court in a row. */
export function Lineup() {
  return (
    <div className="lineup" aria-hidden="true">
      {PIECES.map((piece) => (
        <Character key={piece} piece={piece} />
      ))}
    </div>
  );
}
