import { sharedGame } from '../engine/serialize';
import type { GameState } from '../engine/types';
import { Lineup } from './Character';
import { gameUrl } from './links';
import { ShareButton } from './ShareButton';

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function GameOver({ state, onNewGame }: { state: GameState; onNewGame: () => void }) {
  const results = state.history.flatMap(({ result }) => (result ? [result] : []));
  // Moves in unfinished rounds can't be compared with an optimal solution.
  const solved = results.filter(({ outcome }) => outcome === 'matched');
  const points = `${state.score} ${state.score === 1 ? 'point' : 'points'}`;
  const cards = `${results.length} ${results.length === 1 ? 'card' : 'cards'}`;
  return (
    <main className="page">
      <Lineup />
      <h1>Game over</h1>
      <p className="final-score">
        {points}
        <small> from {cards}</small>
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
        {!state.settings.cards && (
          <div>
            <dt>Seed</dt>
            <dd>{state.seed}</dd>
          </div>
        )}
      </dl>
      <button type="button" className="primary" autoFocus onClick={onNewGame}>
        New game
      </button>
      <ShareButton
        url={gameUrl(sharedGame(state))}
        text={`Royal Study, level ${state.settings.level}: I scored ${points} from ${cards}. Can you beat that?`}
        label="Share this game"
      />
    </main>
  );
}
