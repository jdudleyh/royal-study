import { Stepper } from './Stepper';

type Props = Readonly<{
  value: number;
  /** On the button that makes the bid. */
  label: string;
  onChange: (value: number) => void;
  onConfirm: () => void;
}>;

export function BidPanel({ value, label, onChange, onConfirm }: Props) {
  return (
    <div className="actions">
      <Stepper label="Your bid, in moves" value={value} min={1} max={99} onChange={onChange} />
      <button type="button" className="primary" onClick={onConfirm}>
        {label}
      </button>
    </div>
  );
}
