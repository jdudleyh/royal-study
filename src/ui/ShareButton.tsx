import { useState } from 'react';
import type { Level, Puzzle } from '../engine/types';
import { shareLink } from './platform';
import { puzzleUrl } from './puzzleLink';

/** Shares the puzzle without giving away how many moves it needs. */
export function ShareButton({ level, puzzle }: { level: Level; puzzle: Puzzle }) {
  const [outcome, setOutcome] = useState<'shared' | 'copied' | 'failed' | null>(null);
  const url = puzzleUrl(level, puzzle);

  if (outcome === 'failed') {
    return (
      <input
        className="share-link"
        aria-label="Copy this link"
        readOnly
        autoFocus
        value={url}
        onFocus={(event) => event.target.select()}
      />
    );
  }
  return (
    <button
      type="button"
      className="share"
      aria-live="polite"
      onClick={async () =>
        setOutcome(await shareLink(url, `Royal Study, level ${level}: can you solve this card?`))
      }
    >
      {outcome === 'copied' ? 'Link copied' : 'Share'}
    </button>
  );
}
