import { useState } from 'react';
import { Stepper } from './Stepper';

/** The computer has called: beat its number, or let it play. */
export function AnswerPanel(props: {
  call: number;
  onChallenge: (value: number) => void;
  onPass: () => void;
}) {
  const highest = props.call - 1;
  const [value, setValue] = useState(Math.max(highest, 1));
  return (
    <div className="actions answer">
      {highest >= 1 && (
        <>
          <Stepper
            label="Your lower bid, in moves"
            value={value}
            min={1}
            max={highest}
            onChange={setValue}
          />
          <button type="button" className="primary" onClick={() => props.onChallenge(value)}>
            Challenge
          </button>
        </>
      )}
      <button type="button" onClick={props.onPass}>
        Pass
      </button>
    </div>
  );
}

/** Says what the computer is doing while you wait. */
export function ComputerStatus({ text, onSkip }: { text: string; onSkip?: () => void }) {
  return (
    <div className="actions computer-status">
      <p role="status">{text}</p>
      {onSkip && (
        <button type="button" onClick={onSkip}>
          Skip
        </button>
      )}
    </div>
  );
}
