import { useState } from 'react';

type Props = Readonly<{
  /** Undo exists only in practice mode. */
  showUndo: boolean;
  canUndo: boolean;
  onUndo: () => void;
  onGiveUp: () => void;
}>;

export function PlayActions({ showUndo, canUndo, onUndo, onGiveUp }: Props) {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="actions" role="group" aria-label="Give up this card?">
        <button type="button" onClick={() => setConfirming(false)}>
          Keep playing
        </button>
        <button type="button" className="danger" onClick={onGiveUp}>
          Yes, give up
        </button>
      </div>
    );
  }
  return (
    <div className="actions">
      {showUndo && (
        <button type="button" disabled={!canUndo} title="Undo (U)" onClick={onUndo}>
          Undo
        </button>
      )}
      <button type="button" onClick={() => setConfirming(true)}>
        Give up
      </button>
    </div>
  );
}
