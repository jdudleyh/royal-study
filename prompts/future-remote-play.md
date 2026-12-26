Read CLAUDE.md, docs/RULES.md §5 "Two-player", and docs/ARCHITECTURE.md
"Why this shape pays off later".

Future phase: two players over the internet. Before writing code, propose a design
and wait for my approval. Cover:

- Transport: a small Node WebSocket server (e.g. on Fly.io / Render / a home box)
  vs. a hosted realtime service vs. peer-to-peer WebRTC. Recommend one with cost and
  ops burden for a hobby project with two users.
- Rooms: create a room → share a short code/link → friend joins.
- Authority: the server orders actions and owns the bid timer (clients' clocks
  can't be trusted for "who bid first"). Both clients run the same engine reducer
  and apply the same ordered action stream; seed chosen by the server.
- New engine actions for two-player: `call(bid)` (first caller starts opponent's
  timer), `challenge(bid)` (must be strictly lower), `timerExpired`,
  execution by the designated player only, scoring per RULES §5. Extend the
  reducer and tests first, entirely offline (hot-seat mode on one screen is a good
  first deliverable and a free test harness).
- Reconnect: client rejoins and replays the action log. On phones this is the
  normal case, not an edge case: switching apps or locking the screen drops the
  socket. Decide what happens to a player's bid timer while they're disconnected.
- Spectating the opponent's execution live.

Deliver in this order: (1) two-player rules in the engine + tests, (2) hot-seat UI,
(3) networking.
