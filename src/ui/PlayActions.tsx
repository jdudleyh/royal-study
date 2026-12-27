import { useState } from 'react';

type Props = Readonly<{
  /** Undo exists only in practice mode. */
  showUndo: boolean;
  canUndo: boolean;
  onUndo: () => void;
  onGiveUp: () => void;
  /** Says it's your turn, beside the buttons. */
  message?: string;
}>;

export function PlayActions({ showUndo, canUndo, onUndo, onGiveUp, message }: Props) {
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
    <div className={message ? 'actions with-message' : 'actions'}>
      {message && <p className="your-turn" role="status">{message}</p>}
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
