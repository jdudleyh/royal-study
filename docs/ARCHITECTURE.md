# Architecture

```
src/
  engine/              pure TS, no DOM/React/timers/Math.random
    types.ts           Piece, Square, Position, Transform, Level, Action, GameState
    board.ts           square helpers, dark squares, isLegalPosition
    moves.ts           legalMoves(position) -> Move[]; applyMove
    transforms.ts      D4 ops on positions; transform costs per level
    rng.ts             seeded PRNG (mulberry32), shuffle, pick
    cards.ts           allLegalPositions(), drawCard(rng, from, opts)
    solver.ts          BFS distance table, optimalCost(from, target, level), solve()
    game.ts            createGame(settings, seed); applyAction(state, action)
    serialize.ts       encode/decode position + action log (for URLs/network later)
  ui/
    App.tsx
    GameLayout.tsx     stacked vs side-by-side layout (docs/LAYOUT.md), CSS grid
    persistence.ts     save/restore (settings, seed, actionLog) after every action
    platform.ts        wake lock, vibrate, reduced-motion — all feature-detected
    Board.tsx          3x3 board, click-to-select + click-to-move, drag optional
    TargetCard.tsx     mini board showing target, with rotate/flip buttons
    BidPanel.tsx       enter bid, optional study timer
    HUD.tsx            moves used / bid / score / level
    RoundResult.tsx    result, optimal count, "show solution" replay
    Settings.tsx       level 1/2/3, practice vs challenge, timer on/off, game length
  main.tsx
tests/                 mirrors src/engine
```

## Key data types (sketch — refine in code)

```ts
type Piece = 'K' | 'Q' | 'R' | 'B' | 'N';
type Square = 0|1|2|3|4|5|6|7|8;
type Position = Readonly<Record<Piece, Square>>;

type TransformOp = 'rotCW' | 'rotCCW' | 'flipH' | 'flipV';
type Level = 1 | 2 | 3;

type Action =
  | { type: 'drawTarget' }
  | { type: 'bid'; value: number }
  | { type: 'move'; piece: Piece; to: Square }
  | { type: 'transform'; op: TransformOp }
  | { type: 'undo' }            // practice mode only
  | { type: 'giveUp' }
  | { type: 'nextRound' };

type Phase = 'studying' | 'executing' | 'roundOver' | 'gameOver';
```

`GameState` holds: settings, seed + RNG state, board position, target card,
current card orientation (an element of D4), phase, bid, moves used this round,
per-round history, score, and the full action log.

## Solver

- State space is tiny: 7,560 legal positions. BFS from the *target* over all
  positions once per round costs well under 10 ms in a browser.
- `optimalCost(from, target, level)` = min over orientations g allowed at `level`
  of `cost(g) + bfsDistance(from, g(target))`.
- `solve()` returns the actual move list plus which transform ops to apply, for the
  replay feature and (later) the computer opponent.
- Optionally precompute a full 7,560 × 7,560 distance table lazily in a Web Worker
  if a feature needs it (e.g. difficulty-banded card drawing). Not needed for v1.

## Why this shape pays off later

- **Remote play:** both clients run the same engine; only actions travel over the
  wire (WebSocket or WebRTC). Server just relays and orders actions and holds the
  timer as authority. The seeded RNG means both sides draw identical cards.
- **Computer opponent:** the solver already gives the optimal bid. Difficulty =
  how far the AI's bid deviates from optimal and how long it "thinks."
