// Prints how many moves optimal play needs, for 1,000 seeded random pairs per level.
// Run with: npx tsx scripts/analyze.ts
import { drawCard } from '../src/engine/cards';
import { optimalCost } from '../src/engine/solver';
import type { Level } from '../src/engine/types';

const PAIRS = 1000;
const SEED = 1;
const LEVELS: readonly Level[] = [1, 2, 3];

const costs: Record<Level, number[]> = { 1: [], 2: [], 3: [] };
let rng = SEED;
for (let i = 0; i < PAIRS; i++) {
  const [from, afterFrom] = drawCard(rng);
  const [target, afterTarget] = drawCard(afterFrom);
  rng = afterTarget;
  for (const level of LEVELS) costs[level].push(optimalCost(from, target, level));
}

for (const level of LEVELS) {
  const values = costs[level];
  const max = Math.max(...values);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  console.log(`\nLevel ${level}: mean ${mean.toFixed(2)}, max ${max}`);
  for (let cost = 0; cost <= max; cost++) {
    const count = values.filter((value) => value === cost).length;
    const bar = '#'.repeat(Math.round(count / 10));
    console.log(`${String(cost).padStart(3)} ${String(count).padStart(5)} ${bar}`);
  }
}

const shortened = costs[3].filter((cost, i) => cost < costs[1][i]!).length;
console.log(`\nTransforms shorten the solution in ${((100 * shortened) / PAIRS).toFixed(1)}% of pairs.`);
