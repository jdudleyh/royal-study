import { activeBid } from './duel';
import type { DuelAction, DuelState, Player } from './duel';
import { int, next } from './rng';
import { solutionFrames } from './solutionFrames';
import { optimalCost } from './solver';

export type Skill = 'novice' | 'club' | 'master';

type Habits = Readonly<{
  /** Range its number lies above the optimal count. */
  extra: readonly [min: number, max: number];
  secondsPerMove: number;
  /** Chance of letting a call pass that it could have beaten narrowly. */
  misses: number;
}>;

const HABITS: Readonly<Record<Skill, Habits>> = {
  novice: { extra: [2, 4], secondsPerMove: 10, misses: 0.4 },
  club: { extra: [0, 2], secondsPerMove: 6, misses: 0 },
  master: { extra: [0, 0], secondsPerMove: 3, misses: 0 },
};

const SECONDS_TO_LOOK = 5;
/** Even a careless player notices a call this far above its own number. */
const OBVIOUS_MARGIN = 3;

export type ComputerPlan = Readonly<{
  /** The number of moves it believes it needs; it can always do it in that many. */
  estimate: number;
  /** Seconds from seeing the card to knowing its number. */
  thinkSeconds: number;
  /** Whether it overlooks a narrow chance to challenge this round. */
  careless: boolean;
}>;

/** What the computer makes of the current card. Depends only on the game, not on when it's asked. */
export function computerPlan(
  { settings, seed, history, round }: DuelState,
  skill: Skill,
  me: Player,
): ComputerPlan {
  const { extra, secondsPerMove, misses } = HABITS[skill];
  const optimal = optimalCost(round.startBoard, round.target, settings.level);
  // Its own random stream, so it can't affect or follow the cards.
  const cardNumber = history.length + (round.result ? 0 : 1);
  const stream = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) + cardNumber * 7919 + me * 104729;
  const [above, afterExtra] = int(stream, extra[1] - extra[0] + 1);
  const [pace, afterPace] = next(afterExtra);
  const [luck] = next(afterPace);
  return {
    estimate: optimal + extra[0] + above,
    thinkSeconds: SECONDS_TO_LOOK + optimal * secondsPerMove * (0.8 + 0.4 * pace),
    careless: luck < misses,
  };
}

/** The computer's next action, or null when it is waiting for the other player. */
export function computerAction(state: DuelState, skill: Skill, me: Player): DuelAction | null {
  const { phase, round, settings } = state;
  if (phase === 'studying') {
    return { type: 'call', player: me, value: computerPlan(state, skill, me).estimate };
  }
  if (phase === 'answering' && round.call && round.call.player !== me) {
    const { estimate, careless } = computerPlan(state, skill, me);
    const margin = round.call.value - estimate;
    if (margin <= 0 || (careless && margin < OBVIOUS_MARGIN)) return { type: 'pass', player: me };
    return { type: 'challenge', player: me, value: estimate };
  }
  if (phase === 'executing' && activeBid(round)?.player === me) {
    const frames = solutionFrames(round.startBoard, round.target, settings.level);
    const step = frames[round.steps.length + 1]?.step;
    if (!step) return { type: 'giveUp', player: me };
    if (step.type === 'transform') return { type: 'transform', player: me, op: step.op };
    return { type: 'move', player: me, piece: step.move.piece, to: step.move.to };
  }
  return null;
}
