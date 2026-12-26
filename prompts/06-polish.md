Read CLAUDE.md, docs/ROADMAP.md and docs/LAYOUT.md.

Phase 5: polish. Do these in order, commit after each, run /verify and `npm run e2e`
after each, and re-check the screenshots for any item that touches the UI.

1. **Show optimal solution** on the round-result screen: replays the solver's plan
   from the round's starting board (transforms first, then moves) with step
   back/forward controls sized for thumbs. Never available before the round ends.
2. **Stats** in localStorage (try/catch; app must work without it): games, rounds,
   success rate, perfect reads, average (moves − optimal), best streak.
3. **Share a puzzle:** encode `(level, from, target)` in the URL hash; opening it
   starts a one-round game with that puzzle. Use the Web Share API on phones
   (`navigator.share`), copy-to-clipboard fallback on laptops.
4. **Difficulty band** setting: easy (3–5 optimal), medium (6–8), hard (9+), using
   the solver when drawing targets (Level-1 distance).
5. **Installable offline PWA** per LAYOUT.md "Installable": use `vite-plugin-pwa`,
   manifest, icons (192, 512, maskable — generate a simple original icon), offline
   caching, `display: standalone`, no orientation lock. Add an "update available —
   reload" prompt when a new service worker is waiting. Verify with a Lighthouse PWA
   / installability check and report the result.
6. **Deploy:** GitHub Actions workflow that builds and publishes `dist/` to GitHub
   Pages (HTTPS, which PWAs require). Set Vite `base` and the manifest `scope` /
   `start_url` to match. Tell me exactly what to click in GitHub, and how to "Add to
   Home Screen" on iPhone and Android.
