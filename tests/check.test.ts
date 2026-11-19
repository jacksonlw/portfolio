import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { contentProblems } from '../src/content/check'
import { BUBBLE_ORDER } from '../src/content/profile'

test('the column runs newest first, as the hand-kept list did', () => {
  assert.deepEqual(BUBBLE_ORDER, [
    'waltz',
    'anyform',
    'cratest',
    'oracle',
    'trailblaze',
    'careerfoundry',
    'koistream',
    'tedx',
    'branch'
  ])
})

test('the content as written has every piece', () => {
  assert.deepEqual(contentProblems(), [])
})

test('a gallery file missing from public/ is named', () => {
  const empty = mkdtempSync(path.join(os.tmpdir(), 'no-public-'))
  const problems = contentProblems(empty)
  assert.ok(problems.length > 0)
  assert.ok(
    problems.every((p) =>
      /^stories\/[\w-]+\.md: \/\S+ isn't in public\/$/.test(p)
    ),
    problems.join('\n')
  )
})
