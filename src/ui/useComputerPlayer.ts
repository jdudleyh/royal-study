import { useEffect } from 'react';
import { computerAction, computerPlan } from '../engine/computer';
import type { Skill } from '../engine/computer';
import type { DuelAction, DuelState, Player } from '../engine/duel';

/** A pace at which its moves are easy to follow. */
const MOVE_MS = 1100;
/** It answers a call within this range, so nobody waits long. */
const ANSWER_MS = { min: 3_000, max: 15_000 };

function delay(state: DuelState, skill: Skill, me: Player, roundStart: number): number {
  if (state.phase === 'executing') return MOVE_MS;
  const ready = roundStart + computerPlan(state, skill, me).thinkSeconds * 1000 - Date.now();
  if (state.phase === 'studying') return Math.max(ready, 0);
  return Math.min(Math.max(ready, ANSWER_MS.min), ANSWER_MS.max);
}

/** Plays `me` by dispatching the same actions a person would. */
export function useComputerPlayer(
  state: DuelState,
  skill: Skill,
  me: Player,
  roundStart: number,
  act: (action: DuelAction) => void,
): void {
  useEffect(() => {
    const action = computerAction(state, skill, me);
    if (!action) return;
    const timer = setTimeout(() => act(action), delay(state, skill, me, roundStart));
    return () => clearTimeout(timer);
  }, [state, skill, me, roundStart, act]);
}
