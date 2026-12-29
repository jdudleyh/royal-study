import type { Player } from '../engine/duel';
import type { HiddenState } from '../engine/hiddenBids';
import { Lineup } from './Character';
import type { Names } from './persistence';

type Props = Readonly<{
  state: HiddenState;
  names: Names;
  /** For the player who hasn't seen how the last card ended. */
  onLookBack: () => void;
  onNewGame: () => void;
}>;

export function TwoPlayerOver({ state, names, onLookBack, onNewGame }: Props) {
  const { scores, history, seed } = state;
  const solved = (player: Player) =>
    history.filter(({ result }) => result?.outcome === 'matched' && result.winner === player).length;
  return (
    <main className="page">
      <Lineup />
      <h1>{names[scores[0] > scores[1] ? 0 : 1]} wins!</h1>
      <p className="final-score">
        {scores.join('–')}
        <small> {names.join(' and ')}</small>
      </p>
      <dl className="totals">
        <div>
          <dt>Cards played</dt>
          <dd>{history.length}</dd>
        </div>
        {([0, 1] as const).map((player) => (
          <div key={player}>
            <dt>Cards {names[player]} solved</dt>
            <dd>{solved(player)}</dd>
          </div>
        ))}
        <div>
          <dt>Seed</dt>
          <dd>{seed}</dd>
        </div>
      </dl>
      <button type="button" onClick={onLookBack}>
        Look back at the last card
      </button>
      <button type="button" className="primary" onClick={onNewGame}>
        New game
      </button>
    </main>
  );
}
