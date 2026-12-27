import { useState } from 'react';
import { Stepper } from './Stepper';

/** The computer has called: beat its number, or let it play. */
export function AnswerPanel(props: {
  call: number;
  /** False just after the call, against taps meant for the buttons it replaced. */
  ready: boolean;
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
          <button
            type="button"
            className="commit"
            disabled={!props.ready}
            onClick={() => props.onChallenge(value)}
          >
            Challenge
          </button>
        </>
      )}
      <button type="button" disabled={!props.ready} onClick={props.onPass}>
        Pass
      </button>
    </div>
  );
}

/** Says what the computer is doing while you wait. */
export function ComputerStatus({ text, onSkip }: { text: string; onSkip?: () => void }) {
  return (
    <div className="actions with-message">
      <p role="status">{text}</p>
      {onSkip && (
        <button type="button" onClick={onSkip}>
          Skip
        </button>
      )}
    </div>
  );
}

/** Announces what the computer just did, over the board, then fades. Never blocks a tap. */
export function TurnBanner({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="turn-banner" aria-hidden="true">
      <span>{title}</span>
      <strong>{detail}</strong>
    </div>
  );
}
