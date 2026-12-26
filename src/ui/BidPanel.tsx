import { Stepper } from './Stepper';

type Props = Readonly<{
  value: number;
  onChange: (value: number) => void;
  onConfirm: () => void;
}>;

export function BidPanel({ value, onChange, onConfirm }: Props) {
  return (
    <div className="actions">
      <Stepper label="Your bid, in moves" value={value} min={1} max={99} onChange={onChange} />
      <button type="button" className="primary" onClick={onConfirm}>
        Lock in bid
      </button>
    </div>
  );
}
