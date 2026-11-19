import { existsSync } from 'node:fs'
import path from 'node:path'
import { DRAWINGS } from '@/components/illustrations/drawings'
import { LAYOUT } from '@/components/skills/layouts'
import { PROJECTS, WORK } from './profile'
import { loadStories } from './stories'

/*
 * Adding a bubble is one entry in profile.ts plus its pieces elsewhere. A missing piece would
 * otherwise ship quietly (a bubble placed on a spiral, an empty disc, a broken picture), so the
 * home page imports this and `next build` stops with the list of what's missing.
 */

/** What's missing for the bubbles to show as written, one line each. Empty when all is there. */
export function contentProblems(
  publicDir = path.join(process.cwd(), 'public')
): string[] {
  const problems: string[] = []
  const slugs = [...PROJECTS, ...WORK].map((b) => b.slug)
  for (const slug of slugs) {
    if (!(slug in LAYOUT.bubbles))
      problems.push(
        `${slug}: no spot in LAYOUT.bubbles (src/components/skills/layouts.ts)`
      )
    if (!(slug in DRAWINGS))
      problems.push(
        `${slug}: no drawing in DRAWINGS (src/components/illustrations/drawings.ts)`
      )
  }
  for (const [slug, story] of Object.entries(loadStories(slugs)))
    for (const g of story.gallery)
      for (const file of [g.src, g.poster])
        // Only the build reads these, so Turbopack needn't trace public/ into the server.
        if (
          file &&
          !/^https?:/.test(file) &&
          !existsSync(path.join(/*turbopackIgnore: true*/ publicDir, file))
        )
          problems.push(`stories/${slug}.md: ${file} isn't in public/`)
  return problems
}

const problems = contentProblems()
if (problems.length)
  throw new Error(`The content is missing pieces:\n  ${problems.join('\n  ')}`)
