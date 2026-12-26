import { expect, test } from 'vitest';
import { drawCard } from '../../src/engine/cards';
import { solutionFrames } from '../../src/engine/solutionFrames';
import { optimalCost } from '../../src/engine/solver';
import type { Level } from '../../src/engine/types';

test.each([1, 2, 3] as Level[])('ends solved after the optimal number of steps at level %i', (level) => {
  let rng = 3;
  for (let i = 0; i < 10; i++) {
    const [board, afterBoard] = drawCard(rng);
    const [target, afterTarget] = drawCard(afterBoard, { from: board, level });
    rng = afterTarget;
    const frames = solutionFrames(board, target, level);
    expect(frames[0]).toEqual({ board, card: target, step: null });
    expect(frames).toHaveLength(optimalCost(board, target, level) + 1);
    expect(frames.at(-1)!.board).toEqual(frames.at(-1)!.card);
  }
});
