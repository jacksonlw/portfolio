import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

// Stories are read from <cwd>/src/content/stories, so point cwd at a fixture before loading.
const root = process.cwd()
process.chdir(fileURLToPath(new URL('./fixtures/content/', import.meta.url)))
const { bubbleMarkdown, llmsTxt, stories } = await import('@/lib/machine')
const { PROJECTS } = await import('@/content/profile')
process.chdir(root)

test('bubbleMarkdown makes site links absolute and shows a clip by its poster', () => {
  const md = bubbleMarkdown(
    PROJECTS.find((p) => p.slug === 'anyform')!,
    stories().anyform
  )
  assert.match(md, /^# AnyForm\n/)
  assert.match(md, /\n## The beat\n/)
  assert.ok(
    md.includes('[the other project](https://jlawrence.io/projects/cratest)'),
    md
  )
  assert.ok(
    md.includes('![A clip](https://jlawrence.io/stories/anyform/clip.jpg)'),
    md
  )
  assert.ok(
    md.includes('![A still](https://jlawrence.io/stories/anyform/still.webp)'),
    md
  )
})

test('llmsTxt matches its snapshot (UPDATE_SNAPSHOTS=1 to accept a change)', () => {
  const file = new URL('./snapshots/llms.txt', import.meta.url)
  if (process.env.UPDATE_SNAPSHOTS) writeFileSync(file, llmsTxt())
  assert.equal(llmsTxt(), readFileSync(file, 'utf8'))
})
