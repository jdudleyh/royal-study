import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { playingBid } from '../engine/hiddenBids';
import type { Answer, HiddenRound } from '../engine/hiddenBids';
import type { Names } from './persistence';

type Props = Readonly<{
  hud: ReactNode;
  title: string;
  children?: ReactNode;
  button: string;
  /** False just after the screen appeared, against taps meant for the one before. */
  ready: boolean;
  onContinue: () => void;
}>;

/** Between turns, while the device may change hands. Shows neither the board nor the card. */
export function PassScreen({ hud, title, children, button, ready, onContinue }: Props) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (ready) buttonRef.current?.focus({ preventScroll: true });
  }, [ready]);
  return (
    <main className="pass-screen">
      {hud}
      <section>
        <h1>{title}</h1>
        {children}
        <button
          ref={buttonRef}
          type="button"
          className="primary"
          disabled={!ready}
          onClick={onContinue}
        >
          {button}
        </button>
      </section>
    </main>
  );
}

function describe(answer: Answer): ReactNode {
  if (answer.type !== 'bid') return answer.type === 'pass' ? 'Passed' : 'Ran out of time';
  return (
    <>
      {answer.value} {answer.value === 1 ? 'move' : 'moves'}{' '}
      <small>in {(answer.ms / 1000).toFixed(1)} s</small>
    </>
  );
}

/** Both answers, once both are in, with the one that plays marked. */
export function Bids({ round, names }: { round: HiddenRound; names: Names }) {
  const playing = playingBid(round);
  return (
    <div className="bids" role="list" aria-label="Bids">
      {round.answers.map((answer) => (
        <div key={answer.player} role="listitem" className={answer === playing ? 'plays' : undefined}>
          <span>{names[answer.player]}</span>
          <span>{describe(answer)}</span>
        </div>
      ))}
    </div>
  );
}
