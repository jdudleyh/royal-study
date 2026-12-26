import type { GameState } from '../engine/types';

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function GameOver({ state, onNewGame }: { state: GameState; onNewGame: () => void }) {
  const results = state.history.flatMap(({ result }) => (result ? [result] : []));
  // Moves in unfinished rounds can't be compared with an optimal solution.
  const solved = results.filter(({ outcome }) => outcome === 'matched');
  return (
    <main className="page">
      <h1>Game over</h1>
      <p className="final-score">
        {state.score} {state.score === 1 ? 'point' : 'points'}
        <small> from {results.length} cards</small>
      </p>
      <dl className="totals">
        <div>
          <dt>Cards solved</dt>
          <dd>{solved.length}</dd>
        </div>
        <div>
          <dt>Your moves on them</dt>
          <dd>{sum(solved.map(({ movesUsed }) => movesUsed))}</dd>
        </div>
        <div>
          <dt>Optimal moves</dt>
          <dd>{sum(solved.map(({ optimal }) => optimal))}</dd>
        </div>
        <div>
          <dt>Perfect reads</dt>
          <dd>{results.filter(({ perfectRead }) => perfectRead).length}</dd>
        </div>
        <div>
          <dt>Seed</dt>
          <dd>{state.seed}</dd>
        </div>
      </dl>
      <button type="button" className="primary" autoFocus onClick={onNewGame}>
        New game
      </button>
    </main>
  );
}
