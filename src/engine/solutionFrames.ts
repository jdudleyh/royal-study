import { applyMove } from './moves';
import { solve } from './solver';
import { applyTransform } from './transforms';
import type { Level, Position, Step } from './types';

export type SolutionFrame = Readonly<{
  board: Position;
  card: Position;
  /** The step that led here; null for the starting position. */
  step: Step | null;
}>;

/** Steps as pictures: the start, then one frame per step. */
export function stepFrames(
  startBoard: Position,
  target: Position,
  steps: readonly Step[],
): readonly SolutionFrame[] {
  let board = startBoard;
  let card = target;
  const frames: SolutionFrame[] = [{ board, card, step: null }];
  for (const step of steps) {
    if (step.type === 'transform') card = applyTransform(card, step.op);
    else board = applyMove(board, step.move);
    frames.push({ board, card, step });
  }
  return frames;
}

/** An optimal solution as pictures, transforms first. */
export function solutionFrames(
  startBoard: Position,
  target: Position,
  level: Level,
): readonly SolutionFrame[] {
  const { transformOps, moves } = solve(startBoard, target, level);
  return stepFrames(startBoard, target, [
    ...transformOps.map((op): Step => ({ type: 'transform', op })),
    ...moves.map((move): Step => ({ type: 'move', move })),
  ]);
}
