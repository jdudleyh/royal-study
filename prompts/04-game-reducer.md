Read CLAUDE.md, docs/RULES.md §3 (undo), §4, §5 "Chaining" and "Solo", §6.

Phase 3: implement `src/engine/game.ts` — the solo game as a pure reducer.

- `createGame(settings, seed): GameState`. Settings: `level` (1|2|3),
  `mode` ('practice'|'challenge'), `studyTimerSeconds` (null = off),
  `gameLength` ({ kind: 'points', target: 6 } | { kind: 'cards', count: 10 }),
  `minTargetDistance` (default 3).
- Initial state: first card drawn and placed as the board (no cost), then a target
  drawn; phase = 'studying'.
- `applyAction(state, action): GameState` — pure; invalid actions return an error
  result rather than throwing (e.g. `{ ok: false, reason }` wrapper, or an
  `error` field on state — pick one and document it).
- Phases: studying → (bid) → executing → (board matches oriented target) → roundOver
  → (nextRound) → studying … → gameOver.
- Moves and transforms both increment `movesUsed`. Transforms not allowed at the
  current level are rejected.
- Round ends automatically the instant the board equals the target in its current
  orientation.
- Undo: allowed only in practice mode; records `usedUndo` on the round.
- Give up: ends the round as failed.
- On roundOver, compute and store `optimal` via the solver for the round's
  *starting* board, and the result: point if `movesUsed ≤ bid`.
- Next round: board stays as is (chaining); draw the next target with
  `minTargetDistance`.
- The study timer is NOT run by the engine. The engine accepts a `timeout` action
  (dispatched by the UI) that, in studying phase, ends the round as failed.
- Keep the full action log on state. Add `replay(settings, seed, actions)` and a
  test proving `replay` reproduces an identical state.

Tests: a scripted full game using solver-provided plans scores a point every round;
over-bid and under-bid cases; illegal move rejected; transform rejected at level 1;
undo rejected in challenge mode; chaining keeps the board; same seed same game.

No UI yet. Run /verify when done.
