# Layout & Device Spec

Phones are the primary target, laptops a close second. Design mobile-first; the
laptop layout is the phone-landscape layout with more room.

## Target viewports (test every UI change against all of these)

| Name | CSS px (w × h) | Notes |
|---|---|---|
| phone-small | 360 × 640 | older/compact Android |
| phone | 390 × 844 | typical iPhone, portrait |
| phone-large | 430 × 932 | Pro Max class |
| phone-landscape | 844 × 390 | the hardest case: very little height |
| tablet | 820 × 1180 | portrait iPad |
| laptop-small | 1280 × 720 | |
| laptop | 1440 × 900 | |

## Layout modes — switch on aspect ratio, not width

- **Stacked** (`max-aspect-ratio: 1/1`, i.e. taller than wide): top to bottom —
  HUD strip, target card, board, action bar. The action bar sits at the bottom, in
  thumb reach.
- **Side-by-side** (wider than tall): board on the left, a right column with
  HUD, target card and action bar. Used on phone-landscape, tablet-landscape, laptop.

Width-only breakpoints get phone-landscape wrong (844 px wide but only 390 tall), which
is why the switch is on aspect ratio.

## Sizing rules

- The board is the hero. It is always a square sized by the **smaller** available
  dimension, so it never scrolls or overflows:
  - stacked: `--board: min(100vw - 32px, 100dvh - <HUD + card + action bar>)`
  - side-by-side: `--board: min(100dvh - 32px, 60vw)`
- The target card is a mini board: about 40% of the board in stacked mode
  (minimum 120 px), about 55% in side-by-side mode. Its squares are not tappable.
- Use `dvh` (dynamic viewport height), not `vh`, so mobile browser toolbars
  appearing and disappearing don't crop the board.
- Respect notches and home indicators: `env(safe-area-inset-*)` padding and
  `viewport-fit=cover`.
- The whole game screen fits in one viewport at every target size: **no page scroll
  during play.** Settings, stats and help screens may scroll.
- Piece glyphs scale with the square (`font-size` ≈ 70% of the square, or SVG pieces).
  Prefer SVG pieces: Unicode chess glyphs render inconsistently across phones and
  some Android fonts show them as emoji.

## Touch & input

- **Tap-tap is the primary input everywhere:** tap a piece, tap a destination.
  Drag is a bonus, implemented with Pointer Events (one code path for mouse, touch
  and pen) and `setPointerCapture`. Never separate mouse and touch handlers.
- `touch-action: none` on the board (stops scroll/zoom from stealing a drag);
  `touch-action: manipulation` on buttons (removes the double-tap-zoom delay).
- `overscroll-behavior: none` on the game screen, so a downward drag doesn't trigger
  pull-to-refresh mid-game.
- Every tappable control is at least 44 × 44 px with at least 8 px between neighbors.
- **Accidental-tap protection, because taps cost moves:**
  - Selecting or deselecting a piece is free; only tapping a highlighted destination
    commits a move.
  - Card transform buttons (rotate/flip) are grouped on the card, separated from the
    action bar, and never placed where a thumb rests on the board edge.
  - No gesture triggers a transform (no swipe-to-rotate): a stray swipe would cost a move.
  - In Challenge mode, "Give up" needs a confirm.
- Hover effects only inside `@media (hover: hover)`; phones have no hover, and
  sticky hover states look like bugs.
- Keyboard shortcuts exist for laptops; nothing may depend on them.

## Mobile platform behavior

- **The app gets backgrounded and killed.** The current game must survive a tab
  reload, an app switch, or the OS killing the tab: persist `(settings, seed,
  actionLog)` after every action and restore on load. (This is in phase 4, not polish.)
- Rotating the device mid-round must not lose selection, timer or state.
- The study timer keeps running relative to wall-clock time (store a deadline, not
  "seconds remaining"), so backgrounding doesn't pause or corrupt it.
- Request a Screen Wake Lock while a study timer is running; release it otherwise.
  Must degrade silently where unsupported.
- Haptics via `navigator.vibrate` on a successful move or round end, Android only
  (iOS Safari doesn't support it) and behind a setting. Never required for feedback.
- Respect `prefers-reduced-motion` (skip move and card animations) and
  `prefers-color-scheme` (dark board theme), unless the player picks light or dark.

## Installable (PWA)

Ship as a Progressive Web App: web manifest, icons (192, 512, maskable), a service
worker that caches the built app so it plays offline, `display: standalone`, portrait
and landscape both allowed (don't lock orientation). Add to Home Screen on iOS and
Android gives an app-like icon, full-screen play, no app store, no developer fees.
Native wrappers (e.g. Capacitor) only if a store listing ever matters.
