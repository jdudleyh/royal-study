import { useState } from 'react';
import { shareLink } from './platform';

type Props = Readonly<{
  url: string;
  /** Goes with the link when it is sent from a phone. */
  text: string;
  label?: string;
}>;

export function ShareButton({ url, text, label = 'Share' }: Props) {
  const [outcome, setOutcome] = useState<'shared' | 'copied' | 'failed' | null>(null);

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
      onClick={async () => setOutcome(await shareLink(url, text))}
    >
      {outcome === 'copied' ? 'Link copied' : label}
    </button>
  );
}
