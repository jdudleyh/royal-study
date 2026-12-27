# The Royal Study — Rules Specification

This is the authoritative rules spec for the app. Code must match it. If code and
this file disagree, this file wins; if this file is wrong, change it first, then the code.

Source: official Philos rulebook (English summary, published by a retailer as
`royal_study.pdf`), cross-checked by brute-force analysis of the 3x3 state space.
Items marked **[HOUSE]** are our own decisions where the rulebook is silent.

---

## 1. Components

- 3x3 board. Squares indexed 0..8, row-major, row 0 = top, column 0 = left.

  ```
   0 | 1 | 2
   3 | 4 | 5
   6 | 7 | 8
  ```

- **Dark squares:** 0, 2, 4, 6, 8 (corners + center). Light squares: 1, 3, 5, 7.
  (Matches the physical board: top-left is dark.)
- Five pieces, one color, no duplicates: King (K), Queen (Q), Rook (R), Bishop (B), Knight (N).
- 60 objective cards in the physical game. We do not have the card list; we generate
  cards (see §6).

## 2. Placement constraints (every legal position)

1. Each piece on a distinct square; four squares are empty.
2. **The bishop is always on a dark square.** (A bishop can never change color anyway.)
3. **The knight is never on the center square (4).**
   Why the rulebook needs this: on a 3x3 board a knight on the center has zero legal
   moves, and no knight can ever *reach* the center. A knight-on-center position is a
   dead end that also traps a cornered bishop.

Count of legal positions: 5 (bishop) × 8·7·6·5 (others) − 840 (knight on center) = **7,560**.
Verified: these 7,560 positions form **one connected component** — every legal card
is reachable from every other legal card. Unit tests must assert this.

## 3. Moves

- A **move** = one piece moving once, by standard chess movement.
- **No captures.** A piece may only land on an empty square.
- Sliding pieces (Q, R, B) cannot pass through occupied squares.
- The knight jumps (L-shape) and ignores blockers. On 3x3 the knight only ever
  moves between edge-squares and corners; it never touches square 4.
- The king moves one square in any direction. **No check, no checkmate** — the king
  is just a piece. No castling, no promotion, no pawns.
- Moving a piece back to a square it just left is a legal chess move; it is simply
  wasteful. The rulebook does not forbid it. **[HOUSE]** Allowed.
- **[HOUSE] Undo:** In *Practice* mode, undo is allowed. It reverts the last piece
  move or card transform and lowers the move counter by 1. Any use of undo flags the
  round "used undo", and a flagged round cannot score a point. In *Challenge* mode a
  move or transform, once made, is final (touch-move spirit).

## 4. Card transforms (difficulty levels)

During execution the player may transform the **target card** instead of moving
pieces. Each transform costs moves, exactly like a piece move.

| Level | Allowed transforms | Cost |
|---|---|---|
| 1 | none | — |
| 2 | rotate 90° CW, rotate 90° CCW | 1 each (180° therefore costs 2) |
| 3 | Level 2 + flip horizontal (mirror left↔right), flip vertical (mirror top↔bottom) | 1 each |

- Transforms compose. The 8 reachable orientations (dihedral group D4) and their
  **minimum** cost at Level 3:
  identity 0 · rot90 1 · rot270 1 · hflip 1 · vflip 1 · rot180 2 · transpose 2 · anti-transpose 2.
  At Level 2 only identity/rot90/rot270/rot180 are reachable (costs 0/1/1/2).
- The player's actual cost is the number of transform operations they performed,
  not the minimum — wasted flips count.
- All D4 transforms preserve the placement constraints (corners+center map to
  corners+center; center maps to center), so a transformed card is always legal.
- Transforms may be interleaved with piece moves; order doesn't matter to the result.

## 5. Scoring & flow

### Chaining
After a round, **pieces stay where they are.** The next card's position is the new
target. Only the very first card of a game is used to *set up* the board.

### Solo (v1)
1. Game start: draw a card, set the board to it (no cost).
2. Draw a target card. The player studies it and **declares a bid** (number of moves,
   transforms included). **[HOUSE]** Optional study timer (default: off; when on,
   default 60 s; bid must be entered before it expires).
3. Execute. The round ends when the board matches the (possibly transformed) target.
   **[HOUSE]** Player may "give up" — round lost.
   **[HOUSE]** Exceeding the bid does not end the round: the player may keep going
   until the target is matched (or give up), but the round scores no point.
4. Result:
   - **Point** if moves used ≤ bid (and undo was not used, §3).
   - **[HOUSE]** The bid must also be at most **1 above the optimal count**; a higher
     bid scores no point even if it is kept. Otherwise a huge bid would always score,
     since solo has no opponent to undercut it. Like the optimal count, this is only
     revealed after the round. (Solo only; two-player has the challenge instead.)
   - After the round, reveal the **optimal** (solver) count for the current level and
     rate the bid: `bid == optimal` → "Perfect read". A bid below optimal is
     impossible, but **[HOUSE]** the app never reveals that before execution — the
     round simply fails, as it would at the table.
   - Offer "Show optimal solution" (animated replay) after the round, never before.
5. Game ends at 6 points (official target) or after N target cards, **whichever comes
   first** (**[HOUSE]** default N = 10; the setup card does not count). At the end,
   show score + total moves vs total optimal.

### Two-player (future, v2 — specified now so v1 doesn't paint us into a corner)
1. Both study the same target. The **first** player to call a number starts the
   timer for the opponent.
2. Before the timer runs out, the opponent may challenge by calling a **strictly lower** number.
   (**[HOUSE]** The original caller may not re-bid. Multiple counter-bids: no — one
   challenge per round, as written.)
3. No challenge → caller executes; success within their number = caller's point,
   otherwise opponent's point.
4. Challenge → challenger executes; success in fewer moves than the original call
   (i.e. within their own bid) = challenger's point, otherwise the original caller's point.
5. Optional execution time limit agreed beforehand.
6. First to 6 points wins.

**[HOUSE]** details for matches:
- The time to answer a call is 60 s by default (30 s or 2 min as options). The other
  player may also pass at once. There is no time limit before the first call, and none
  for executing.
- The round ends as soon as the bid can't be kept, or the executing player gives up.
- Moves are final: there is no undo, as in Challenge mode.
- The next card starts from where the pieces stand, whoever moved them.
- Solo's limit on high bids (above) doesn't apply; the challenge takes its place.

**[HOUSE]** The computer always solves its cards in the fewest moves, but bids:
- *Novice:* 2–4 above optimal, slowly, and sometimes misses a narrow chance to challenge.
- *Club:* 0–2 above optimal; challenges whenever its own number is lower than the call.
- *Master:* the optimal count, quickly; challenges every call above it.

### Two players on one device: hidden bids
**[HOUSE]** This whole section is ours. The published race (above) doesn't work well on one
shared screen, so here both players bid on the same card, one after the other, without seeing
each other's bid. Matches against the computer keep the race.

**Bidding**
1. A random player goes first on the first card. After that, whoever has the device goes first.
2. The first player taps "[name] is ready", which shows the board and the card and starts their study
   time. They bid a number of moves, or pass. Running out of time counts as a pass. The time
   they took to bid is recorded. Study time follows the chosen card difficulty: 30 s for easy,
   40 s for medium, 50 s for hard. For "any" it is always 40 s, so the clock doesn't give away
   how hard the card is. 1 or 2 min can be chosen instead.
3. They hand over the device, and the other player does the same with the same study time.
   They are not told whether the first player bid or passed, the number, or the time taken.
4. The lower bid plays. If the bids are equal, the faster bid plays; if the times are equal
   too, the player who went first plays.
5. If only one player bids, that bid plays. If neither does, nobody scores, the pieces stay
   where they are and a new card is drawn.

**Playing the bid**
- Both bids and times are shown once both players have finished bidding.
- The player whose bid plays executes it: within their bid = their point, otherwise the other
  player's point. There is no challenge afterward.
- The round ends as soon as the bid can't be kept, or the executing player gives up.
- There is no time limit for executing, and no undo. Solo's limit on high bids doesn't apply.
- The next card starts from where the pieces stand (chaining, as above).
- First to 6 points wins.

**Handing over the device**
- A handover takes two taps: the player holding the device confirms they are ready to hand it
  to the other player by name, then the other player confirms they have it.
- The board and the card are hidden during a handover. A new card is never shown until the
  player about to study it taps "[name] is ready".
- Whoever has the device when a round ends sees the result first and goes first on the next
  card. For the other player, the handover leads straight to that result, before the new card,
  and they can step through the moves played. Their study time starts only when they tap
  "[name] is ready" there.
- Once a card has been shown, study time keeps running even if the app is closed or reloaded.

### Bonus challenge (any level, later)
Draw two target cards; the bid covers solving both in sequence. The executing player
chooses which card to solve first. A transform applies to only one of the two cards.

## 6. Card generation

- A card is a legal position (§2). Generate by uniform random choice from the 7,560
  legal positions.
- **[HOUSE]** Reject a target whose optimal cost from the current board is < 3
  (too trivial), counting the transforms allowed at the level being played.
- **[HOUSE]** The player may choose a difficulty band: easy (3–5), medium (6–8), hard
  (9 or more) or any (default). Bands go by the fewest **piece moves**, without
  transforms, at every level: with transforms, some boards have no target 9 away. So at
  Levels 2–3 a hard card can have a lower optimal count. The minimum of 3 above still
  applies.
- **[HOUSE]** A finished card can be shared as a link holding the level, the starting
  position and the target. It opens as a one-card game with no study timer, scored as in
  §5, and doesn't count toward the stats.
- **[HOUSE]** A finished game can be shared too, as a link holding its level, mode, study
  timer and every card played, each with the position it started from. In a shared game each
  card starts from that position, even if the card before it was given up or solved another
  way (instead of the chaining in §5), so everyone plays exactly the same cards. Otherwise it
  is scored and ends as in §5. It doesn't count toward the stats.
- Seeded RNG so a game is reproducible and shareable (needed for remote play later).

## 7. Known facts from analysis (use as test expectations)

- 7,560 legal positions, one connected component.
- Max shortest-path distance between two legal positions (Level 1): **13**. Very rare:
  104 of 57,153,600 ordered pairs, e.g. K0 Q1 R3 B6 N5 → K6 Q8 R2 B0 N3. (Found by
  exhaustive search, confirmed by a second independent one.)
- Random pairs, Level 1: mean optimal ≈ 7.2 moves.
- Max optimal cost at Level 2: **10**; at Level 3: **9** (exhaustive).
- Random pairs, Level 3 (transforms allowed): mean ≈ 5.4, rarely above 8;
  transforms shorten the optimal solution in roughly two-thirds of random pairs.

## 8. Open questions (rulebook silent — confirm with a real rulebook if possible)

- Whether rotation and flips may combine freely at Level 3 (we assume yes).
- Whether solo play has any official scoring (rulebook gives none; ours is §5).
