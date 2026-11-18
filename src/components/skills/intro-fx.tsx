'use client'

import { memo, useEffect, useRef, type CSSProperties } from 'react'
import type { Accent } from '@/content/profile'
import { ACCENT_STROKE } from '@/lib/accent'
import { cn } from '@/lib/cn'
import { hash } from './layout'
import type { MotionNode } from './gravity'

/** The lines of every area's figure. */
export const FigureLines = memo(function FigureLines({
  lines,
  nodes,
  w,
  h,
  arriveAt
}: {
  lines: { a: string; b: string; accent: Accent }[]
  nodes: Record<string, MotionNode>
  w: number
  h: number
  /** When each star has all but landed in the intro (ms, by id), or null once it has played. */
  arriveAt: Record<string, number> | null
}) {
  return lines.map((l) => {
    const A = nodes[l.a]
    const B = nodes[l.b]
    return (
      <line
        key={`${l.a}-${l.b}`}
        data-a={l.a}
        data-b={l.b}
        x1={(A.x / 100) * w}
        y1={(A.y / 100) * h}
        x2={(B.x / 100) * w}
        y2={(B.y / 100) * h}
        className={cn(
          'board-line transition-opacity duration-300',
          arriveAt !== null && 'intro-line',
          ACCENT_STROKE[l.accent]
        )}
        style={
          arriveAt !== null
            ? ({
                // A line catches on once both of its stars are there, give or take a moment.
                '--line-delay': `${Math.round(Math.max(arriveAt[l.a] ?? 0, arriveAt[l.b] ?? 0) + hash(`${l.a}|${l.b}`) * 90)}ms`
              } as CSSProperties)
            : undefined
        }
        strokeWidth={1.5}
      />
    )
  })
})

export type Spark = {
  id: string
  dx: number
  dy: number
  size: number
  tone: string
  speed: number
  wait: number
  rest: number
  twinkle: number
}

/** How many groups the settled dust floats and twinkles in: one layer each, not one per speck. */
export const DUST_GROUPS = 3

/**
 * Debris: sparks thrown out by the blast that stay on as faint, twinkling dust. During the blast
 * each speck flies its own way (drawn by IntroFx). Once settled they're plain dots in a few groups, and each group
 * floats and twinkles as one layer on the compositor: 32 specks each on their own layer, moved
 * from script every frame, were about 40% of the whole board's per-frame work.
 */
export const Dust = memo(function Dust({
  sparks,
  me
}: {
  sparks: Spark[]
  me: readonly [number, number]
}) {
  // Clipped to the board: a group drifts a few px past its edges (and a speck can land beyond
  // them on a short window), which made the page that much taller than the screen, enough for
  // a scrollbar to come and go with nothing to scroll to.
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-clip"
    >
      {Array.from({ length: DUST_GROUPS }, (_, g) => (
        <span
          key={g}
          aria-hidden
          className="dust-group pointer-events-none absolute inset-0"
          style={
            {
              // Each group drifts its own way and at its own pace, from where the blast left it:
              // no head start, so nothing moves at the moment it settles.
              '--float': `${11 + g * 3}s`,
              '--twinkle': `${2.6 + g * 1.1}s`,
              '--fx': `${[6, -5, 4][g % 3]}px`,
              '--fy': `${[5, 4, -6][g % 3]}px`
            } as CSSProperties
          }
        >
          {sparks.map(
            (sp, i) =>
              i % DUST_GROUPS === g && (
                <span
                  key={sp.id}
                  data-extra={i % 2 === 1 || undefined}
                  className="absolute rounded-full"
                  style={{
                    left: `calc(${me[0]}% + ${sp.dx}px)`,
                    top: `calc(${me[1]}% + ${sp.dy}px)`,
                    width: sp.size,
                    height: sp.size,
                    marginLeft: -sp.size / 2,
                    marginTop: -sp.size / 2,
                    background: `var(--spark-${sp.tone})`,
                    opacity: sp.rest
                  }}
                />
              )
          )}
        </span>
      ))}
    </span>
  )
})

export type Mote = {
  mx: number
  my: number
  size: number
  tone: string
  dur: number
  delay: number
}
export const NO_MOTES: Mote[] = []

/** A CSS cubic-bezier() timing function, for drawing what a CSS animation would have shown. */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, u: number) =>
    3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let lo = 0
    let hi = 1
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2
      if (at(x1, x2, mid) < x) lo = mid
      else hi = mid
    }
    return at(y1, y2, (lo + hi) / 2)
  }
}
export const SPARK_EASE = bezier(0.05, 0.75, 0.3, 1)
export const MOTE_EASE = bezier(0.6, 0, 1, 0.6)

/**
 * The blast's small pieces, drawn on one canvas while the intro plays: the specks that fall into
 * the core during the build-up, and the debris thrown out by the blast. As an element each they
 * were 48 layers and 48 animations, and the browser works out the style of every animated
 * element again on every frame; here they're 48 dots drawn into one layer. Each is drawn exactly
 * where its CSS animation had it, and when the intro is over the sparks are handed to Dust as
 * plain dots in the same spots.
 *
 * The clock is a CSS animation on the canvas itself (intro-clock), so the canvas waits while the
 * page loads, picks up where the core had got to and stays in step with everything else, all by
 * the same means as the rest of the intro.
 */
export const IntroFx = memo(function IntroFx({
  sparks,
  motes,
  me,
  ms,
  blast
}: {
  sparks: Spark[]
  motes: Mote[]
  me: readonly [number, number]
  ms: number
  blast: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    // Low-end devices (.lite) get every other spark, as the dust does.
    const lite = document.documentElement.classList.contains('lite')
    const css = getComputedStyle(cv)
    const tones = new Map<string, string>()
    const tone = (t: string) => {
      let c = tones.get(t)
      if (!c) tones.set(t, (c = css.getPropertyValue(`--spark-${t}`).trim()))
      return c
    }
    const flights = sparks.map((sp) => ({
      start: Math.round(blast + sp.wait),
      dur: Math.round(ms * sp.speed)
    }))
    const end = Math.max(0, ...flights.map((f) => f.start + f.dur)) + 34
    let w = 0
    let h = 0
    const dot = (x: number, y: number, r: number, c: string, o: number) => {
      if (o <= 0) return
      ctx.globalAlpha = o
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    const paint = (t: number) => {
      // Sharp up to 2x; past that a dot a few px wide looks the same, for far fewer pixels.
      const k = Math.min(2, window.devicePixelRatio || 1)
      ctx.setTransform(k, 0, 0, k, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const cx = (me[0] / 100) * w
      const cy = (me[1] / 100) * h
      sparks.forEach((sp, i) => {
        if (lite && i % 2 === 1) return
        const f = flights[i]
        const p = Math.min(1, Math.max(0, (t - f.start) / f.dur))
        const e = SPARK_EASE(p)
        // Bright as it flies, fading to its resting glow over the last stretch.
        const o =
          p < 0.55
            ? 1 - 0.1 * SPARK_EASE(p / 0.55)
            : 0.9 + (sp.rest - 0.9) * SPARK_EASE((p - 0.55) / 0.45)
        dot(
          cx + sp.dx * e,
          cy + sp.dy * e,
          (sp.size / 2) * (1.6 - 0.6 * e),
          tone(sp.tone),
          o
        )
      })
      for (const m of motes) {
        const p = (t - m.delay) / m.dur
        if (p < 0 || p >= 1) continue
        const e = MOTE_EASE(p)
        const o =
          p < 0.3
            ? 0.9 * MOTE_EASE(p / 0.3)
            : 0.9 * (1 - MOTE_EASE((p - 0.3) / 0.7))
        dot(
          cx + m.mx * (1 - e),
          cy + m.my * (1 - e),
          (m.size / 2) * (0.6 + 0.7 * e),
          tone(m.tone),
          o
        )
      }
    }
    // Where the intro has got to (ms). With no clock (reduced motion) everything is at rest.
    // Looked up once: asking for an element's animations makes the browser bring every style on
    // the page up to date first, which is no thing to do on each frame of the blast.
    const clock: Animation | undefined = cv.getAnimations()[0]
    const now = () => (clock ? Number(clock.currentTime ?? 0) : Infinity)
    let raf = 0
    let last = -1
    const frame = () => {
      raf = 0
      const t = now()
      if (t !== last) paint((last = t))
      // Once the last spark has landed there's nothing left to draw.
      if (t < end) raf = requestAnimationFrame(frame)
    }
    const fit = () => {
      const k = Math.min(2, window.devicePixelRatio || 1)
      w = cv.clientWidth
      h = cv.clientHeight
      cv.width = Math.round(w * k)
      cv.height = Math.round(h * k)
      last = -1
      if (raf) paint((last = now()))
      else frame()
    }
    const ro = new ResizeObserver(fit)
    ro.observe(cv)
    fit()
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [sparks, motes, me, ms, blast])
  return (
    <canvas
      ref={ref}
      aria-hidden
      className="intro-fx pointer-events-none absolute inset-0 size-full"
    />
  )
})
