# Portfolio

Jackson Lawrence's personal site. Next.js (App Router) with Tailwind CSS v4, themed with the
AnyForm brand tokens (`src/styles/`, ported from `~/af-approvals/web`).

- `pnpm dev`: run locally
- `pnpm build`, `pnpm lint`, `pnpm typecheck`

Content lives in `src/content/profile.ts` (the profile, the source of truth for pages and the
machine-readable outputs) and `src/content/stories/*.md` (one file per Story). Only real facts go
in either; a profile field not yet written is `null`.

## Notes

- **Resume:** the source is `resume/resume.html`; `pnpm resume` prints it to `public/resume.pdf`
  with headless Chrome.
- **Story pages:** `/projects/<slug>` and `/work/<slug>` are always built and open the
  constellation with that Story open (`docs/adr/0001`). Each has a `.md` twin, served through the
  rewrites in `next.config.ts`.
- **The page** is one constellation (`src/components/skills/constellation.tsx`); its vocabulary
  (Me node, satellite, bubble, star, area, illustration, style) is in `GLOSSARY.md`.
- **Illustrations** fill every bubble and satellite; no logos. They're shape data, one drawing per subject
  (`src/components/illustrations/drawings.ts`), drawn in one glossy style (`render.tsx`).
- **Layout:** every position on the page comes from `src/components/skills/layouts.ts`.
- **Intro:** the opening animation is a preset in `src/components/skills/intro.ts` (`INTRO`); the
  replay button beside the theme switch plays it again.
