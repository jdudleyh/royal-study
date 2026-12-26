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

/** An optimal solution as pictures: the start, then one frame per step, transforms first. */
export function solutionFrames(
  startBoard: Position,
  target: Position,
  level: Level,
): readonly SolutionFrame[] {
  const { transformOps, moves } = solve(startBoard, target, level);
  let board = startBoard;
  let card = target;
  const frames: SolutionFrame[] = [{ board, card, step: null }];
  for (const op of transformOps) {
    card = applyTransform(card, op);
    frames.push({ board, card, step: { type: 'transform', op } });
  }
  for (const move of moves) {
    board = applyMove(board, move);
    frames.push({ board, card, step: { type: 'move', move } });
  }
  return frames;
}
