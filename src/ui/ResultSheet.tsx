import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { Level, Puzzle } from '../engine/types';
import { puzzleUrl } from './links';
import { ShareButton } from './ShareButton';

type Props = Readonly<{
  won: boolean;
  title: string;
  /** Explains the title. */
  children: ReactNode;
  movesUsed: number;
  bid: number | null;
  optimal: number;
  level: Level;
  puzzle: Puzzle;
  nextLabel: string;
  /** False just after the round ended, against taps meant for the buttons it covers. */
  ready: boolean;
  onShowSolution: () => void;
  /** Steps through the moves that were played, for somebody who didn’t see them. */
  onShowMoves?: () => void;
  onNext: () => void;
}>;

/** How a round ended; slides over the board. */
export function ResultSheet(props: Props) {
  const nextButton = useRef<HTMLButtonElement>(null);
  const { ready } = props;
  useEffect(() => {
    if (ready) nextButton.current?.focus({ preventScroll: true });
  }, [ready]);

  return (
    <section className={props.won ? 'result won' : 'result'} aria-label="Round result">
      <header>
        <div role="status">
          <h2>{props.title}</h2>
          {props.children}
        </div>
        {/* Nothing here may give away how many moves the card needs. */}
        <ShareButton
          url={puzzleUrl(props.level, props.puzzle)}
          text={`Royal Study, level ${props.level}: can you solve this card?`}
        />
      </header>
      <dl>
        <div>
          <dt>Moves</dt>
          <dd>{props.movesUsed}</dd>
        </div>
        <div>
          <dt>Bid</dt>
          <dd>{props.bid ?? '–'}</dd>
        </div>
        <div>
          <dt>Optimal</dt>
          <dd>{props.optimal}</dd>
        </div>
      </dl>
      <div className={props.onShowMoves ? 'result-buttons three' : 'result-buttons'}>
        {props.onShowMoves && (
          <button type="button" onClick={props.onShowMoves}>
            Show moves
          </button>
        )}
        <button type="button" onClick={props.onShowSolution}>
          Show solution
        </button>
        <button
          ref={nextButton}
          type="button"
          className="primary"
          disabled={!ready}
          onClick={props.onNext}
        >
          {props.nextLabel}
        </button>
      </div>
    </section>
  );
}

export function SolverBugBadge() {
  return <p className="badge">You beat the “optimal” count! That is a bug, and it was logged.</p>;
}
