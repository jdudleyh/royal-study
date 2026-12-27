import { activeBid } from '../engine/duel';
import type { DuelState } from '../engine/duel';
import { YOU } from './duelPlayers';
import { MenuButton, formatTime } from './HUD';

type Props = Readonly<{ state: DuelState; secondsLeft: number | null; onMenu: () => void }>;

export function DuelHUD({ state, secondsLeft, onMenu }: Props) {
  const { scores, settings, round } = state;
  const bid = activeBid(round);
  const isAnswering = secondsLeft !== null;
  const score = (label: string, points: number) => (
    <div>
      <dt>{label}</dt>
      <dd>
        {points}
        <small>/{settings.targetPoints}</small>
      </dd>
    </div>
  );
  return (
    <header className="hud">
      <dl>
        {score('You', scores[0])}
        {score('Computer', scores[1])}
        <div className={isAnswering ? 'alert' : undefined}>
          <dt>{bid ? (bid.player === YOU ? 'Your bid' : 'Its bid') : 'Bid'}</dt>
          <dd>{bid?.value ?? '–'}</dd>
        </div>
        {isAnswering ? (
          <div className="alert">
            <dt>Time</dt>
            <dd>{formatTime(secondsLeft)}</dd>
          </div>
        ) : (
          <div>
            <dt>Moves</dt>
            <dd>{round.steps.length}</dd>
          </div>
        )}
      </dl>
      <MenuButton onClick={onMenu} />
    </header>
  );
}
