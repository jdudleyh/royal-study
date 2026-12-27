import { useEffect, useState } from 'react';

/** Longer than a hurried second tap takes. */
const SETTLE_MS = 700;

/**
 * False for a moment after `stage` changes. Buttons that swap places use it, so a second
 * tap meant for the old button doesn't press the new one.
 */
export function useSettled(stage: string): boolean {
  const [settledStage, setSettledStage] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSettledStage(stage), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [stage]);
  return settledStage === stage;
}
