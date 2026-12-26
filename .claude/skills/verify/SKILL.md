---
name: verify
description: Run the full project check (typecheck, lint, tests, build) and report failures. Use before declaring any task done.
---

Run, in order, stopping at the first failure:

1. `npm run typecheck`
2. `npm run lint`
3. `npm test`
4. `npm run build`

If something fails: fix it, then re-run the whole sequence from step 1.
Never "fix" a failing test by weakening it or changing an expected value taken from
docs/RULES.md §7 — report the conflict instead.

Finish with a one-line status per step (pass/fail) and the test count.
