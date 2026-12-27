# Royal Study

A 3x3 chess puzzle for phone and laptop, built with Claude Code. Move five pieces from the
current position to the one on the target card, in as few moves as you bid. The rules are
in `docs/RULES.md`. This is an unofficial fan project.

## Run it

`npm install`, then `npm run dev`. Every push to `main` is checked and published to
GitHub Pages by `.github/workflows/deploy.yml`.

## What's here

```
CLAUDE.md                    project memory Claude Code loads automatically
docs/RULES.md                authoritative rules spec (official rules + [HOUSE] decisions)
docs/ARCHITECTURE.md         modules, data model, solver design
docs/ROADMAP.md              phase plan
docs/LAYOUT.md               phone + laptop layout, touch rules, PWA
prompts/01..06-*.md          one prompt per phase, paste in order
prompts/future-*.md          remote play, computer opponent
.claude/settings.json        pre-approved safe commands (npm, git commit); push/rm -rf denied
.claude/skills/verify/       /verify — typecheck, lint, test, build
.claude/agents/rules-auditor.md  read-only reviewer that checks code against RULES.md
```

## How to use

1. Install Node 20+ and Claude Code.
2. Unzip this folder somewhere, `cd` into it, run `claude`.
3. Paste the contents of `prompts/01-scaffold.md` (or tell Claude:
   "Do prompts/01-scaffold.md"). Review, then `/clear`.
4. Repeat for 02 → 06. After phases 2 and 3, ask:
   "Use the rules-auditor agent to check the engine."
5. Play it yourself between phases. If a rule feels wrong, edit `docs/RULES.md`
   first, then ask Claude to bring the code in line.

## Read before you start

Open `docs/RULES.md` §3–§5 and §8 and confirm the [HOUSE] decisions are what you want.
