import type { SolutionFrame } from '../engine/solutionFrames';
import type { TransformOp } from '../engine/types';
import { PIECE_NAMES, squareName } from './notation';

const OP_NAMES: Readonly<Record<TransformOp, string>> = {
  rotCW: 'Rotate right',
  rotCCW: 'Rotate left',
  flipH: 'Flip left-right',
  flipV: 'Flip top-bottom',
};

function describe({ step }: SolutionFrame): string {
  if (!step) return 'Start';
  if (step.type === 'transform') return OP_NAMES[step.op];
  const name = PIECE_NAMES[step.move.piece];
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} to ${squareName(step.move.to)}`;
}

type Props = Readonly<{
  frames: readonly SolutionFrame[];
  index: number;
  onGo: (index: number) => void;
  onClose: () => void;
  /** What is being stepped through. */
  label?: string;
}>;

/** Steps through a solution. Only shown after the round is over. */
export function ReplayControls({ frames, index, onGo, onClose, label = 'Optimal solution' }: Props) {
  const last = frames.length - 1;
  return (
    <div className="actions replay" role="group" aria-label={label}>
      <button
        type="button"
        className="icon-button"
        aria-label="Previous step"
        disabled={index === 0}
        onClick={() => onGo(index - 1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <p role="status">
        <small>
          Step {index} of {last}
        </small>
        <strong>{describe(frames[index]!)}</strong>
      </p>
      <button
        type="button"
        className="icon-button"
        aria-label="Next step"
        autoFocus
        disabled={index === last}
        onClick={() => onGo(index + 1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>
      <button type="button" className="done" onClick={onClose}>
        Done
      </button>
    </div>
  );
}
