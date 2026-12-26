import { SQUARES, encodePosition, isLegalPosition } from './board';
import { pick } from './rng';
import type { RngState } from './rng';
import type { Position } from './types';

export type DrawOptions = Readonly<{
  /** Current board; the drawn card always differs from it. */
  from?: Position;
  /** Minimum optimal distance from `from`. Not enforced yet, see drawCard. */
  minDistance?: number;
}>;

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

/** Draws a card uniformly at random from the eligible positions, RULES §6. */
export function drawCard(
  rng: RngState,
  options: DrawOptions = {},
): [card: Position, rng: RngState] {
  // TODO(phase 2): use the solver to reject cards closer than `minDistance`
  // (RULES §6 default: 3). Until then only the current board itself is excluded.
  const { from } = options;
  if (!from) return pick(rng, allLegalPositions());
  const fromKey = encodePosition(from);
  return pick(
    rng,
    allLegalPositions().filter((position) => encodePosition(position) !== fromKey),
  );
}
