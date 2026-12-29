import { useState } from 'react';
import type { Settings } from '../engine/types';
import { Lineup } from './Character';
import { Guide } from './Guide';
import { UpdatePrompt } from './UpdatePrompt';

type Props = Readonly<{ settings: Settings; onStart: () => void; onDecline: () => void }>;

/** Shown when a shared game is opened, so its study timer waits until you are ready. */
export function Invitation({ settings, onStart, onDecline }: Props) {
  const [guideOpen, setGuideOpen] = useState(false);
  const { level, mode, studyTimerSeconds, maxCards } = settings;
  const facts: readonly (readonly [string, string | number])[] = [
    ['Cards', maxCards],
    ['Level', level],
    ['Mode', mode === 'practice' ? 'Practice (undo)' : 'Challenge'],
    ['Study timer', studyTimerSeconds === null ? 'Off' : `${studyTimerSeconds} s`],
  ];
  return (
    <main className="page">
      <Lineup />
      <h1>Shared game</h1>
      <p>
        Play the same cards as the person who sent this link, then compare your final scores. Every
        card starts from the same position for both of you, however the one before it went.
      </p>
      <UpdatePrompt />
      <dl className="totals">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="primary" autoFocus onClick={onStart}>
        Start game
      </button>
      <button type="button" onClick={() => setGuideOpen(true)}>
        How to play
      </button>
      <button type="button" onClick={onDecline}>
        Not now
      </button>
      {guideOpen && <Guide onClose={() => setGuideOpen(false)} />}
    </main>
  );
}
