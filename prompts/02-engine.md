Read CLAUDE.md and docs/RULES.md (§1–§4, §6) before starting.

Phase 1: build the pure game engine in `src/engine/`, test-first.

1. `types.ts` — Piece, Square, Position, TransformOp, Level, Move.
2. `board.ts` — row/col helpers, `DARK_SQUARES`, `isLegalPosition(p)` enforcing
   RULES §2 (distinct squares, bishop on dark, knight not on 4), position key
   encode/decode.
3. `moves.ts` — `legalMoves(position): Move[]` and `applyMove(position, move)`.
   Sliding pieces stop at blockers; knight jumps; no captures; king = one step,
   no check. `applyMove` throws on an illegal move.
4. `transforms.ts` — apply rotCW, rotCCW, flipH, flipV to a position (map each
   piece's square). Represent the 8 D4 orientations explicitly; export
   `ORIENTATION_MIN_COST[level]` per RULES §4 (Level 1: only identity; Level 2: rotations;
   Level 3: all 8 with costs 0,1,1,1,1,2,2,2).
5. `rng.ts` — mulberry32 seeded PRNG with `next()`, `int(n)`, `pick(arr)`. State must
   be a plain number so it can be stored in game state.
6. `cards.ts` — `allLegalPositions()` (memoized) and
   `drawCard(rng, { from?, minDistance? })` returning `[card, rngState]`.
   Distance filtering can be stubbed until the solver exists; leave a TODO that
   phase 2 completes.

Required tests (at minimum):
- `allLegalPositions().length === 7560`.
- Every D4 transform maps legal positions to legal positions, and rotCW ∘ rotCCW = id,
  flipH ∘ flipH = id, rotCW⁴ = id.
- Knight on 4 is illegal; a knight on 0 with 5 and 7 empty has exactly 2 moves;
  bishop on 4 with all four corners empty has 4 moves; rook on 0 blocked by a piece
  on 1 can't reach 2.
- Sample position (the card in the box photo): B=0, N=1, R=4, Q=5, K=6.
  `legalMoves` must return exactly these 8 moves:
  K 6→3, K 6→7, Q 5→2, Q 5→7, Q 5→8, R 4→3, R 4→7, N 1→8.
  (Bishop is boxed in: its only diagonal runs through the rook on 4.)
- Same seed → same sequence of cards.

Do not build the solver or any UI yet. Run /verify when done.
