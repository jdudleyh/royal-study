import { Stepper } from './Stepper';

type Props = Readonly<{
  value: number;
  /** On the button that makes the bid. */
  label: string;
  /** False just after the card appeared, against accidental taps. */
  ready: boolean;
  onChange: (value: number) => void;
  onConfirm: () => void;
}>;

export function BidPanel({ value, label, ready, onChange, onConfirm }: Props) {
  return (
    <div className="actions">
      <Stepper label="Your bid, in moves" value={value} min={1} max={99} onChange={onChange} />
      <button type="button" className="commit" disabled={!ready} onClick={onConfirm}>
        {label}
      </button>
    </div>
  );
}
