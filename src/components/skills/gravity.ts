import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  motionPaused,
  onMotionPaused,
  onPageCovered,
  pageCovered
} from '@/components/site/overlay'
import { hash, type Active } from './layout'

/**
 * A node the motion loop moves: its spot (% of the board), how easily it's moved (0 pins it), the
 * radius of its disc or dot (px), and how far past that the cursor can be and still pull it (px).
 */
export type MotionNode = {
  x: number
  y: number
  weight: number
  r: number
  reach: number
  /** The farthest gravity can pull it (px); defaults to most of its reach. */
  travel?: number
  /** How far past its edge gravity starts to pull it (px); defaults to its hover reach. */
  pullReach?: number
}

/**
 * The board's pixel size, kept current as it resizes. The lines and satellites need it. `rem` is
 * the visitor's text size against the usual 16px (1.25 with their browser's default set to 20px):
 * the nodes are sized in rem and grow with it, so the distances between them have to as well.
 */
export function useBoardSize(board: React.RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0, rem: 1 })
  useLayoutEffect(() => {
    const el = board.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      const rem =
        parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 ||
        1
      setSize((s) =>
        s.w === w && s.h === h && s.rem === rem ? s : { w, h, rem }
      )
    }
    // Measure straight away, before the first paint, so the layout is right from the start; then
    // keep up with resizes.
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [board])
  return size
}

/** Keyboard focus opens a node and blurring closes it (the pointer uses useIntentHover). */
export function useHoverIntent(setActive: (a: Active) => void) {
  return useMemo(
    () => ({
      open: (a: NonNullable<Active>) => setActive(a),
      close: () => setActive(null)
    }),
    [setActive]
  )
}

/** How far a node idly floats from its spot (px), before its weight. */
export const FLOAT_PX = 5

/** How far a star can be pulled toward the cursor (px): less than its reach, so stars never collide. */
export const STAR_TRAVEL = 5

/** How much of a node's reach it will travel to meet the cursor (a little less than all of it). */
export const MEET = 0.85
/** How far a node leans toward a cursor on it, as a share of its radius, and at most (px). */
export const LEAN = 0.06
export const LEAN_MAX = 3
/** How far past its reach the pull fades out (px, before the node's weight). */
export const PULL_FADE = 90
/** How quickly a node glides to where gravity wants it, per 60Hz frame (0–1; lower is smoother). */
export const GLIDE = 0.07
/** How often the idle float is stepped while the cursor isn't moving anything (ms). */
export const IDLE_MS = 48

/** 0 below `a`, 1 above `b`, and an S-curve between: for pulls that fade without a seam. */
export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * The cursor's gravity, plus each node's idle float. A node the cursor comes within reach of (a
 * little less than its hover reach) glides to meet it, its edge closing the gap to the pointer;
 * farther out the pull eases off smoothly. Nodes glide, never spring, so there's no bounce, and
 * drift back to their spots when the cursor moves on. Elements opt in with `data-node="<id>"`; lines with `data-a`/`data-b` keep their
 * ends on those nodes. `weight` sets how easily a node is moved (0 pins it).
 */
export function useCursorGravity(
  board: React.RefObject<HTMLDivElement | null>,
  nodes: Record<string, MotionNode>,
  active: string | null,
  /** False until the supernova has burst: no pull before then, and the loop doesn't run at all. */
  ready: boolean,
  /** False until the intro is over: no idle float before then (it eases in afterwards). */
  settled: boolean
) {
  const state = useRef({ nodes, active, ready, settled })
  /** Starts the loop if it should be running (set by the effect below). */
  const wake = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    state.current = { nodes, active, ready, settled }
    wake.current()
  }, [nodes, active, ready, settled])
  /** Puts every line's ends on its nodes right now (set by the loop below). */
  const placeLines = useRef<() => void>(() => {})

  useEffect(() => {
    const el = board.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return

    // The pointer as the browser reports it; the board's own corner is read once a frame (in
    // tick), not on every pointer event.
    const pointer = { cx: 0, cy: 0, x: 0, y: 0, inside: false, at: 0 }
    // What the loop keeps for each node between frames: its glide toward the cursor, how calm its
    // float is (eased to a stop while it's the open one, so its popover stays put), where it is
    // this frame, and its own period and phase (worked out once, not every frame).
    type Kept = {
      ox: number
      oy: number
      calm: number
      x: number
      y: number
      period: number
      phase: number
    }
    const kept = new Map<string, Kept>()
    const keep = (id: string) => {
      let k = kept.get(id)
      if (!k) {
        const r = hash(id)
        k = {
          ox: 0,
          oy: 0,
          calm: 1,
          x: 0,
          y: 0,
          period: 9 + r * 6,
          phase: r * Math.PI * 2
        }
        kept.set(id, k)
      }
      return k
    }
    const onMove = (e: PointerEvent) => {
      pointer.cx = e.clientX
      pointer.cy = e.clientY
      pointer.inside = true
      pointer.at = performance.now()
      run()
    }
    const onLeave = () => {
      pointer.inside = false
      pointer.at = performance.now()
      kick()
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)

    // The board's size and corner, measured when they can change and never inside the loop: a
    // read there would make the browser work out styles twice a frame (once for the read, once
    // more after the loop's own writes).
    const geo = { w: 0, h: 0, left: 0, top: 0 }
    const measure = () => {
      const r = el.getBoundingClientRect()
      geo.w = el.clientWidth
      geo.h = el.clientHeight
      geo.left = r.left
      geo.top = r.top
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, { passive: true })

    // Low-end devices (.lite, set in app/layout.tsx) skip the idle float.
    const lite = document.documentElement.classList.contains('lite')
    // The elements are looked up again only now and then, and each is written only when its
    // position has changed by a visible amount, so an idle board costs next to nothing.
    let nodeEls: HTMLElement[] = []
    let lineEls: SVGLineElement[] = []
    let frame = 0
    let lastActive: string | null = null
    const written = new WeakMap<Element, string>()
    // Quarter-pixel steps: smooth to the eye, and far fewer writes than every tiny change.
    const q = (n: number) => Math.round(n * 4) / 4
    const half = (n: number) => String(Math.round(n * 2) / 2)
    let raf = 0
    let timer = 0
    // The loop only runs while there's a board to move: from `lg` up (below that the board isn't
    // drawn at all) and while no Story covers the page. The time it spent stopped is left out of
    // the float's clock, so every node carries on from exactly where it was.
    const wide = window.matchMedia('(min-width: 64rem)')
    // Nor during the supernova: the nodes are flying under CSS then, and a loop writing to them
    // would have the browser restyle and repaint the board on every frame of the blast.
    const wanted = () => state.current.ready && wide.matches && !pageCovered()
    let stoppedAt = 0
    let held = 0
    // The idle float eases in once the intro is over (0 to 1), so nothing jumps when it starts.
    let rise = state.current.settled ? 1 : 0
    // While the cursor is at work (moving, or a node still gliding or calming) every frame is
    // drawn. Otherwise only the float is left, which creeps a few px a second: it's stepped at
    // IDLE_MS, a fraction of the frames for the same motion to the eye.
    let lively = 0
    let lastRun = 0
    const writeLines = (w: number, h: number) => {
      const { nodes } = state.current
      for (const line of lineEls) {
        if (!line.isConnected) continue
        const A = nodes[line.dataset.a!]
        const B = nodes[line.dataset.b!]
        if (!A || !B) continue
        const oa = kept.get(line.dataset.a!)
        const ob = kept.get(line.dataset.b!)
        if (!oa || !ob) continue
        const x1 = half((A.x / 100) * w + oa.x)
        const y1 = half((A.y / 100) * h + oa.y)
        const x2 = half((B.x / 100) * w + ob.x)
        const y2 = half((B.y / 100) * h + ob.y)
        const v = `${x1} ${y1} ${x2} ${y2}`
        if (written.get(line) === v) continue
        written.set(line, v)
        line.setAttribute('x1', x1)
        line.setAttribute('y1', y1)
        line.setAttribute('x2', x2)
        line.setAttribute('y2', y2)
      }
    }
    // New lines (a hover's connections) are drawn by React at their nodes' resting spots, but the
    // nodes are floating and leaning toward the cursor. They're moved onto the nodes before their
    // first paint, so a connection never appears in one place and snaps to another.
    placeLines.current = () => {
      lineEls = [...el.querySelectorAll<SVGLineElement>('line[data-a]')]
      writeLines(geo.w, geo.h)
    }
    const tick = (now: number) => {
      if (!wanted()) {
        raf = 0
        stoppedAt = now
        return
      }
      const { nodes, active, ready, settled } = state.current
      raf = 0
      // How many 60Hz frames this step stands for, so glides take as long at any frame rate.
      const steps = lastRun
        ? Math.min(6, Math.max(0.5, (now - lastRun) / 16.7))
        : 1
      const ease = (k: number) => 1 - (1 - k) ** steps
      lastRun = now
      // It eases out again, back to each node's own spot, while the visitor has motion paused.
      const floating = settled && !motionPaused()
      rise += ((floating ? 1 : 0) - rise) * ease(floating ? 0.03 : 0.08)
      if (floating && rise > 0.99) rise = 1
      if (!floating && rise < 0.01) rise = 0
      let moving = rise > 0 && rise < 1
      // Looked up again now and then, and at once when what's lit changes, so new hover lines
      // follow their nodes from their first frame.
      if (frame++ % 30 === 0 || active !== lastActive) {
        lastActive = active
        nodeEls = [...el.querySelectorAll<HTMLElement>('[data-node]')]
        lineEls = [...el.querySelectorAll<SVGLineElement>('line[data-a]')]
      }
      const t = (now - held) / 1000
      const w = geo.w
      const h = geo.h
      if (pointer.inside) {
        pointer.x = pointer.cx - geo.left
        pointer.y = pointer.cy - geo.top
      }

      for (const id in nodes) {
        const n = nodes[id]
        const o = keep(id)
        // Where gravity wants the node: how far it leans toward the cursor depends smoothly on
        // how far the cursor is from its edge, so there's no jump anywhere as the cursor moves.
        let tx = 0
        let ty = 0
        if (ready && pointer.inside && n.weight > 0) {
          const dx = pointer.x - (n.x / 100) * w
          const dy = pointer.y - (n.y / 100) * h
          const d = Math.hypot(dx, dy)
          const edge = Math.max(0, d - n.r)
          const meet = Math.min(
            (n.pullReach ?? n.reach) * MEET,
            n.travel ?? Infinity
          )
          // Up close the node closes the gap entirely (its edge meets the cursor); beyond that the
          // pull eases off to nothing over the next PULL_FADE px.
          const fade = 1 - smoothstep(meet, meet + PULL_FADE, edge)
          // Inside the node it still leans a little toward the cursor, more the farther the
          // cursor is from its centre, so a big disc follows the pointer across its face too.
          const lean =
            Math.min(LEAN_MAX, n.r * LEAN) * Math.min(1, d / n.r) * fade
          const pull = lean + (edge <= meet ? edge : meet * fade)
          if (d > 0) {
            tx = (dx / d) * pull
            ty = (dy / d) * pull
          }
        }
        // Glide there (and home again once the cursor moves on): a plain ease, no spring, so it
        // never overshoots or wobbles.
        o.ox += (tx - o.ox) * ease(GLIDE)
        o.oy += (ty - o.oy) * ease(GLIDE)
        if (!tx && !ty && Math.abs(o.ox) + Math.abs(o.oy) < 0.02)
          o.ox = o.oy = 0
        if (tx || ty || o.ox || o.oy) moving = true

        // The idle float: each node traces its own small, slow ellipse, never a real orbit.
        const calmTo = id === active ? 0 : 1
        o.calm += (calmTo - o.calm) * ease(0.08)
        if (Math.abs(calmTo - o.calm) < 0.002) o.calm = calmTo
        else moving = true
        const amp = lite ? 0 : FLOAT_PX * n.weight * o.calm * rise
        const turn = (t / o.period) * Math.PI * 2 + o.phase
        o.x = o.ox + Math.sin(turn) * amp
        o.y = o.oy + Math.cos(turn) * amp * 0.7
      }

      for (const node of nodeEls) {
        const id = node.dataset.node!
        const o = id in nodes ? kept.get(id) : undefined
        if (!o) continue
        const v = `translate3d(${q(o.x)}px, ${q(o.y)}px, 0)`
        if (written.get(node) === v) continue
        written.set(node, v)
        node.style.transform = v
      }
      writeLines(w, h)
      if (moving) lively = now + 120
      // Nothing but the float left to draw: the next step can wait, with no frame asked for in
      // between (a pointer move or a new hover cuts the wait short).
      // And while the intro is still playing out there's no float yet: with the cursor away the
      // loop stops altogether, until the pointer comes in or the intro ends (run).
      if (!settled && !moving && !pointer.inside) stoppedAt = now
      else if (now > lively && now - pointer.at > 250)
        timer = window.setTimeout(kick, IDLE_MS)
      else raf = requestAnimationFrame(tick)
    }
    function kick() {
      if (!timer) return
      window.clearTimeout(timer)
      timer = 0
      raf = requestAnimationFrame(tick)
    }
    function run() {
      kick()
      if (raf || !wanted()) return
      if (stoppedAt) held += performance.now() - stoppedAt
      stoppedAt = 0
      raf = requestAnimationFrame(tick)
    }
    run()
    wake.current = run
    wide.addEventListener('change', run)
    const offCovered = onPageCovered(run)
    const offPaused = onMotionPaused(run)
    return () => {
      offPaused()
      wake.current = () => {}
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      ro.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure)
      wide.removeEventListener('change', run)
      offCovered()
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [board])
  return placeLines
}

/** How far past its shape (px) the cursor can be and still mean a node, by kind. */
export const REACH = { skill: 26, project: 14, satellite: 14, me: 4 } as const
/** The head start (px) the open node gets, so two close nodes don't flicker between each other. */
export const STICK = 10

/** The key a node answers to in the picker: `me`, or `<kind>:<id>`. */
export const keyOf = (a: Active) =>
  !a ? null : a.kind === 'me' ? 'me' : `${a.kind}:${a.id}`
export function fromKey(key: string): NonNullable<Active> {
  if (key === 'me') return { kind: 'me' }
  const i = key.indexOf(':')
  return {
    kind: key.slice(0, i) as 'skill' | 'project' | 'satellite',
    id: key.slice(i + 1)
  }
}

/**
 * Hover by intent rather than by whatever box the pointer is inside. Each node marks its real
 * shapes with `data-hit="<key>"` (`data-shape="circle"` for discs and dots, rect otherwise). On each
 * frame the pointer moves, every shape is measured: how far the cursor is from its edge now, and
 * how far it will be a moment ahead on its current heading. The nearest node within its reach wins,
 * and the open one gets a small head start. So a node opens as the cursor clearly heads into it, a
 * neighbour takes over as soon as the cursor is nearer to it, and empty sky closes everything.
 * Mouse and pen only; touch keeps tap-to-open.
 */
export function useIntentHover(
  board: React.RefObject<HTMLDivElement | null>,
  active: Active,
  setActive: (a: Active) => void,
  /** False while nodes are still flying out of the core at the start, so nothing is picked. */
  ready: boolean
) {
  const current = useRef<string | null>(null)
  useLayoutEffect(() => {
    current.current = keyOf(active)
  }, [active])
  const isReady = useRef(ready)
  const repick = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    isReady.current = ready
    // Once everything has landed, pick for wherever the cursor is resting.
    if (ready) repick.current()
  }, [ready])

  useEffect(() => {
    const el = board.current
    if (!el) return
    const p = { x: 0, y: 0, vx: 0, vy: 0, seen: false }
    let raf = 0

    // Each shape is measured once per pick, then asked about both points.
    const distance = (r: DOMRect, circle: boolean, x: number, y: number) => {
      if (circle) {
        const rad = r.width / 2
        return Math.max(
          0,
          Math.hypot(x - (r.left + rad), y - (r.top + r.height / 2)) - rad
        )
      }
      const dx = Math.max(r.left - x, 0, x - r.right)
      const dy = Math.max(r.top - y, 0, y - r.bottom)
      return Math.hypot(dx, dy)
    }

    const pick = () => {
      raf = 0
      if (!isReady.current || !p.seen) return
      const ax = p.x + p.vx * 5
      const ay = p.y + p.vy * 5
      const now = current.current
      let best: string | null = null
      let bestScore = Infinity
      let bestD = Infinity
      for (const node of el.querySelectorAll<HTMLElement>('[data-hit]')) {
        const key = node.dataset.hit!
        const kind =
          key === 'me'
            ? 'me'
            : (key.slice(0, key.indexOf(':')) as keyof typeof REACH)
        const held = key === now ? STICK : 0
        const rect = node.getBoundingClientRect()
        const circle = node.dataset.shape === 'circle'
        const d = distance(rect, circle, p.x, p.y)
        if (d > REACH[kind] + held) continue
        const score = 0.65 * d + 0.35 * distance(rect, circle, ax, ay) - held
        if (score < bestScore) {
          bestScore = score
          bestD = d
          best = key
        }
      }
      // The open node's popover can be hovered too: with the pointer on it, it stays (so it can
      // be read with a magnifier, or the pointer simply rested there), unless the pointer is
      // squarely on another node, which then takes over as usual.
      if (now && !(best && bestD === 0))
        for (const pop of el.querySelectorAll<HTMLElement>('[data-pop]')) {
          const r = pop.getBoundingClientRect()
          if (
            p.x >= r.left &&
            p.x <= r.right &&
            p.y >= r.top &&
            p.y <= r.bottom
          )
            best = now
        }
      if (best !== now) setActive(best ? fromKey(best) : null)
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      if (p.seen) {
        p.vx += (e.clientX - p.x - p.vx) * 0.5
        p.vy += (e.clientY - p.y - p.vy) * 0.5
      }
      p.x = e.clientX
      p.y = e.clientY
      p.seen = true
      if (!raf) raf = requestAnimationFrame(pick)
    }
    // Where the cursor is even if it never moves: the browser reports it (pointerover) when
    // something appears under a resting cursor, as on first paint and when the nodes become
    // hoverable after the intro.
    const onOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      p.x = e.clientX
      p.y = e.clientY
      p.seen = true
      if (!raf) raf = requestAnimationFrame(pick)
    }
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      p.seen = false
      if (current.current) setActive(null)
    }
    repick.current = () => {
      if (!raf) raf = requestAnimationFrame(pick)
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerover', onOver)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerover', onOver)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [board, setActive])
}
