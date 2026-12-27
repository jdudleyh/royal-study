import { useState } from 'react';
import { Guide } from './Guide';
import { ThemeChoice } from './ThemeChoice';

type Props = Readonly<{
  title: string;
  facts: readonly (readonly [label: string, value: string | number])[];
  leaveLabel: string;
  backLabel?: string;
  /** Shown in the guide when a clock keeps running behind it. */
  guideNote?: string;
  onClose: () => void;
  onLeave: () => void;
}>;

export function Menu(props: Props) {
  const { title, facts, leaveLabel, backLabel = 'Back to the board' } = props;
  const { guideNote, onClose, onLeave } = props;
  const [guideOpen, setGuideOpen] = useState(false);
  if (guideOpen) return <Guide note={guideNote} onClose={() => setGuideOpen(false)} />;
  return (
    <div className="overlay">
      <section className="menu" role="dialog" aria-modal="true" aria-label="Menu">
        <h2>{title}</h2>
        <dl className="totals">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <ThemeChoice />
        <p className="shortcuts">
          Keys: R and Shift+R rotate, H and V flip, U undo, Enter confirm, Esc deselect, arrows step
          through a solution.
        </p>
        <button type="button" className="primary" autoFocus onClick={onClose}>
          {backLabel}
        </button>
        <button type="button" onClick={() => setGuideOpen(true)}>
          How to play
        </button>
        <button type="button" onClick={onLeave}>
          {leaveLabel}
        </button>
      </section>
    </div>
  );
}
