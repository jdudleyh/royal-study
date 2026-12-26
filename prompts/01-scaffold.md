Read CLAUDE.md, docs/RULES.md, docs/ARCHITECTURE.md and docs/ROADMAP.md.

Phase 0: scaffold the project in the current directory (it already contains CLAUDE.md,
docs/, prompts/ and .claude/ — keep them).

- Vite + React 18 + TypeScript (strict, `noUncheckedIndexedAccess` on).
- Vitest with jsdom for UI tests, node environment for `src/engine/**`.
- ESLint (flat config) with typescript-eslint and react-hooks. Add a lint rule or
  `no-restricted-imports` so files under `src/engine/` cannot import `react`,
  `react-dom`, or anything from `src/ui/`. Also forbid `Math.random` in the engine
  (`no-restricted-properties`).
- npm scripts: dev, build, preview, test, test:watch, typecheck, lint.
- Create the empty folder layout from ARCHITECTURE.md with a placeholder `App.tsx`
  that renders the title "Royal Study".
- `git init`, a sensible .gitignore, and a first commit.

Done when `npm run typecheck && npm run lint && npm test && npm run build` all pass.
Run /verify and report.
