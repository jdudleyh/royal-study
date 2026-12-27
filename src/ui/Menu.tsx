import type { GameState } from '../engine/types';
import { ThemeChoice } from './ThemeChoice';

type Props = Readonly<{ state: GameState; onClose: () => void; onLeave: () => void }>;

export function Menu({ state: { settings, seed }, onClose, onLeave }: Props) {
  return (
    <div className="overlay">
      <section className="menu" role="dialog" aria-modal="true" aria-label="Menu">
        <h2>This game</h2>
        <dl className="totals">
          <div>
            <dt>Level</dt>
            <dd>{settings.level}</dd>
          </div>
          <div>
            <dt>Mode</dt>
            <dd>{settings.mode === 'practice' ? 'Practice' : 'Challenge'}</dd>
          </div>
          <div>
            <dt>Seed</dt>
            <dd>{seed}</dd>
          </div>
        </dl>
        <ThemeChoice />
        <p className="shortcuts">
          Keys: R and Shift+R rotate, H and V flip, U undo, Enter confirm, Esc deselect, arrows step
          through a solution.
        </p>
        <button type="button" className="primary" autoFocus onClick={onClose}>
          Back to the board
        </button>
        <button type="button" onClick={onLeave}>
          Leave (game stays saved)
        </button>
      </section>
    </div>
  );
}
