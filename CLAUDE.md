# Portfolio

Jackson Lawrence's personal site: one page drawn as a constellation of who he is, what he built
and the skills behind it, plus a Markdown and JSON twin of everything for agents. Read `README.md`
and `GLOSSARY.md` before changing anything.

## Build, lint, test

The gate a change must pass is `bash .waltz/check`: build, then lint, then typecheck, then test.

`pnpm typecheck` needs `next-env.d.ts`, which is gitignored and written by `pnpm build` or
`pnpm dev`, so in a fresh worktree run the build first.

## Conventions

- Content: only real facts go in `src/content/profile.ts`; anything not yet written is `null`.
  Every sentence of a Story comes from Jackson, his resume or the project's own source.
- `scripts/recordings/` makes the Story screenshots and clips. It is outside lint and typecheck
  and needs the other projects running, so leave it alone unless asked.
- Icons are Phosphor, imported from `@phosphor-icons/react/ssr` (lint enforces it).
- Illustrations, never logos, fill bubbles and satellites.

## Agent skills

### Issue tracker

Work is tracked as Tasks in Waltz, read and written only through the Waltz tools. See `docs/agents/issue-tracker.md`.

### Triage labels

The default five labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
