Read CLAUDE.md, docs/RULES.md §4 and §7, and docs/ARCHITECTURE.md "Solver".

Phase 2: implement `src/engine/solver.ts`.

- `bfsFrom(position): Map<key, distance>` over legal piece moves only.
- `distance(from, to): number` (cache the BFS by `from` key; small LRU is fine).
- `optimalCost(from, target, level)`: min over orientations allowed at `level` of
  `orientationCost + distance(from, orient(target))`.
- `solve(from, target, level)`: returns `{ cost, transformOps: TransformOp[], moves: Move[] }`
  — a concrete optimal plan (reconstruct the path with parent pointers). The
  transform op list must realize the chosen orientation at its minimum cost.
- Finish the TODO in `cards.ts`: `drawCard` with `minDistance` rejects targets whose
  Level-1 distance from `from` is below it (default 3).

Required tests — these are facts from RULES §7; if a test fails, the bug is in the
code, not the fact. Tell me if you believe a fact is wrong instead of editing it.
- All 7,560 legal positions are reachable from any one legal position (one component).
- Max Level-1 distance from a few sampled positions is ≤ 12, and the global maximum
  over a deterministic sample of 200 seeded random pairs is ≤ 12.
- For 200 seeded random pairs: Level-3 optimal ≤ Level-2 optimal ≤ Level-1 optimal,
  and Level-3 optimal ≤ 8.
- Every `solve()` plan, when replayed with `applyMove` and the transforms, reaches the
  target and its length equals `cost`.
- Performance: a single `optimalCost` call completes in < 50 ms in the test env.

Add `scripts/analyze.ts` (run with `npx tsx scripts/analyze.ts`) that prints the
distance histogram for 1,000 seeded random pairs at each level. Run it and include
the output in your summary.

Run /verify when done.
