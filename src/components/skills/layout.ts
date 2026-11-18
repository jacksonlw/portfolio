import type { CSSProperties } from 'react'
import type {
  Accent,
  Project,
  Satellite,
  Skill,
  WorkNode
} from '@/content/profile'
import type { BubbleSize, Layout } from './layouts'

/* ---------- layout ---------- */

/**
 * Each area has its own colour, worn by its stars, the lines of its figure and its title: violet,
 * green, yellow and blue, far enough apart to tell at a glance. Where things sit comes from the
 * layout (layouts.ts).
 */
export const AREAS: Record<Skill['area'], { accent: Accent }> = {
  'AI & agents': { accent: 'lavender' },
  'Product & frontend': { accent: 'mint' },
  'Backend & data': { accent: 'sun' },
  Cloud: { accent: 'ocean' }
}

/** The debris's colours: --spark-<tone> in globals.css (deep shades in light mode, pastels in dark). */
export const SPARK_TONES = [
  'brand',
  'sun',
  'rose',
  'sky',
  'peach',
  'lavender',
  'mint',
  'magenta',
  'cyan',
  'violet'
]

/** The rainbow that plays across chrome (--iri-* in globals.css), for the supernova's light. */
export const IRI = ['magenta', 'violet', 'cyan', 'mint', 'gold', 'coral']

/**
 * Disc diameter (rem), the illustration's width inside it (rem) and label size. The discs are a
 * little smaller than their drawings once implied (drawing = 60% of the disc), to leave more room
 * between bubbles; the drawings and text kept their size.
 */
export const BUBBLE_STYLE: Record<
  BubbleSize,
  { disc: number; art: number; label: string }
> = {
  lg: { disc: 6.25, art: 4.9, label: 'text-[0.9375em]/[1.4]' },
  md: { disc: 5.4, art: 4.2, label: 'text-[0.9375em]/[1.4]' },
  sm: { disc: 4.5, art: 3.5, label: 'text-[0.875em]/[1.4]' }
}

export type Star = Skill & {
  x: number
  y: number
  i: number
  k: number
  above: boolean
}
export type Bubble = (Project | WorkNode) & {
  /** Where it sits on the reference screen (% of the board); the board recomputes it for the real one. */
  x: number
  y: number
  /** Its place around the photo: distance (px, reference screen) and angle (degrees). */
  r: number
  deg: number
  kind: 'project' | 'work'
  size: BubbleSize
}
export type Active =
  | { kind: 'skill' | 'project' | 'satellite'; id: string }
  | { kind: 'me' }
  | null

/** One area's stars around its hub, knocked off their even spots by `salt`'s scatter. */
export function scatterArea(
  layout: Layout,
  area: Skill['area'],
  list: Skill[],
  salt: number
) {
  const [cx, cy] = layout.areas[area]
  const ring = layout.ring
  const n = list.length
  const big = n > 6
  // Each area turned its own way, so no two figures share an orientation.
  const turn = (hash(`${area}/${salt}`) - 0.5) * 1.6
  return list.map((s, k) => {
    // With an odd count the last star would sit on the outer ring beside the first: keep it in.
    const outer = k % 2 === 0 && !(n % 2 === 1 && k === n - 1)
    const [rx, ry] = (big ? (outer ? [8.5, 13] : [5, 8]) : [7.5, 11]).map(
      (v) => v * ring
    )
    // Knock each star off its even spot, in angle and in distance, like a real sky.
    const slip =
      (hash(`${s.name}/a/${salt}`) - 0.5) * ((Math.PI * 2) / n) * 0.75
    const reach = 0.82 + hash(`${s.name}/r/${salt}`) * 0.32
    const a = -Math.PI / 2 + turn + (k / n) * Math.PI * 2 + slip
    const sin = Math.sin(a)
    return {
      ...s,
      // Rounded, so the server's render and the browser's match exactly.
      x: Math.round((cx + rx * reach * Math.cos(a)) * 100) / 100,
      y: Math.round((cy + ry * reach * sin) * 100) / 100,
      k,
      above: sin < -0.05
    }
  })
}

/**
 * How many labels in an area would collide (with each other or the area's name), measured on a
 * typical 1440×900 board. Label sizes are estimates from the text length.
 */
export function collisions(
  layout: Layout,
  area: Skill['area'],
  stars: Omit<Star, 'i'>[]
) {
  const W = 1440
  const H = 900
  const boxes = stars.map((s) => {
    const x = (s.x / 100) * W
    const y = (s.y / 100) * H
    const w = s.name.length * 7.5 + 14
    return {
      l: x - w / 2,
      r: x + w / 2,
      t: s.above ? y - 30 : y - 8,
      b: s.above ? y + 8 : y + 30
    }
  })
  const [hx, hy] = layout.areas[area]
  const hw = area.length * 8 + 12
  boxes.push({
    l: (hx / 100) * W - hw / 2,
    r: (hx / 100) * W + hw / 2,
    t: (hy / 100) * H - 10,
    b: (hy / 100) * H + 10
  })
  let hits = 0
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const A = boxes[i]
      const B = boxes[j]
      if (A.l < B.r && B.l < A.r && A.t < B.b && B.t < A.b) hits++
    }
  return hits
}

/**
 * Each area's stars scattered around its hub like a real constellation: uneven, but never with
 * labels on top of each other. Tries scatters in a fixed order and keeps the first clean one (or
 * the least crowded), so the sky is the same on every visit.
 */
export function layoutStars(layout: Layout, skills: Skill[]): Star[] {
  const byArea = new Map<Skill['area'], Skill[]>()
  for (const s of skills) byArea.set(s.area, [...(byArea.get(s.area) ?? []), s])
  const stars: Star[] = []
  let i = 0
  for (const [area, list] of byArea) {
    let best = scatterArea(layout, area, list, 0)
    let bestHits = collisions(layout, area, best)
    for (let salt = 1; salt < 60 && bestHits > 0; salt++) {
      const next = scatterArea(layout, area, list, salt)
      const hits = collisions(layout, area, next)
      if (hits < bestHits) {
        best = next
        bestHits = hits
      }
    }
    for (const s of best) stars.push({ ...s, i: i++ })
  }
  return stars
}

/**
 * The lines that join a set of stars into a figure: each star tied to its nearest neighbour until
 * all are joined (a minimum spanning tree), which branches the way drawn constellations do. `sx`
 * scales x against y so distances match what the eye sees.
 */
export function figure(
  pts: { x: number; y: number }[],
  sx = 1
): [number, number][] {
  if (pts.length < 2) return []
  const inTree = new Set([0])
  const edges: [number, number][] = []
  while (inTree.size < pts.length) {
    let best: [number, number] | null = null
    let bestD = Infinity
    for (const a of inTree)
      for (let b = 0; b < pts.length; b++) {
        if (inTree.has(b)) continue
        const d = Math.hypot((pts[a].x - pts[b].x) * sx, pts[a].y - pts[b].y)
        if (d < bestD) {
          bestD = d
          best = [a, b]
        }
      }
    edges.push(best!)
    inTree.add(best![1])
  }
  return edges
}

/** Every bubble: its hand-placed spot, or the next point on a spiral so none is ever dropped. */
export function placeBubbles(
  layout: Layout,
  list: ((Project & { kind: 'project' }) | (WorkNode & { kind: 'work' }))[]
): Bubble[] {
  let k = 0
  return list.map((n) => {
    const spot = layout.bubbles[n.slug] ?? {
      // Not placed by hand: the next point on a golden-angle spiral, so it's never dropped.
      r: 330,
      deg: (k++ * 137.5) % 360,
      size: 'md' as const
    }
    const [x, y] = around(layout, spot.r, spot.deg, 1, layout.reference)
    return { ...n, ...spot, x, y }
  })
}

/** A point `r` px from the photo at `deg`, scaled by `k`, as % of a board `w` × `h`. */
export function around(
  layout: Layout,
  r: number,
  deg: number,
  k: number,
  [w, h]: readonly [number, number]
): [number, number] {
  const t = (deg * Math.PI) / 180
  // Rounded, so the server's render and the browser's match exactly.
  const round = (v: number) => Math.round(v * 100) / 100
  return [
    round(layout.me[0] + ((r * k * Math.cos(t)) / w) * 100),
    round(layout.me[1] + ((r * k * Math.sin(t)) / h) * 100)
  ]
}

/**
 * How much the layout scales on this board: the smaller of its width and height against the
 * reference screen, within limits, so the whole constellation keeps its shape.
 */
export function layoutScale(layout: Layout, w: number, h: number) {
  if (!w || !h) return 1
  const [rw, rh] = layout.reference
  return Math.min(1.15, Math.max(0.6, Math.min(w / rw, h / rh)))
}

/**
 * How a board smaller than the reference shares out its one scale `k`. Distances shrink by `k`
 * itself. Text holds its full size down to a board four-fifths of the reference, and below that
 * gives up only a little (never under TEXT_FLOOR), so it stays readable; the discs give up the
 * room instead, shrinking a little faster than the distances. On a bigger board everything grows
 * together.
 */
export const TEXT_FLOOR = 0.92

export function nodeScales(k: number) {
  return {
    disc: k < 1 ? k - (1 - k) * 0.2 : k,
    text: Math.max(TEXT_FLOOR, Math.min(1, k / 0.8), k),
    name: Math.max(0.85, k)
  }
}

/** A star's label, roughly (px at the usual text size): half its width, and its height with the dot. */
export const starLabel = (name: string) => ({
  half: (name.length * 7.5 + 14) / 2,
  tall: 30
})

/**
 * The stars on this board, and each area's center. Their spots are % of the board, so on a small
 * one a figure would close up while its labels stayed the same size, and run together. Each
 * figure instead opens back up toward the spread (px) its labels were fitted at, growing outward
 * only: its inner edge stays where it was, clear of the bubbles, and it stops opening when its
 * outer edge meets the board's. Its area's name moves with it.
 */
export function spreadStars(
  layout: Layout,
  stars: Star[],
  w: number,
  h: number,
  text: number
): { stars: Star[]; hubs: Layout['areas'] } {
  if (!w || !h) return { stars, hubs: layout.areas }
  const [rw, rh] = layout.reference
  const PAD = 8
  const round = (v: number) => Math.round(v * 100) / 100
  const hubs = { ...layout.areas }
  const out: Star[] = []
  for (const area of Object.keys(layout.areas) as Skill['area'][]) {
    const list = stars.filter((s) => s.area === area)
    const [cx, cy] = layout.areas[area]
    const hx = (cx / 100) * w
    const hy = (cy / 100) * h
    const left = cx < 50
    // The figure opened by `k` across and `ky` down around its center (px), and the edges of its
    // labels: [inner, outer] across (as distances from the center line of the board's side it's
    // on), [top, bottom] down.
    const open = (k: number, ky: number) => {
      const pts = list.map((s) => ({
        s,
        x: hx + ((s.x - cx) / 100) * w * k,
        y: hy + ((s.y - cy) / 100) * h * ky
      }))
      const half = (s: Star) => starLabel(s.name).half * text
      const tall = starLabel(list[0]?.name ?? '').tall * text
      const l = Math.min(...pts.map((p) => p.x - half(p.s)))
      const r = Math.max(...pts.map((p) => p.x + half(p.s)))
      const t = Math.min(...pts.map((p) => p.y - (p.s.above ? tall : 8)))
      const b = Math.max(...pts.map((p) => p.y + (p.s.above ? 8 : tall)))
      return { pts, l, r, t, b }
    }
    if (!list.length) continue
    const rest = open(1, 1)
    // How far it would open to match the reference board's spread, and how far it can: holding
    // its inner edge still, until its outer edge is at the board's.
    const shiftFor = (f: ReturnType<typeof open>) =>
      left ? Math.min(0, rest.r - f.r) : Math.max(0, rest.l - f.l)
    const fits = (f: ReturnType<typeof open>) =>
      left ? f.l + shiftFor(f) >= PAD : f.r + shiftFor(f) <= w - PAD
    const want = Math.max(1, (text * rw) / w)
    let k = 1
    if (fits(open(want, 1))) k = want
    else if (fits(rest)) {
      let lo = 1
      let hi = want
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2
        if (fits(open(mid, 1))) lo = mid
        else hi = mid
      }
      k = lo
    }
    // Down the board there are no bubbles beside it to keep clear of: it opens both ways.
    const f = open(k, Math.max(1, (text * rh) / h))
    let dx = shiftFor(f)
    // Whatever else, nothing off the board.
    dx += Math.max(0, PAD - (f.l + dx)) - Math.max(0, f.r + dx - (w - PAD))
    const dy = Math.max(0, PAD - f.t) - Math.max(0, f.b - (h - PAD))
    hubs[area] = [round(((hx + dx) / w) * 100), round(((hy + dy) / h) * 100)]
    for (const p of f.pts)
      out.push({
        ...p.s,
        x: round(((p.x + dx) / w) * 100),
        y: round(((p.y + dy) / h) * 100)
      })
  }
  // In their first order, which the lines and the intro count on.
  return { stars: out.sort((a, b) => a.i - b.i), hubs }
}

/**
 * Which way the light falls on a node at `x`, `y` (% of a board `w` × `h` px): a unit vector from
 * the node toward the photo at `me`, where the board's light comes from. The disc is lit on that
 * side and throws its shadow the other way (globals.css, .node-disc: --lx, --ly).
 */
export function lightFrom(
  me: readonly [number, number],
  x: number,
  y: number,
  w: number,
  h: number
): [number, number] {
  const dx = ((me[0] - x) / 100) * w
  const dy = ((me[1] - y) / 100) * h
  const d = Math.hypot(dx, dy) || 1
  return [Math.round((dx / d) * 100) / 100, Math.round((dy / d) * 100) / 100]
}

export const lightVars = (lx: number, ly: number) =>
  ({ '--lx': lx, '--ly': ly }) as CSSProperties

/** What lights up with the active node. */
export function linksOf(
  active: Active,
  stars: Star[],
  satellites: Satellite[]
): { skills: Set<string>; projects: Set<string> } {
  const none = { skills: new Set<string>(), projects: new Set<string>() }
  if (!active || active.kind === 'me') return none
  if (active.kind === 'skill') {
    const s = stars.find((x) => x.name === active.id)
    return { skills: none.skills, projects: new Set(s?.projects ?? []) }
  }
  if (active.kind === 'satellite') {
    const s = satellites.find((x) => x.kind === active.id)
    return { skills: none.skills, projects: new Set(s?.covers ?? []) }
  }
  return {
    skills: new Set(
      stars.filter((s) => s.projects.includes(active.id)).map((s) => s.name)
    ),
    projects: none.projects
  }
}

/** A stable 0–1 number from a string, so every node gets its own phase and period. */
export function hash(id: string) {
  let h = 2166136261
  for (let i = 0; i < id.length; i++)
    h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return ((h >>> 0) % 10000) / 10000
}

export const ME_ID = 'me'
export const satId = (kind: string) => `sat:${kind}`
export const starId = (name: string) => `skill:${name}`
export const bubbleId = (slug: string) => `bubble:${slug}`
