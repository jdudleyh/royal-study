import { MAX_BID_ABOVE_OPTIMAL } from '../engine/game';
import type { Round, RoundResult as Result } from '../engine/types';

type Props = Readonly<{
  round: Round;
  result: Result;
  /** Whether the game ends after this round. */
  isLast: boolean;
  /** Solved in fewer moves than "optimal", which should be impossible. */
  isSolverBug: boolean;
  onShowSolution: () => void;
  onNext: () => void;
}>;

function explain({ bid, usedUndo }: Round, { outcome, movesUsed, point, bidTooHigh }: Result): [string, string] {
  if (outcome === 'timedOut') return ['Time ran out', 'No bid before the timer ended, so no point.'];
  if (outcome === 'gaveUp') return ['Card given up', 'No point this time.'];
  if (point) return ['Solved: 1 point', 'You kept to your bid.'];
  if (bid !== null && movesUsed > bid) return ['Solved, over your bid', 'No point this time.'];
  if (usedUndo) return ['Solved with undo', 'Rounds with undo score no point.'];
  if (bidTooHigh) {
    return [
      'Solved, but your bid was too high',
      `To score, bid at most ${MAX_BID_ABOVE_OPTIMAL} above the optimal count.`,
    ];
  }
  return ['Solved', 'No point this time.'];
}

export function RoundResult({ round, result, isLast, isSolverBug, onShowSolution, onNext }: Props) {
  const [title, detail] = explain(round, result);
  return (
    <section className={result.point ? 'result won' : 'result'} aria-label="Round result">
      <div role="status">
        <h2>{title}</h2>
        <p>{detail}</p>
        {result.perfectRead && <p className="badge">Perfect read: you bid the optimal count</p>}
        {isSolverBug && (
          <p className="badge">You beat the “optimal” count! That is a bug, and it was logged.</p>
        )}
      </div>
      <dl>
        <div>
          <dt>Moves</dt>
          <dd>{result.movesUsed}</dd>
        </div>
        <div>
          <dt>Bid</dt>
          <dd>{round.bid ?? '–'}</dd>
        </div>
        <div>
          <dt>Optimal</dt>
          <dd>{result.optimal}</dd>
        </div>
      </dl>
      <div className="result-buttons">
        <button type="button" onClick={onShowSolution}>
          Show solution
        </button>
        <button type="button" className="primary" autoFocus onClick={onNext}>
          {isLast ? 'See final score' : 'Next card'}
        </button>
      </div>
    </section>
  );
}
