import { useEffect, useState } from 'react';
import { holdWakeLock } from './platform';

/**
 * Seconds left until `deadline`, or null when no timer is running. Works from the
 * wall clock, so backgrounding or reloading the page doesn't stop it.
 */
export function useStudyTimer(deadline: number | null, onExpire: () => void): number | null {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time >= deadline) onExpire();
    };
    tick();
    const interval = setInterval(tick, 250);
    const releaseWakeLock = holdWakeLock();
    return () => {
      clearInterval(interval);
      releaseWakeLock();
    };
  }, [deadline, onExpire]);

  return deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000));
}
