# Roadmap

Each phase has a prompt in `prompts/`. Run them in order, one Claude Code session
(or `/clear`) per phase. Don't start a phase until the previous one passes `/verify`
and you've played it yourself.

| Phase | Prompt | Outcome |
|---|---|---|
| 0 | `01-scaffold.md` | Vite + React + TS + Vitest + ESLint project, scripts working |
| 1 | `02-engine.md` | Pure engine: positions, moves, transforms, cards, RNG, tests |
| 2 | `03-solver.md` | BFS solver + optimal cost with transforms; analysis facts as tests |
| 3 | `04-game-reducer.md` | Round flow, bid, scoring, chaining, practice vs challenge |
| 4 | `05-ui-solo.md` | Playable solo game, phone and laptop layouts, game survives reload, Playwright viewport screenshots |
| 5 | `06-polish.md` | Solution replay, stats, share link, difficulty bands, installable offline PWA, deploy |
| — | `future-remote-play.md` | Two players over the internet |
| — | `future-ai-opponent.md` | Play vs computer; "show best solution" already exists from phase 5 |

Note: the solver is in phase 2, not "later." It is ~60 lines, it's the test oracle
for the engine, and solo play has no meaningful score without an optimal count.
