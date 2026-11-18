import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PROFILE, PROJECTS, WORK } from '../src/content/profile'
import type { Story } from '../src/content/types'
import {
  bubbleMarkdown,
  llmsFullTxt,
  llmsTxt,
  mdAbs,
  profileJson
} from '../src/lib/machine'

test('mdAbs makes site links absolute and leaves others alone', () => {
  assert.equal(
    mdAbs('See [this](/stories/a) and [that](https://x.dev/b).'),
    `See [this](${PROFILE.url}/stories/a) and [that](https://x.dev/b).`
  )
})

const story: Story = {
  gallery: [
    {
      id: 'clip',
      src: '/stories/a/clip.mp4',
      kind: 'video',
      poster: '/stories/a/clip.png',
      caption: 'The clip',
      frame: 'phone'
    }
  ],
  sections: [
    {
      heading: 'Why',
      blocks: [
        { kind: 'text', text: 'Read [more](/about).' },
        { kind: 'media', id: 'clip' }
      ]
    }
  ]
}

test('bubbleMarkdown writes the facts, then each beat with absolute links and posters', () => {
  const p = PROJECTS[0]
  const md = bubbleMarkdown(p, 2, story)
  assert.ok(md.startsWith(`## ${p.title}\n\n${p.summary}\n\n`))
  assert.match(md, new RegExp(`^- Page: ${PROFILE.url}/`, 'm'))
  assert.ok(
    md.endsWith(
      `### Why\n\nRead [more](${PROFILE.url}/about).\n\n![The clip](${PROFILE.url}/stories/a/clip.png)\n`
    )
  )
})

test('llms.txt links every project and job to its Markdown page', () => {
  const txt = llmsTxt()
  assert.ok(txt.startsWith(`# ${PROFILE.name}\n\n> ${PROFILE.description}\n`))
  for (const b of [...PROJECTS, ...WORK])
    assert.ok(txt.includes(`- [${b.title}](`), b.slug)
  assert.match(txt, /\.md\): /)
})

test('llms-full.txt holds every section and every bubble', () => {
  const txt = llmsFullTxt()
  for (const h of [
    'About',
    'Experience',
    'Education',
    'Press',
    'Skills',
    'Projects',
    'Work'
  ])
    assert.match(txt, new RegExp(`^## ${h}$`, 'm'))
  for (const b of [...PROJECTS, ...WORK])
    assert.match(
      txt,
      new RegExp(`^### ${b.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm')
    )
})

test('profile.json gives every bubble absolute urls and its Story or null', () => {
  const json = profileJson() as ReturnType<typeof profileJson> &
    Record<
      'projects' | 'work',
      { url: string; markdown: string; story: Story | null }[]
    >
  assert.ok(json.profile.resume.startsWith(PROFILE.url))
  for (const b of [...json.projects, ...json.work]) {
    assert.ok(b.url.startsWith(PROFILE.url))
    assert.ok(b.markdown.endsWith('.md'))
    assert.ok(b.story === null || Array.isArray(b.story.sections))
  }
  assert.ok(JSON.parse(JSON.stringify(json)))
})
