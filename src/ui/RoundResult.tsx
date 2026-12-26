import type { Round, RoundResult as Result } from '../engine/types';

type Props = Readonly<{
  round: Round;
  result: Result;
  /** Whether the game ends after this round. */
  isLast: boolean;
  onNext: () => void;
}>;

function explain({ bid, usedUndo }: Round, { outcome, movesUsed, point }: Result): [string, string] {
  if (outcome === 'timedOut') return ['Time ran out', 'No bid before the timer ended, so no point.'];
  if (outcome === 'gaveUp') return ['Card given up', 'No point this time.'];
  if (point) return ['Solved: 1 point', 'You kept to your bid.'];
  if (usedUndo && movesUsed <= (bid ?? 0)) return ['Solved with undo', 'Rounds with undo score no point.'];
  return ['Solved, over your bid', 'No point this time.'];
}

export function RoundResult({ round, result, isLast, onNext }: Props) {
  const [title, detail] = explain(round, result);
  return (
    <section className={result.point ? 'result won' : 'result'} aria-label="Round result">
      <div role="status">
        <h2>{title}</h2>
        <p>{detail}</p>
        {result.perfectRead && <p className="badge">Perfect read: you bid the optimal count</p>}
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
      <button type="button" className="primary" autoFocus onClick={onNext}>
        {isLast ? 'See final score' : 'Next card'}
      </button>
    </section>
  );
}
