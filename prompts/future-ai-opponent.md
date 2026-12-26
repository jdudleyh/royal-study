Read CLAUDE.md, docs/RULES.md §5, and the existing solver and two-player engine code.

Future phase: play against the computer (requires two-player rules from
future-remote-play step 1 and hot-seat mode).

- The AI is just another source of actions dispatched into the same reducer.
- Difficulty levels:
  - Novice: bids optimal + 2–4, slow; sometimes fails to challenge.
  - Club: bids optimal + 0–2; challenges when its estimate beats your call.
  - Master: always bids optimal, quickly; challenges whenever your call > optimal.
  Model "thinking time" as a function of the optimal distance and difficulty so the
  AI doesn't bid instantly on hard cards.
- AI execution animates its solver plan at a watchable pace.
- Make the AI's behavior seeded so games are reproducible in tests.
- Tests: Master never loses a round it executes; Novice's bids are always ≥ optimal.
