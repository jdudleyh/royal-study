import { playingBid } from '../engine/hiddenBids';
import type { HiddenState } from '../engine/hiddenBids';
import { MenuButton, formatTime } from './HUD';
import type { Names } from './persistence';

type Props = Readonly<{
  state: HiddenState;
  names: Names;
  secondsLeft: number | null;
  /** Between turns there is only the score. */
  scoreOnly: boolean;
  onMenu: () => void;
}>;

export function TwoPlayerHUD({ state, names, secondsLeft, scoreOnly, onMenu }: Props) {
  const { scores, settings, round } = state;
  const score = (player: 0 | 1) => (
    <div>
      <dt>{names[player]}</dt>
      <dd>
        {scores[player]}
        <small>/{settings.targetPoints}</small>
      </dd>
    </div>
  );
  return (
    <header className="hud">
      <dl>
        {score(0)}
        {score(1)}
        {!scoreOnly && (
          <div>
            <dt>Bid</dt>
            <dd>{playingBid(round)?.value ?? '–'}</dd>
          </div>
        )}
        {!scoreOnly &&
          (secondsLeft === null ? (
            <div>
              <dt>Moves</dt>
              <dd>{round.steps.length}</dd>
            </div>
          ) : (
            <div className={secondsLeft <= 10 ? 'alert' : undefined}>
              <dt>Time</dt>
              <dd>{formatTime(secondsLeft)}</dd>
            </div>
          ))}
      </dl>
      <MenuButton onClick={onMenu} />
    </header>
  );
}
