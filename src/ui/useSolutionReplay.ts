import { useMemo, useState } from 'react';
import { solutionFrames, stepFrames } from '../engine/solutionFrames';
import type { Level, Position, Step } from '../engine/types';

/**
 * Stepping through the optimal solution, or through the moves that were played.
 * Never available before the round is over.
 */
export function useSolutionReplay(
  roundOver: boolean,
  startBoard: Position,
  target: Position,
  level: Level,
  played: readonly Step[] = [],
) {
  /** What is being shown and how far it is, or null when it isn't open. */
  const [shown, setShown] = useState<{ showsPlayed: boolean; step: number } | null>(null);
  const isOpen = roundOver && shown !== null;
  const showsPlayed = shown?.showsPlayed ?? false;
  const frames = useMemo(() => {
    if (!isOpen) return null;
    return showsPlayed
      ? stepFrames(startBoard, target, played)
      : solutionFrames(startBoard, target, level);
  }, [isOpen, showsPlayed, startBoard, target, level, played]);
  const index = shown?.step ?? 0;

  function go(to: number) {
    if (frames) setShown({ showsPlayed, step: Math.min(Math.max(to, 0), frames.length - 1) });
  }
  const close = () => setShown(null);

  return {
    frames,
    index,
    frame: frames?.[index],
    showsPlayed,
    open: () => setShown({ showsPlayed: false, step: 0 }),
    openPlayed: () => setShown({ showsPlayed: true, step: 0 }),
    go,
    close,
    /** Whether the replay is open, in which case it takes every key. */
    handleKey(key: string): boolean {
      if (!frames) return false;
      if (key === 'ArrowRight') go(index + 1);
      else if (key === 'ArrowLeft') go(index - 1);
      else if (key === 'Escape') close();
      return true;
    },
  };
}
