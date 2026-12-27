import type { DuelState } from '../engine/duel';
import { YOU } from './duelPlayers';
import type { SavedDuel } from './persistence';
import { SKILL_NAMES } from './skills';

const count = (state: DuelState, test: (round: DuelState['history'][number]) => boolean) =>
  state.history.filter(test).length;

export function DuelOver({ duel, onNewGame }: { duel: SavedDuel; onNewGame: () => void }) {
  const { state, skill } = duel;
  const [you, computer] = state.scores;
  return (
    <main className="page">
      <h1>{you > computer ? 'You win!' : 'The computer wins'}</h1>
      <p className="final-score">
        {you}–{computer}
        <small> against {SKILL_NAMES[skill]}</small>
      </p>
      <dl className="totals">
        <div>
          <dt>Cards played</dt>
          <dd>{state.history.length}</dd>
        </div>
        <div>
          <dt>Cards you solved</dt>
          <dd>{count(state, ({ result }) => result?.winner === YOU && result.outcome === 'matched')}</dd>
        </div>
        <div>
          <dt>Your challenges</dt>
          <dd>{count(state, ({ challenge }) => challenge?.player === YOU)}</dd>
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
