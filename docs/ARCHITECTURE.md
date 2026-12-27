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
    solutionFrames.ts  the optimal solution step by step, for the replay
    game.ts            createGame(settings, seed); applyAction(state, action)
    duel.ts            two-player rules: createDuel, applyDuelAction, replayDuel
    hiddenBids.ts      two players on one device: createHidden, applyHiddenAction, replayHidden
    computer.ts        the computer player: a seeded source of duel actions
    serialize.ts       encode/decode a puzzle (level, start, target) for share links
  ui/
    App.tsx            settings screen or game; resume
    Game.tsx           useReducer around applyAction; selection, keyboard, haptics
    Duel.tsx           a match against the computer (DuelHUD, DuelActions, DuelOver);
                       useComputerPlayer.ts gives the computer its pace
    TwoPlayer.tsx      a match between two people on one device (TwoPlayerHUD, TwoPlayerOver);
                       PassScreen.tsx hides the board while it changes hands
    usePieceSelection.ts, useSolutionReplay.ts, ResultSheet.tsx   shared by all three
    useSettled.ts      ignores bids for a moment after the buttons change
    GameLayout.tsx     the game screen's grid; stacked vs side by side is in styles.css
    Board.tsx          3x3 board, tap-tap, drag as a bonus
    Pieces.tsx         SVG pieces, shared by the board and the card
    TargetCard.tsx     mini board showing target, with rotate/flip buttons
    HUD.tsx            card / score / bid / moves used (or time left)
    BidPanel.tsx       bid stepper (Stepper.tsx) + lock in
    PlayActions.tsx    undo, give up with confirmation
    RoundResult.tsx    result, optimal count, "Show solution"
    ReplayControls.tsx step back/forward through the solution
    GameOver.tsx       final score, moves vs optimal on solved cards
    Menu.tsx           level, mode, seed, how to play, leave
    Guide.tsx          how to play, in four steps; opens from the start screen and the menu.
                       GuideOffer.tsx offers it once to newcomers who open a shared puzzle
    HomeScreenHelp.tsx how to add the game to a home screen; opens from the start screen.
    Settings.tsx       level 1/2/3, practice vs challenge, timer, game length, seed
                       SavedGameRow.tsx resumes or deletes an unfinished game
    links.ts           share links (ShareButton.tsx): "#puzzle=" + one card, "#game=" + every
                       card of a finished game, which opens on Invitation.tsx
    Choices.tsx        one-of-several buttons
    theme.ts           light, dark or auto (ThemeChoice.tsx: start screen and menu; a script
                       in index.html applies it before the first paint)
    UpdatePrompt.tsx   registers the offline service worker and offers new versions
    persistence.ts     save/restore (settings, seed, actionLog, timer deadline) and prefs
    stats.ts           tallies per level in localStorage (useStatsRecorder.ts counts each
                       round and game once; StatsTable.tsx shows them on the start screen)
    computerRecord.ts  matches won and lost against each computer opponent
                       (ComputerRecordTable.tsx). Two-player matches aren't counted
    bugReports.ts      logs rounds solved in fewer moves than "optimal" (a solver bug) to
                       localStorage, and to bug-reports.jsonl via the dev server
    platform.ts        wake lock, vibrate, reduced motion, all feature-detected
    useStudyTimer.ts   countdown from a wall-clock deadline (studyDeadline.ts)
    notation.ts        a1-c3 square names for labels
    styles.css         the only stylesheet
  main.tsx
tests/                 engine and UI tests (Vitest)
e2e/                   plays a round at every LAYOUT.md viewport (Playwright)
```

## Key data types (sketch — refine in code)

```ts
type Piece = 'K' | 'Q' | 'R' | 'B' | 'N';
type Square = 0|1|2|3|4|5|6|7|8;
type Position = Readonly<Record<Piece, Square>>;

type TransformOp = 'rotCW' | 'rotCCW' | 'flipH' | 'flipV';
type Level = 1 | 2 | 3;

type Action =
  | { type: 'bid'; value: number }
  | { type: 'move'; piece: Piece; to: Square }
  | { type: 'transform'; op: TransformOp }
  | { type: 'undo' }            // practice mode only
  | { type: 'giveUp' }
  | { type: 'timeout' }         // sent by the UI when the study timer expires
  | { type: 'nextRound' };      // draws the next target, or ends the game

type Phase = 'studying' | 'executing' | 'roundOver' | 'gameOver';
```

`GameState` holds: settings, seed + RNG state, phase, board position, score, the
current round (target as drawn, card as currently oriented, bid, steps taken, result),
finished rounds, and the full action log. The move counter is `round.steps.length`.

`applyAction` and `replay` return `{ ok: true, state }` or `{ ok: false, reason }`; an
invalid action never throws and is not logged. `round.result`, which contains the
optimal count, stays `null` until the round is over.

## Solver

- State space is tiny: 7,560 legal positions. BFS from the *target* over all
  positions once per round costs well under 10 ms in a browser.
- `optimalCost(from, target, level)` = min over orientations g allowed at `level`
  of `cost(g) + bfsDistance(from, g(target))`.
- `solve()` returns the actual move list plus which transform ops to apply, for the
  replay feature and (later) the computer opponent.
- Optionally precompute a full 7,560 × 7,560 distance table lazily in a Web Worker
  if a feature needs it. Not needed so far: difficulty bands only need one BFS per card.

## Why this shape pays off later

- **Remote play:** both clients run the same engine; only actions travel over the
  wire (WebSocket or WebRTC). Server just relays and orders actions and holds the
  timer as authority. The seeded RNG means both sides draw identical cards.
- **Computer opponent:** the solver already gives the optimal bid. Difficulty =
  how far the AI's bid deviates from optimal and how long it "thinks."
