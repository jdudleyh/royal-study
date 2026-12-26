# Royal Study (web) — project guide for Claude Code

A browser implementation of *The Royal Study*, a 3x3 chess-puzzle game: move five
pieces (K, Q, R, B, N) from the current position to a target card's position in as
few moves as possible. Solo first; remote two-player and computer opponent later.

## Read first
- `docs/RULES.md` — **authoritative rules.** Never invent a rule. If something is
  ambiguous, stop and ask, or follow a rule marked [HOUSE] there.
- `docs/ARCHITECTURE.md` — module boundaries and data model.
- `docs/ROADMAP.md` — phases. Only build the phase you were asked for.
- `docs/LAYOUT.md` — **phones are the primary target.** Viewports, layout modes,
  touch rules. Any UI work must satisfy it at every listed viewport.

## Stack
- TypeScript (strict), Vite, React 18, Vitest. Node 20+.
- No backend in v1. Static site; must build to `dist/` and run from any static host.
- No CSS framework; plain CSS modules or one stylesheet. No state-management library
  (React state + a reducer is enough for this size).

## Non-negotiable architecture rules
1. `src/engine/` is **pure TypeScript with zero imports from React, the DOM, timers,
   or `Math.random`.** Everything is a pure function over plain serializable data.
   This is what lets us add networking and an AI opponent later without rewrites.
2. Randomness only via a seeded RNG passed in (`src/engine/rng.ts`).
3. Game progress is driven by **actions** applied by a reducer
   (`applyAction(state, action) -> state`). The UI dispatches actions; it never
   mutates state or re-implements move legality. A game must be replayable from
   `(seed, settings, action log)`.
4. The solver lives in `src/engine/solver.ts` and is used by the game for scoring
   (optimal count). The UI must not reveal solver output before the round ends.

## Conventions
- Square indices 0..8, row-major, row 0 = top. Dark squares: 0,2,4,6,8.
- Position type: `Record<Piece, Square>` where `Piece = 'K'|'Q'|'R'|'B'|'N'`.
  Encode as a compact string key (e.g. `"0145 7"`-style or 5 digits in KQRBN order)
  for maps/sets.
- Small files, named exports, no default exports. No classes in the engine.
- Every engine function gets unit tests. Tests encode the facts in RULES.md §7.

## Commands
- `npm run dev` — dev server
- `npm test` — Vitest once; `npm run test:watch`
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` — ESLint
- `npm run build` — production build
- `npm run e2e` — Playwright: plays a round and screenshots every viewport in
  LAYOUT.md into `e2e/screenshots/` (from phase 4 on). Look at the screenshots
  after UI changes; don't just trust that the test passed.
- Use the `/verify` skill before saying a task is done.

## Working style
- Before writing code for a phase, restate the plan in a short list and wait for "go"
  only if something in the request conflicts with RULES.md; otherwise proceed.
- Prefer finishing one vertical slice that works over scaffolding everything.
- Don't add dependencies without saying why in one line.
- When done: run `/verify`, then summarize what changed and anything left open.
- UI is mobile-first: Pointer Events only (no separate mouse/touch handlers), `dvh`
  not `vh`, 44 px minimum tap targets, no page scroll during play.
- Don't use the Philos name, logo, or card artwork in the UI. Use simple SVG
  pieces (Unicode glyphs render inconsistently on phones). App title: "Royal Study" (working title).
