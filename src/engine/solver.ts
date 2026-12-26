import { decodePosition, encodePosition } from './board';
import { legalMoves } from './moves';
import { ORIENTATIONS, ORIENTATION_MIN_COST, ORIENTATION_OPS, applyOrientation } from './transforms';
import type { Level, Move, Orientation, Position, TransformOp } from './types';

export type Solution = Readonly<{
  cost: number;
  /** Apply to the target card, in order. */
  transformOps: readonly TransformOp[];
  /** Apply to the board, in order. */
  moves: readonly Move[];
}>;

type Search = Readonly<{
  distances: ReadonlyMap<string, number>;
  /** How each position was first reached; the start has no entry. */
  arrivals: ReadonlyMap<string, Readonly<{ fromKey: string; move: Move }>>;
}>;

// Memoization only: results never depend on what is cached.
const CACHE_LIMIT = 8;
const cache = new Map<string, Search>();

type Node = Readonly<{ position: Position; key: string }>;
type Neighbor = Node & Readonly<{ arrival: Readonly<{ fromKey: string; move: Move }> }>;

// At most 7,560 entries, one per legal position.
const neighborCache = new Map<string, readonly Neighbor[]>();

function neighborsOf({ position, key: fromKey }: Node): readonly Neighbor[] {
  const cached = neighborCache.get(fromKey);
  if (cached) return cached;
  const neighbors = legalMoves(position).map((move): Neighbor => {
    // legalMoves already vouches for the move, so skip applyMove's re-check.
    const next: Position = { ...position, [move.piece]: move.to };
    return { position: next, key: encodePosition(next), arrival: { fromKey, move } };
  });
  neighborCache.set(fromKey, neighbors);
  return neighbors;
}

function search(from: Position): Search {
  const start: Node = { position: from, key: encodePosition(from) };
  const distances = new Map([[start.key, 0]]);
  const arrivals = new Map<string, Neighbor['arrival']>();
  const queue = [start];
  for (const current of queue) {
    const nextDistance = distances.get(current.key)! + 1;
    for (const neighbor of neighborsOf(current)) {
      if (distances.has(neighbor.key)) continue;
      distances.set(neighbor.key, nextDistance);
      arrivals.set(neighbor.key, neighbor.arrival);
      queue.push(neighbor);
    }
  }
  return { distances, arrivals };
}

function cachedSearch(from: Position): Search {
  const key = encodePosition(from);
  const result = cache.get(key) ?? search(from);
  cache.delete(key); // re-insert as most recently used
  cache.set(key, result);
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  return result;
}

/** Fewest piece moves from `position` to every reachable position, by position key. */
export function bfsFrom(position: Position): ReadonlyMap<string, number> {
  return cachedSearch(position).distances;
}

/** Fewest piece moves between two positions, with no card transforms (Level 1). */
export function distance(from: Position, to: Position): number {
  const result = bfsFrom(from).get(encodePosition(to));
  if (result === undefined) {
    throw new Error(`No path from ${encodePosition(from)} to ${encodePosition(to)}`);
  }
  return result;
}

function bestOrientation(
  from: Position,
  target: Position,
  level: Level,
): { orientation: Orientation; cost: number } {
  // Identity costs nothing at every level. Ties keep the earlier orientation.
  let best = { orientation: 'identity' as Orientation, cost: distance(from, target) };
  for (const orientation of ORIENTATIONS) {
    const transformCost = ORIENTATION_MIN_COST[level][orientation];
    if (transformCost === undefined) continue;
    const cost = transformCost + distance(from, applyOrientation(target, orientation));
    if (cost < best.cost) best = { orientation, cost };
  }
  return best;
}

/** Fewest moves to solve the card, transforms included, RULES §4. */
export function optimalCost(from: Position, target: Position, level: Level): number {
  return bestOrientation(from, target, level).cost;
}

/**
 * Position keys of every target whose `optimalCost` from `from` is below `limit`.
 * Much faster than calling `optimalCost` on every card.
 */
export function targetsCloserThan(from: Position, level: Level, limit: number): Set<string> {
  const close = new Set<string>();
  for (const [key, moves] of bfsFrom(from)) {
    if (moves >= limit) break; // the search lists positions nearest first
    const reached = decodePosition(key);
    // Orienting a reached position gives a target that the inverse orientation solves.
    // Inverses cost the same and are available at the same levels.
    for (const orientation of ORIENTATIONS) {
      const transformCost = ORIENTATION_MIN_COST[level][orientation];
      if (transformCost !== undefined && moves + transformCost < limit) {
        close.add(encodePosition(applyOrientation(reached, orientation)));
      }
    }
  }
  return close;
}

/** One concrete optimal plan; its length equals `optimalCost`. */
export function solve(from: Position, target: Position, level: Level): Solution {
  const { orientation, cost } = bestOrientation(from, target, level);
  const { arrivals } = cachedSearch(from);
  const moves: Move[] = [];
  let arrival = arrivals.get(encodePosition(applyOrientation(target, orientation)));
  while (arrival) {
    moves.unshift(arrival.move);
    arrival = arrivals.get(arrival.fromKey);
  }
  return { cost, transformOps: ORIENTATION_OPS[orientation], moves };
}
