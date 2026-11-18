# Portfolio

Jackson Lawrence's personal site: one page drawn as a constellation of who he is, what he built
and the skills behind it, plus a Markdown and JSON twin of everything for agents. Next.js 16
(App Router), React 19, Tailwind CSS v4, TypeScript, pnpm. Read `README.md` and `GLOSSARY.md`
before changing anything.

## Build, lint, test

Node 26 (`engines`) and pnpm 12.8.1 (`packageManager`). Unit tests run on Node's own test runner (`node:test`), no extra package.

- `pnpm install`: install packages (the lockfile is `pnpm-lock.yaml`)
- `pnpm dev`: run locally on port 3000
- `pnpm build`: production build (`next build`, which also typechecks)
- `pnpm lint`: ESLint (Next core-web-vitals and TypeScript configs, `eslint.config.mjs`)
- `pnpm typecheck`: `tsc --noEmit`
- `pnpm test`: unit tests in `tests/*.test.ts` (Story parser, Markdown twin). The `@/` alias
  resolves through `tests/resolve.mjs`. `UPDATE_SNAPSHOTS=1 pnpm test` accepts a changed
  `llms.txt` snapshot.
- `pnpm format`: Prettier (no semicolons, single quotes, no trailing commas, Tailwind class sorting)
- `pnpm resume`: prints `resume/resume.html` to `public/resume.pdf` with headless Chrome (set
  `CHROME` if Chrome isn't at the macOS default). Not part of the build.

The gate a change must pass is `bash .waltz/check`: build, then lint, then typecheck, then test.

## Where things live

- `src/content/profile.ts`: all content, the single source of truth for the page and the agent
  views. Only real facts go in; anything not yet written is `null`.
- `src/content/stories/<slug>.md`: each bubble's Story (frontmatter gallery, `## ` beats).
  Every sentence comes from Jackson, his resume or the project's own source.
- `src/components/skills/`: the constellation (`constellation.tsx`), every position on it
  (`layouts.ts`) and the intro animation (`intro.ts`).
- `src/components/illustrations/`: the drawings (`drawings.ts`) and their one style (`render.tsx`).
- `src/components/story/story-panel.tsx`: the Story panel that opens over the constellation.
- `src/app/`: routes, including the agent views (`llms.txt`, `llms-full.txt`, `profile.json`,
  `md/…` behind the `.md` rewrites in `next.config.ts`). `/dev/*` is the illustration lab.
- `src/styles/` and `src/app/globals.css`: the brand tokens and the site's theme.
- `public/stories/<slug>/`: Story screenshots and clips. `scripts/recordings/` makes them; it is
  outside lint and typecheck and needs the other projects running, so leave it alone unless asked.

## Conventions

- Icons are Phosphor, imported from `@phosphor-icons/react/ssr` (lint enforces it).
- Illustrations, never logos, fill bubbles and satellites.
- Project pages are switched off with `PROJECT_PAGES_ENABLED` in `src/content/profile.ts`.

## Agent skills

### Issue tracker

Work is tracked as Tasks in Waltz, read and written only through the Waltz tools. See `docs/agents/issue-tracker.md`.

### Triage labels

The default five labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
