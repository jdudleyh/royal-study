import { useState } from 'react';
import { Guide } from './Guide';
import { markGuideSeen } from './persistence';
import { useModalKeys } from './useModalKeys';

/** Shown once to someone whose first sight of the game is a shared puzzle. */
export function GuideOffer({ onClose }: { onClose: () => void }) {
  const [reading, setReading] = useState(false);
  return reading ? (
    <Guide onClose={onClose} />
  ) : (
    <Offer
      onAccept={() => setReading(true)}
      onDecline={() => {
        markGuideSeen();
        onClose();
      }}
    />
  );
}

function Offer({ onAccept, onDecline }: { onAccept: () => void; onDecline: () => void }) {
  useModalKeys(onDecline);
  return (
    <div className="overlay">
      <section className="menu" role="dialog" aria-modal="true" aria-labelledby="offer-title">
        <h2 id="offer-title">New to Royal Study?</h2>
        <p>Someone shared this puzzle with you. The rules take about a minute to read.</p>
        <button type="button" className="primary" autoFocus onClick={onAccept}>
          How to play
        </button>
        <button type="button" onClick={onDecline}>
          Go to the puzzle
        </button>
      </section>
    </div>
  );
}
