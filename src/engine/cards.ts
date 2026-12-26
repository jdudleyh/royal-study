import { SQUARES, encodePosition, isLegalPosition } from './board';
import { pick } from './rng';
import type { RngState } from './rng';
import { bfsFrom, targetsCloserThan } from './solver';
import type { Difficulty, Level, Position } from './types';

export type DrawOptions = Readonly<{
  /** Current board. */
  from: Position;
  /** Level being played; decides which transforms count toward the distance. */
  level: Level;
  /** Lowest optimal cost from `from` that the card may have. Default 3. */
  minDistance?: number;
  /** Default 'any'. */
  difficulty?: Difficulty;
}>;

/**
 * Fewest and most piece moves to the card in each band, RULES §6. Transforms are not
 * counted: with them, some boards have no target 9 or more away.
 */
export const DIFFICULTY_BANDS: Readonly<
  Record<Difficulty, Readonly<{ min: number; max: number }>>
> = {
  any: { min: 0, max: Infinity },
  easy: { min: 3, max: 5 },
  medium: { min: 6, max: 8 },
  hard: { min: 9, max: Infinity },
};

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
  const { from, level, minDistance = DEFAULT_MIN_DISTANCE, difficulty = 'any' } = options;
  const { min, max } = DIFFICULTY_BANDS[difficulty];
  const distances = bfsFrom(from);
  const tooClose = targetsCloserThan(from, level, minDistance);
  return pick(
    rng,
    allLegalPositions().filter((target) => {
      const key = encodePosition(target);
      const moves = distances.get(key)!; // every legal position is reachable, RULES §7
      return !tooClose.has(key) && moves >= min && moves <= max;
    }),
  );
}
