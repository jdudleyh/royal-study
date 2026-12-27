import { ThemeChoice } from './ThemeChoice';

type Props = Readonly<{
  title: string;
  facts: readonly (readonly [label: string, value: string | number])[];
  leaveLabel: string;
  onClose: () => void;
  onLeave: () => void;
}>;

export function Menu({ title, facts, leaveLabel, onClose, onLeave }: Props) {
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
          Back to the board
        </button>
        <button type="button" onClick={onLeave}>
          {leaveLabel}
        </button>
      </section>
    </div>
  );
}
