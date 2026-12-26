import type { Settings } from '../engine/types';

/** When the study timer of a round that starts now expires, or null if it is off. */
export function studyDeadline({ studyTimerSeconds }: Settings): number | null {
  return studyTimerSeconds === null ? null : Date.now() + studyTimerSeconds * 1000;
}
