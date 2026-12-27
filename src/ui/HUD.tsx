import type { GameState } from '../engine/types';

type Props = Readonly<{
  state: GameState;
  secondsLeft: number | null;
  onMenu: () => void;
}>;

export function MenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="icon-button" aria-label="Menu" onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 7h16M4 12h16M4 17h16" />
      </svg>
    </button>
  );
}

export function formatTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function HUD({ state, secondsLeft, onMenu }: Props) {
  const { settings, phase, score, round, history } = state;
  const cardNumber = history.length + (round.result ? 0 : 1);
  const moves = round.steps.length;
  const overBid = round.bid !== null && moves > round.bid;
  const showTimer = phase === 'studying' && secondsLeft !== null;

  return (
    <header className="hud">
      <dl>
        <div>
          <dt>Card</dt>
          <dd>
            {cardNumber}
            <small>/{settings.maxCards}</small>
          </dd>
        </div>
        <div>
          <dt>Score</dt>
          <dd>
            {score}
            <small>/{settings.targetPoints}</small>
          </dd>
        </div>
        <div>
          <dt>Bid</dt>
          <dd>{round.bid ?? '–'}</dd>
        </div>
        {showTimer ? (
          <div className={secondsLeft <= 10 ? 'alert' : undefined}>
            <dt>Time</dt>
            <dd>{formatTime(secondsLeft)}</dd>
          </div>
        ) : (
          <div className={overBid ? 'alert' : undefined}>
            <dt>{overBid ? 'Over bid' : 'Moves'}</dt>
            <dd>{moves}</dd>
          </div>
        )}
      </dl>
      <MenuButton onClick={onMenu} />
    </header>
  );
}
