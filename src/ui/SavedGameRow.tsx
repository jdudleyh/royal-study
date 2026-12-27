import { useState } from 'react';

type Props = Readonly<{
  /** What it is, such as "game" or "match". */
  noun: string;
  detail: string;
  onResume: () => void;
  onDelete: () => void;
}>;

/** An unfinished game on the start screen: carry on with it, or delete it. */
export function SavedGameRow({ noun, detail, onResume, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="saved-game confirming" role="group" aria-label={`Delete this ${noun}?`}>
        <p>
          Delete this {noun}? <span>{detail}</span>
        </p>
        <button type="button" className="danger" onClick={onDelete}>
          Yes, delete
        </button>
        {/* On the right, where the ✕ was: a hurried second tap there deletes nothing. */}
        <button type="button" autoFocus onClick={() => setConfirming(false)}>
          Keep it
        </button>
      </div>
    );
  }
  return (
    <div className="saved-game">
      <button type="button" className="resume" onClick={onResume}>
        <strong>Resume {noun}</strong>
        <span>{detail}</span>
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={`Delete saved ${noun}`}
        onClick={() => setConfirming(true)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
