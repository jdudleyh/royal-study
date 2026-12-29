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

/** The night watchman who lives in the rook, drawn where he looks out over the battlements.
 * Kept plain, because on a phone he is only about 15 px tall. */
function Watchman() {
  return (
    <g className="watchman">
      <circle className="face" cx="24" cy="4.5" r="6.8" />
      <path className="nightcap" d="M16.8 2.6C16.5-4 21.5-7.5 26-6.5c5 1 8 5 8.6 10.5-3-1.6-6-2-9-2-3 0-6 .2-8.8.6z" />
      <circle className="eye" cx="21.4" cy="5" r="1.3" />
      <circle className="eye" cx="26.6" cy="5" r="1.3" />
      <path className="tongue" d="M21.8 8h4.4v2.6a2.2 2.2 0 0 1-4.4 0z" />
    </g>
  );
}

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
      {performing && piece === 'R' && <Watchman />}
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
