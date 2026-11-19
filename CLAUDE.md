# Portfolio

Jackson Lawrence's personal site: one page drawn as a constellation of who he is, what he built
and the skills behind it, plus a Markdown and JSON twin of everything for agents. Next.js 16
(App Router), React 19, Tailwind CSS v4, TypeScript, pnpm. Read `README.md` and `GLOSSARY.md`
before changing anything.

## Build, lint, test

Node 26 (`engines`) and pnpm 12.8.1 (`packageManager`).

- `pnpm install`: install packages (the lockfile is `pnpm-lock.yaml`)
- `pnpm dev`: run locally on port 3000
- `pnpm build`: production build (`next build`, which also typechecks)
- `pnpm lint`: ESLint (Next core-web-vitals and TypeScript configs, `eslint.config.mjs`)
- `pnpm typecheck`: `tsc --noEmit`. It needs `next-env.d.ts`, which is gitignored and written by
  `pnpm build` or `pnpm dev`, so in a fresh worktree run the build first.
- `pnpm test`: unit tests in `tests/*.test.ts` with Node's own runner (`node --test`, type
  stripping, and `tests/register.mjs` for the `@/` alias and extensionless imports). No test
  framework is installed; they cover the Story parser and the agent views.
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
  (`layouts.ts`, hand-placed data), its layout math, types and id helpers (`layout.ts`, pure
  functions), the discs' colours (`disc.ts`), the intro animation (`intro.ts`) and the board's
  nodes, discs and popover content (`nodes.tsx`).
  `constellation.tsx` is being split along its seams with no behaviour change. A move counts
  twice against the ~300-changed-line goal (lines deleted plus lines added), so cut each split
  to about 150 moved lines.
- `src/components/illustrations/`: the drawings (`drawings.ts`) and their one style (`render.tsx`).
- `src/components/story/story-panel.tsx`: the Story panel that opens over the constellation.
- `src/components/story/use-story-flight.ts`: the Story panel's open and close flight (growing out of its bubble and back).
- `src/app/`: routes, including the agent views (`llms.txt`, `llms-full.txt`, `profile.json`,
  `md/…` behind the `.md` rewrites in `next.config.ts`). `/dev/*` is the illustration lab.
- `src/styles/` and `src/app/globals.css`: the brand tokens and the site's theme.
- `public/stories/<slug>/`: Story screenshots and clips. `scripts/recordings/` makes them; it is
  outside lint and typecheck and needs the other projects running, so leave it alone unless asked.
- Adding a bubble: its entry in `profile.ts` (the column's order comes from its dates, newest
  first; `order` breaks a tie), a spot in `layouts.ts` and a drawing in `drawings.ts`.
  `src/content/check.ts` fails `next build` if any is missing, or if a Story's gallery file isn't
  under `public/`.

## Conventions

- Icons are Phosphor, imported from `@phosphor-icons/react/ssr` (lint enforces it).
- Illustrations, never logos, fill bubbles and satellites.

## Agent skills

### Issue tracker

Work is tracked as Tasks in Waltz, read and written only through the Waltz tools. See `docs/agents/issue-tracker.md`.

### Triage labels

The default five labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
