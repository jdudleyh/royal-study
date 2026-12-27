// Device features that may be missing. Everything here degrades silently.

export const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator;

export function vibrate(milliseconds: number): void {
  if (canVibrate) navigator.vibrate(milliseconds);
}

/** Opens the share menu on phones and tablets; elsewhere copies the link. */
export async function shareLink(url: string, text: string): Promise<'shared' | 'copied' | 'failed'> {
  if ('share' in navigator && window.matchMedia?.('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: 'Royal Study', text, url });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'shared'; // closed
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed'; // for example, no clipboard without https
  }
}

/** Opened from its icon on the home screen, not in a browser tab. */
export function isInstalled(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches ?? false;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Keeps the screen on until the returned function is called. */
export function holdWakeLock(): () => void {
  if (!('wakeLock' in navigator)) return () => undefined;
  let lock: WakeLockSentinel | null = null;
  let released = false;

  const acquire = async () => {
    if (released || document.visibilityState !== 'visible') return;
    try {
      const acquired = await navigator.wakeLock.request('screen');
      if (released) void acquired.release();
      else lock = acquired;
    } catch {
      // Refused, for example in battery saver mode.
    }
  };
  // The browser drops the lock whenever the page is hidden.
  const onVisibilityChange = () => void acquire();

  document.addEventListener('visibilitychange', onVisibilityChange);
  void acquire();
  return () => {
    released = true;
    document.removeEventListener('visibilitychange', onVisibilityChange);
    void lock?.release().catch(() => undefined);
  };
}
