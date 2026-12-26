Read CLAUDE.md, docs/ARCHITECTURE.md (ui/ section) and **docs/LAYOUT.md in full**.
Use the frontend-design skill if available.

Phase 4: build a playable solo game UI on top of the engine reducer
(`useReducer` around `applyAction`). The UI must never compute legality itself —
ask the engine (`legalMoves`) for highlights.

Build mobile-first: get it right at 390 × 844 portrait first, then phone-landscape
(844 × 390), then laptop. Follow LAYOUT.md for layout modes (switch on aspect ratio),
sizing, touch rules and accidental-tap protection.

- **Board:** 3x3, dark squares 0,2,4,6,8, SVG pieces. Tap a piece → legal
  destinations highlight → tap a highlighted square to move. Tapping elsewhere
  deselects (free). Drag via Pointer Events as a bonus; tap-tap must always work.
  Animate moves (~150 ms; none under reduced motion).
- **Target card:** a mini board drawn like a playing card, showing its current
  orientation. Level ≥ 2: rotate CW / CCW buttons on the card; level 3: also
  flip H / V. Each press costs a move. Animate the rotate/flip.
- **Studying phase:** pieces not movable. Bid stepper (big − / + buttons, not a tiny
  number input that opens the phone keyboard) + "Lock in bid". Optional countdown
  stored as a wall-clock deadline; screen wake lock while it runs.
- **HUD:** compact one-line strip on phones: round, score, bid, moves used (red when
  over bid). Level and mode live in a menu, not the strip.
- **Round result:** a bottom sheet on phones / side panel on laptop: success/fail,
  moves vs bid vs optimal, "Perfect read" badge if bid == optimal, "Next card".
- **Settings screen** before a game: level, mode, timer, game length, haptics.
  Shows the random seed with a field to type one (to replay a game).
- **Persistence:** save `(settings, seed, actionLog)` to localStorage after every
  action (try/catch); on load, offer "Resume game" via `replay()`.
- Keyboard for laptops: Esc deselect; R / Shift+R rotate; H / V flip; U undo
  (practice); Enter confirm bid / next card.
- Accessibility: aria-labels with a1–c3 notation (a = left column, 1 = bottom row).

Tests:
- React Testing Library: bid → move → round completes; non-highlighted square does
  nothing; transform buttons hidden at level 1; reload restores the game.
- **Playwright** (`npm run e2e`): add Playwright with Chromium and WebKit (WebKit
  approximates iPhone Safari). For every viewport in LAYOUT.md: start a seeded game,
  bid, play the round to completion using the solver's plan via taps, and assert
  (a) no page scroll (`scrollHeight <= innerHeight`), (b) the whole board and every
  control are inside the viewport, (c) each tap target ≥ 44 × 44 px. Save a
  screenshot per viewport to `e2e/screenshots/`.

Look at every screenshot yourself and fix anything cramped or misaligned before
reporting. Then run `npm run dev -- --host` and tell me the LAN URL so I can open it
on my phone. Run /verify when done.
