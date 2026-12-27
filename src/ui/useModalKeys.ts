import { useEffect } from 'react';

/** Keeps game shortcuts from acting behind an open window. Escape closes it. */
export function useModalKeys(onClose: () => void): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      event.stopPropagation();
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown, true); // before the game's own listener
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);
}
