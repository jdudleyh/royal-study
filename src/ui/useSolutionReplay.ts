import { useMemo, useState } from 'react';
import { solutionFrames } from '../engine/solutionFrames';
import type { Level, Position } from '../engine/types';

/** Stepping through the optimal solution. Never available before the round is over. */
export function useSolutionReplay(
  roundOver: boolean,
  startBoard: Position,
  target: Position,
  level: Level,
) {
  /** The step being shown, or null when the solution isn't open. */
  const [step, setStep] = useState<number | null>(null);
  const isOpen = roundOver && step !== null;
  const frames = useMemo(
    () => (isOpen ? solutionFrames(startBoard, target, level) : null),
    [isOpen, startBoard, target, level],
  );
  const index = step ?? 0;

  function go(to: number) {
    if (frames) setStep(Math.min(Math.max(to, 0), frames.length - 1));
  }
  const close = () => setStep(null);

  return {
    frames,
    index,
    frame: frames?.[index],
    open: () => setStep(0),
    go,
    close,
    /** Whether the solution is open, in which case it takes every key. */
    handleKey(key: string): boolean {
      if (!frames) return false;
      if (key === 'ArrowRight') go(index + 1);
      else if (key === 'ArrowLeft') go(index - 1);
      else if (key === 'Escape') close();
      return true;
    },
  };
}
