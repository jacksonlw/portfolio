import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseBody, parseGallery } from '@/content/stories'

const gallery = parseGallery(
  [
    {
      id: 'clip',
      src: '/a/clip.MP4',
      poster: '/a/clip.jpg',
      caption: 'Clip',
      frame: 'phone'
    },
    { id: 'still', src: '/a/still.webp', caption: 'Still' }
  ],
  'demo'
)

test('parseGallery reads kind, poster and frame', () => {
  assert.deepEqual(gallery, [
    {
      id: 'clip',
      src: '/a/clip.MP4',
      kind: 'video',
      poster: '/a/clip.jpg',
      caption: 'Clip',
      frame: 'phone'
    },
    {
      id: 'still',
      src: '/a/still.webp',
      kind: 'image',
      poster: null,
      caption: 'Still',
      frame: 'plain'
    }
  ])
  assert.deepEqual(parseGallery(undefined, 'demo'), [])
})

test('parseGallery throws on a missing field or a bad frame', () => {
  assert.throws(
    () => parseGallery([{ id: 'x', src: '/x.png' }], 'demo'),
    /gallery item 1 needs/
  )
  assert.throws(
    () =>
      parseGallery(
        [{ id: 'x', src: '/x.png', caption: 'X', frame: 'tv' }],
        'demo'
      ),
    /x's frame must be phone, browser or plain/
  )
})

test('parseBody splits beats, joins paragraph lines and pulls in media', () => {
  const body = [
    'ignored preamble',
    '## First beat',
    'A **bold**',
    'line.',
    '',
    '![](#clip)',
    '',
    '## Second beat ',
    'Done.',
    ''
  ].join('\n')
  assert.deepEqual(parseBody(body, gallery, 'demo'), [
    {
      heading: 'First beat',
      blocks: [
        { kind: 'text', text: 'A **bold** line.' },
        { kind: 'media', id: 'clip' }
      ]
    },
    { heading: 'Second beat', blocks: [{ kind: 'text', text: 'Done.' }] }
  ])
})

test('parseBody throws on a media line not in the gallery', () => {
  assert.throws(
    () => parseBody('## Beat\n\n![](#nope)\n', gallery, 'demo'),
    /#nope\) isn't in its gallery/
  )
})
