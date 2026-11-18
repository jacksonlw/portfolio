import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseBody, parseGallery, parseStory } from '../src/content/stories'
import type { GalleryItem } from '../src/content/types'

const shot: GalleryItem = {
  id: 'shot',
  src: '/stories/x/shot.png',
  kind: 'image',
  poster: null,
  caption: 'A shot',
  frame: 'plain'
}

test('parseGallery reads kind from the extension, case aside, and is empty with no gallery', () => {
  const [clip] = parseGallery(
    [{ id: 'clip', src: '/a/clip.MP4', caption: 'Clip' }],
    'x'
  )
  assert.deepEqual(clip, {
    id: 'clip',
    src: '/a/clip.MP4',
    kind: 'video',
    poster: null,
    caption: 'Clip',
    frame: 'plain'
  })
  assert.deepEqual(parseGallery(undefined, 'x'), [])
})

test('splits beats on ## and paragraphs on blank lines, joining wrapped lines', () => {
  const body = '## First\n\nOne line\nwrapped.\n\nTwo.\n  \n## Second\nThree.\n'
  assert.deepEqual(parseBody(body, [], 'x'), [
    {
      heading: 'First',
      blocks: [
        { kind: 'text', text: 'One line wrapped.' },
        { kind: 'text', text: 'Two.' }
      ]
    },
    { heading: 'Second', blocks: [{ kind: 'text', text: 'Three.' }] }
  ])
})

test('a line of only ![](#id) is a media block', () => {
  const [s] = parseBody(
    '## A\n\nBefore.\n\n![alt](#shot)\n\nAfter.',
    [shot],
    'x'
  )
  assert.deepEqual(s.blocks, [
    { kind: 'text', text: 'Before.' },
    { kind: 'media', id: 'shot' },
    { kind: 'text', text: 'After.' }
  ])
})

test('a media line naming an id not in the gallery throws', () => {
  assert.throws(
    () => parseBody('## A\n\n![](#missing)', [shot], 'x'),
    /!\[\]\(#missing\) isn't in its gallery/
  )
})

test('text before the first beat is ignored', () => {
  assert.deepEqual(parseBody('Preamble.\n\n## A\n\nB.', [], 'x'), [
    { heading: 'A', blocks: [{ kind: 'text', text: 'B.' }] }
  ])
})

const FILE = [
  '---',
  'gallery:',
  '  - id: shot',
  '    src: /stories/x/shot.png',
  '    caption: A shot',
  '  - id: clip',
  '    src: /stories/x/clip.mp4',
  '    poster: /stories/x/clip.png',
  '    caption: A clip',
  '    frame: phone',
  '---',
  '## Beat',
  '',
  '![](#clip)',
  ''
].join('\n')

test('reads the frontmatter gallery and the beats', () => {
  const story = parseStory(FILE, 'x')
  assert.deepEqual(
    story.gallery.map((g) => [g.id, g.kind, g.frame, g.poster]),
    [
      ['shot', 'image', 'plain', null],
      ['clip', 'video', 'phone', '/stories/x/clip.png']
    ]
  )
  assert.deepEqual(story.sections, [
    { heading: 'Beat', blocks: [{ kind: 'media', id: 'clip' }] }
  ])
})

test('a Story saved with CRLF line endings keeps its gallery', () => {
  assert.deepEqual(
    parseStory(FILE.replace(/\n/g, '\r\n'), 'x'),
    parseStory(FILE, 'x')
  )
})

test('a file with no frontmatter has an empty gallery', () => {
  const story = parseStory('## A\n\nB.', 'x')
  assert.deepEqual(story.gallery, [])
  assert.equal(story.sections.length, 1)
})

test('a gallery item missing its caption throws', () => {
  assert.throws(
    () => parseStory('---\ngallery:\n  - id: a\n    src: /a.png\n---\n', 'x'),
    /gallery item 1 needs an id, a src and a caption/
  )
})

test('an unknown frame throws', () => {
  assert.throws(
    () =>
      parseStory(
        '---\ngallery:\n  - id: a\n    src: /a.png\n    caption: c\n    frame: tv\n---\n',
        'x'
      ),
    /frame must be phone, browser or plain/
  )
})
