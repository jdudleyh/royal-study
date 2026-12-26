import { SQUARES, encodePosition, isLegalPosition } from './board';
import { pick } from './rng';
import type { RngState } from './rng';
import { targetsCloserThan } from './solver';
import type { Level, Position } from './types';

export type DrawOptions = Readonly<{
  /** Current board. */
  from: Position;
  /** Level being played; decides which transforms count toward the distance. */
  level: Level;
  /** Lowest optimal cost from `from` that the card may have. Default 3. */
  minDistance?: number;
}>;

const DEFAULT_MIN_DISTANCE = 3;

let cachedPositions: readonly Position[] | undefined;

/** All 7,560 legal positions, always in the same order. */
export function allLegalPositions(): readonly Position[] {
  cachedPositions ??= SQUARES.flatMap((K) =>
    SQUARES.flatMap((Q) =>
      SQUARES.flatMap((R) =>
        SQUARES.flatMap((B) => SQUARES.map((N): Position => ({ K, Q, R, B, N }))),
      ),
    ),
  ).filter(isLegalPosition);
  return cachedPositions;
}

/**
 * Draws a card uniformly at random from the eligible positions, RULES §6.
 * Without options (the setup card), every legal position is eligible.
 */
export function drawCard(
  rng: RngState,
  options?: DrawOptions,
): [card: Position, rng: RngState] {
  if (!options) return pick(rng, allLegalPositions());
  const { from, level, minDistance = DEFAULT_MIN_DISTANCE } = options;
  const tooClose = targetsCloserThan(from, level, minDistance);
  return pick(
    rng,
    allLegalPositions().filter((target) => !tooClose.has(encodePosition(target))),
  );
}
