import { useLayoutEffect, useRef } from 'react';
import { DARK_SQUARES, SQUARES, encodePosition } from '../engine/board';
import { ALLOWED_OPS, applyTransform } from '../engine/transforms';
import type { Level, Position, TransformOp } from '../engine/types';
import { describePosition } from './notation';
import { Pieces } from './Pieces';
import { prefersReducedMotion } from './platform';

const ROTATE_ICON = 'M20 12a8 8 0 1 1-2.3-5.7L20 8.5M20 3.5v5h-5';
const FLIP_ICON = 'M12 3v18M9 6v12H3zM15 6v12h6z';

const OPS: Readonly<
  Record<TransformOp, { label: string; key: string; icon: string; iconTransform?: string; from: string }>
> = {
  rotCW: { label: 'Rotate card clockwise', key: 'R', icon: ROTATE_ICON, from: 'rotate(-90deg)' },
  rotCCW: {
    label: 'Rotate card counterclockwise',
    key: 'Shift+R',
    icon: ROTATE_ICON,
    iconTransform: 'matrix(-1 0 0 1 24 0)',
    from: 'rotate(90deg)',
  },
  flipH: { label: 'Flip card left to right', key: 'H', icon: FLIP_ICON, from: 'scaleX(-1)' },
  flipV: {
    label: 'Flip card top to bottom',
    key: 'V',
    icon: FLIP_ICON,
    iconTransform: 'rotate(90 12 12)',
    from: 'scaleY(-1)',
  },
};

/** Buttons on each side of the card. */
const SIDES: readonly (readonly TransformOp[])[] = [
  ['rotCCW', 'flipH'],
  ['rotCW', 'flipV'],
];

type Props = Readonly<{
  card: Position;
  level: Level;
  /** Whether the card can be turned now. */
  active: boolean;
  onTransform: (op: TransformOp) => void;
}>;

export function TargetCard({ card, level, active, onTransform }: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const previous = useRef(card);

  // Start from how the card looked before the turn, and settle into the new state.
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = card;
    const op = ALLOWED_OPS[level].find(
      (candidate) => encodePosition(applyTransform(before, candidate)) === encodePosition(card),
    );
    if (!op || prefersReducedMotion()) return;
    cardRef.current?.animate?.([{ transform: OPS[op].from }, { transform: 'none' }], {
      duration: 220,
      easing: 'ease-out',
    });
  }, [card, level]);

  const buttons = (ops: readonly TransformOp[]) => {
    const allowed = ops.filter((op) => ALLOWED_OPS[level].includes(op));
    if (allowed.length === 0) return null;
    return (
      <div className="card-buttons">
        {allowed.map((op) => (
          <button
            key={op}
            type="button"
            className="icon-button"
            aria-label={`${OPS[op].label}, costs 1 move`}
            title={`${OPS[op].label} (${OPS[op].key})`}
            disabled={!active}
            onClick={() => onTransform(op)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={OPS[op].icon} transform={OPS[op].iconTransform} />
            </svg>
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="card-area">
      {buttons(SIDES[0]!)}
      <div
        ref={cardRef}
        className="card"
        role="img"
        aria-label={`Target card: ${describePosition(card)}`}
      >
        <div className="mini-board">
          {SQUARES.map((square) => (
            <div key={square} className={DARK_SQUARES.includes(square) ? 'dark' : 'light'} />
          ))}
          <Pieces position={card} />
        </div>
      </div>
      {buttons(SIDES[1]!)}
    </div>
  );
}
