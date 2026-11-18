'use client'

import {
  ArrowCounterClockwiseIcon,
  ArrowUpRightIcon,
  CaretRightIcon,
  PauseIcon,
  PlayIcon
} from '@phosphor-icons/react/ssr'
import Image from 'next/image'
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode
} from 'react'
import { Illustration } from '@/components/illustrations/registry'
import { RichText } from '@/components/site/rich-text'
import {
  bubbleWhen,
  PROFILE,
  storyPath,
  type Accent,
  type Project,
  type Satellite,
  type Skill,
  type WorkNode
} from '@/content/profile'
import type { Story } from '@/content/types'
import { StoryPanel } from '@/components/story/story-panel'
import {
  setMotionPaused,
  setPageCovered,
  useBodyLock,
  useFocusTrap,
  useMotionPaused,
  useReturnFocus,
  useSwipeToClose
} from '@/components/site/overlay'
import { ACCENT_BG, ACCENT_STROKE, ACCENT_TEXT } from '@/lib/accent'
import { cn } from '@/lib/cn'
import { discAccent } from './disc'
import { coreTimeAt, INTRO, INTRO_CAP, type Intro } from './intro'
import { LAYOUT, OFF_BOARD, type Layout } from './layouts'
import {
  AREAS,
  SPARK_TONES,
  IRI,
  BUBBLE_STYLE,
  type Star,
  type Bubble,
  type Active,
  layoutStars,
  figure,
  placeBubbles,
  around,
  layoutScale,
  nodeScales,
  spreadStars,
  lightFrom,
  lightVars,
  linksOf,
  hash,
  ME_ID,
  satId,
  starId,
  bubbleId
} from './layout'
import {
  REACH,
  STAR_TRAVEL,
  useBoardSize,
  useCursorGravity,
  useHoverIntent,
  useIntentHover,
  type MotionNode
} from './gravity'
import photo from '../../../public/profile-cutout.png'
import photoMask from '../../../public/profile-cutout-mask.png'

/*
 * The constellation: the whole page. Jackson's Me node sits at the center, his satellites (resume,
 * email, GitHub, press) orbiting it on faint lines. His work and projects float around him as
 * bubbles, each wearing its illustration, and his skills are stars in four areas at the edges, each area's
 * stars joined into a small figure.
 *
 * Lines are kept few: Me node to satellites, star to star within an area, and, only while something
 * is hovered, a star to the bubbles where it was used (or a bubble to its stars, or the press
 * satellite to the bubbles it covers). Nothing ties a bubble to the Me node: they're all his.
 *
 * Hover (or focus) anything and the dark ink popover explains it; the Me node's popover is the full
 * About, and stays open while the pointer moves into it so its links can be clicked. Clicking the Me
 * node does nothing (a tap opens it on touch screens).
 *
 * Nodes float gently on their own, and lean toward the cursor like it has gravity
 * (useCursorGravity); the hovered node never moves. One
 * requestAnimationFrame loop writes transforms and line ends straight to the DOM. Under reduced
 * motion nothing moves at all.
 *
 * From `lg` it fills the screen (Board); below that the same constellation is laid out vertically
 * (Column). The breakpoint is in rem, so a window zoomed in far enough (or a large default text
 * size) gets the Column too, which reflows down to 320px.
 *
 * Read without the picture (a screen reader, the Tab key) it's an ordinary page in a sensible
 * order: Jackson and his bio, a nav of his links, a list of work and projects, then his skills
 * under a heading for each area. What a popover shows on hover is each node's description
 * (aria-describedby), so it's read out with the node; the popover itself is hidden from
 * assistive tech as a duplicate. Popovers stay while the pointer is on them, and Escape closes
 * them.
 */

/* ---------- shared pieces ---------- */

/** The shapes of colour drifting behind the photo (globals.css, .sun-shape: one rule each). */
const SUN_SHAPES = [1, 2, 3, 4, 5, 6, 7]

/** The figure's outline, as a CSS mask: the light laid on the photo falls only on the figure. */
const FIGURE_MASK = {
  '--figure-mask': `url(${photoMask.src})`
} as CSSProperties

/**
 * Jackson's photo in its ring: cut out of its room and standing in front of polished chrome, lit
 * to belong there (globals.css, .portrait-figure and what's in it).
 */
function Portrait({ className, hit }: { className?: string; hit?: string }) {
  return (
    <span
      data-hit={hit}
      data-shape="circle"
      className={cn('sun relative isolate block rounded-full', className)}
    >
      {/* The light it gives off: the supernova's own light, still churning round it (globals.css). */}
      <span aria-hidden className="sun-corona">
        <span />
      </span>
      <span className="portrait-disc relative block size-full overflow-hidden rounded-full">
        {/* Shapes of the same light drift about the disc behind the figure, under a film of grain. */}
        <span aria-hidden className="sun-surface">
          {SUN_SHAPES.map((n) => (
            <i key={n} className="sun-shape" />
          ))}
        </span>
        <span aria-hidden className="sun-grain" />
        <span className="portrait-figure" style={FIGURE_MASK}>
          <span aria-hidden className="portrait-outline" />
          <Image
            src={photo}
            alt={`Portrait of ${PROFILE.name}`}
            fill
            priority
            sizes="200px"
            className="portrait-photo object-cover"
          />
          <span aria-hidden className="portrait-light" />
          <span aria-hidden className="portrait-rim" />
        </span>
      </span>
    </span>
  )
}

/** The lit photo: the supernova's light around its chrome rim (globals.css), no change in size. */
const LIT_RING = 'lit-light'

/** A bubble's disc with its illustration. */
function BubbleDisc({
  bubble,
  rem,
  lit,
  hit,
  art,
  className
}: {
  bubble: Bubble
  rem: number
  /** The illustration's width (rem); 78% of the disc unless given. */
  art?: number
  lit?: boolean
  hit?: string
  className?: string
}) {
  return (
    <span
      data-hit={hit}
      data-shape="circle"
      // Where its Story grows from and shrinks back into (components/story/story-panel.tsx).
      data-disc={bubble.slug}
      className={cn(
        'node-disc flex shrink-0 items-center justify-center rounded-full border-2 transition-[border-color,background-color] duration-200',
        className
      )}
      data-lit={lit || undefined}
      style={{
        // On the board the discs shrink with it (--node-k); anywhere else they're as given.
        width: `calc(${rem}rem * var(--node-k, 1))`,
        height: `calc(${rem}rem * var(--node-k, 1))`,
        ...discAccent(bubble.slug)
      }}
    >
      <Illustration
        name={bubble.slug}
        decorative
        className="h-auto"
        style={{ width: `calc(${art ?? rem * 0.78}rem * var(--node-k, 1))` }}
      />
    </span>
  )
}

/** A satellite's disc with its drawing. */
function SatelliteDisc({
  satellite,
  lit,
  hit,
  className,
  artClassName = 'w-[58%]'
}: {
  satellite: Satellite
  lit?: boolean
  hit?: string
  className?: string
  /** The illustration's width, as a class. */
  artClassName?: string
}) {
  return (
    <span
      data-hit={hit}
      data-shape="circle"
      className={cn(
        'node-disc flex items-center justify-center rounded-full border-2 transition-[border-color,background-color] duration-200',
        className
      )}
      data-lit={lit || undefined}
      style={discAccent(satellite.kind)}
    >
      <Illustration name={satellite.kind} decorative className={artClassName} />
    </span>
  )
}

/** The About, as it reads in the Me node's popover (and the column's panel): just the bio. */
function About() {
  return (
    <>
      <p className="text-lg font-semibold">{PROFILE.name}</p>
      <div className="mt-2 space-y-3 text-sm text-pretty text-foreground/85">
        {[...PROFILE.about.lead, ...PROFILE.about.more].map((para, i) => (
          <p key={i}>
            <RichText text={para} />
          </p>
        ))}
      </div>
    </>
  )
}

/** The popover's content for a star, a bubble or a satellite. */
function Explain({
  star,
  bubble,
  satellite,
  bubbles,
  stars
}: {
  star?: Star
  bubble?: Bubble
  satellite?: Satellite
  bubbles: Bubble[]
  stars: Star[]
}) {
  if (star) {
    const used = bubbles.filter((p) => star.projects.includes(p.slug))
    return (
      <>
        <p className="text-xs font-medium text-muted-foreground">{star.area}</p>
        <p className="mt-0.5 text-lg font-semibold">{star.name}</p>
        <p className="mt-2 text-sm text-pretty text-foreground/85">
          {star.explanation}
        </p>
        {used.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Used in{' '}
            <span className="font-semibold text-foreground">
              {used.map((p) => p.title).join(', ')}
            </span>
          </p>
        )}
      </>
    )
  }
  if (bubble) {
    const used = stars.filter((s) => s.projects.includes(bubble.slug))
    return (
      <>
        <p className="text-xs font-medium text-muted-foreground">
          {eyebrow(bubble, false)}
        </p>
        <p className="mt-0.5 text-lg font-semibold">{bubble.title}</p>
        <p className="mt-2 text-sm text-pretty text-foreground/85">
          {bubble.summary}
        </p>
        <p className="mt-3 text-xs font-semibold text-link">
          Click to read the story
        </p>
        {used.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Built with{' '}
            <span className="font-semibold text-foreground">
              {used.map((s) => s.name).join(', ')}
            </span>
          </p>
        )}
      </>
    )
  }
  if (satellite)
    return (
      <>
        {satellite.kind === 'press' && (
          <p className="text-xs font-medium text-muted-foreground">Press</p>
        )}
        <p className="mt-0.5 text-base font-semibold text-pretty">
          {satellite.title}
        </p>
        <p className="mt-1 text-sm text-foreground/85">{satellite.detail}</p>
      </>
    )
  return null
}

/** What a star's popover says, as one line of text (its description for screen readers). */
function starDesc(star: Star, bubbles: Bubble[]) {
  const used = bubbles.filter((p) => star.projects.includes(p.slug))
  return `${star.explanation}${
    used.length ? ` Used in ${used.map((p) => p.title).join(', ')}.` : ''
  }`
}

/** The same for a bubble. */
function bubbleDesc(bubble: Bubble, stars: Star[]) {
  const used = stars.filter((s) => s.projects.includes(bubble.slug))
  return `${bubble.kind === 'work' ? 'Work' : 'Project'}. ${bubble.summary}${
    used.length ? ` Built with ${used.map((s) => s.name).join(', ')}.` : ''
  } Opens the story.`
}

/** The popover's eyebrow for a bubble: work or project, and when (or the tagline, if no date). */
const eyebrow = (b: Bubble, withTagline: boolean) =>
  [
    b.kind === 'work' ? 'Work' : 'Project',
    withTagline && b.tagline,
    bubbleWhen(b)
  ]
    .filter(Boolean)
    .join(' · ')

/**
 * A bubble's own link: to its Story's address, so it works as a plain link too (a new tab, an
 * agent), while a click opens the Story in place over the constellation.
 */
function BubbleTarget({
  bubble,
  className,
  style,
  handlers,
  onOpen,
  lit,
  describedBy,
  children
}: {
  bubble: Bubble
  className: string
  style?: CSSProperties
  handlers: {
    onFocus: (e: React.FocusEvent<HTMLElement>) => void
    onBlur: () => void
  }
  onOpen: (slug: string) => void
  /** Lit: it stays bright while the rest of the board dims. */
  lit?: boolean
  /** The id of the text that describes it (what its popover shows). */
  describedBy?: string
  children: ReactNode
}) {
  return (
    <a
      href={storyPath(bubble.slug)}
      aria-haspopup="dialog"
      aria-describedby={describedBy}
      data-on={lit || undefined}
      {...handlers}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
          return
        e.preventDefault()
        onOpen(bubble.slug)
      }}
      className={className}
      style={style}
    >
      {children}
    </a>
  )
}

/* ---------- the board's pieces ---------- */

/*
 * Each kind of thing on the board is its own memoized piece, so hovering re-renders only what
 * actually changes (the node that lights up, the ones tied to it), not all of it. What dims while
 * something else is hovered is left to CSS (globals.css, .board-node and .board-line).
 */

/** A node's flight out of the core in the intro, as CSS variables (see Board's `fly`). */
type Fly = (
  x: number,
  y: number,
  id: string,
  px?: [number, number],
  /** A star: it flies at the stars' own, quicker pace (intro.stars). */
  star?: boolean
) => CSSProperties
const NO_FLIGHT: CSSProperties = {}

type Open = (a: NonNullable<Active>) => void

/** The lines of every area's figure. */
const FigureLines = memo(function FigureLines({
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

type Spark = {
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
const DUST_GROUPS = 3

/**
 * Debris: sparks thrown out by the blast that stay on as faint, twinkling dust. During the blast
 * each speck flies its own way (drawn by IntroFx). Once settled they're plain dots in a few groups, and each group
 * floats and twinkles as one layer on the compositor: 32 specks each on their own layer, moved
 * from script every frame, were about 40% of the whole board's per-frame work.
 */
const Dust = memo(function Dust({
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

type Mote = {
  mx: number
  my: number
  size: number
  tone: string
  dur: number
  delay: number
}
const NO_MOTES: Mote[] = []

/** A CSS cubic-bezier() timing function, for drawing what a CSS animation would have shown. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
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
const SPARK_EASE = bezier(0.05, 0.75, 0.3, 1)
const MOTE_EASE = bezier(0.6, 0, 1, 0.6)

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
const IntroFx = memo(function IntroFx({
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

/** A bubble on the board: its disc, title, tagline and dates, linking to its Story. */
const BubbleNode = memo(function BubbleNode({
  bubble: b,
  lx,
  ly,
  lit,
  live,
  fly,
  open,
  close,
  onOpen,
  desc
}: {
  bubble: Bubble
  /** Which way the photo's light reaches it (lightFrom). */
  lx: number
  ly: number
  lit: boolean
  live: boolean
  fly: Fly
  open: Open
  close: () => void
  onOpen: (slug: string) => void
  /** What its popover says, for screen readers. */
  desc: string
}) {
  const style = BUBBLE_STYLE[b.size]
  const descId = useId()
  // The pointer is handled by useIntentHover; these keep the keyboard working. Only focus that
  // came from the keyboard opens the popover: focus handed back by a closing Story after a
  // click shouldn't leave one hanging there.
  const handlers = useMemo(
    () => ({
      onFocus: (e: React.FocusEvent<HTMLElement>) => {
        if (e.currentTarget.matches(':focus-visible'))
          open({ kind: 'project', id: b.slug })
      },
      onBlur: close
    }),
    [open, close, b.slug]
  )
  const flight = useMemo(() => fly(b.x, b.y, b.slug), [fly, b.x, b.y, b.slug])
  return (
    <li
      className="absolute z-10"
      style={{
        left: `${b.x}%`,
        top: `${b.y}%`,
        ...lightVars(lx, ly),
        // Put the disc's center (inside 0.5rem of padding) on the bubble's point.
        translate: `-50% calc(-${style.disc / 2}rem * var(--node-k, 1) - 0.5rem)`
      }}
    >
      <div
        data-node={bubbleId(b.slug)}
        className="will-change-transform"
        // The disc shrinks with the board; the words under it keep their size (--text-k).
        style={{ fontSize: 'calc(1rem * var(--text-k, 1))' }}
      >
        <BubbleTarget
          bubble={b}
          handlers={handlers}
          onOpen={onOpen}
          lit={lit}
          describedBy={descId}
          className={cn(
            live && 'intro-piece',
            'board-node group flex flex-col items-center rounded-xl p-2 focus-ring transition-opacity duration-300'
          )}
          style={flight}
        >
          <BubbleDisc
            bubble={b}
            rem={style.disc}
            art={style.art}
            lit={lit}
            hit={`project:${b.slug}`}
          />
          <span
            data-hit={`project:${b.slug}`}
            className={cn(
              'mt-2 font-semibold whitespace-nowrap',
              style.label,
              lit && 'lit-text'
            )}
          >
            {b.title}
          </span>
          <span
            data-hit={`project:${b.slug}`}
            className="max-w-[12.5em] text-center text-[0.8125em] leading-snug text-muted-foreground"
          >
            {b.tagline}
          </span>
          {bubbleWhen(b) && (
            <span
              data-hit={`project:${b.slug}`}
              className="mt-0.5 text-[0.8125em] leading-snug font-medium text-muted-foreground"
            >
              {bubbleWhen(b)}
            </span>
          )}
        </BubbleTarget>
        <span id={descId} hidden>
          {desc}
        </span>
      </div>
    </li>
  )
})

/** A star on the board: its dot and its skill's name. */
const StarNode = memo(function StarNode({
  star: s,
  lit,
  live,
  fly,
  open,
  close,
  desc
}: {
  star: Star
  lit: boolean
  live: boolean
  fly: Fly
  open: Open
  close: () => void
  /** What its popover says, for screen readers. */
  desc: string
}) {
  const descId = useId()
  const flight = useMemo(
    () => fly(s.x, s.y, s.name, undefined, true),
    [fly, s.x, s.y, s.name]
  )
  return (
    <li
      className="absolute"
      style={{
        left: `${s.x}%`,
        top: `${s.y}%`,
        // Put the dot (0.75rem, inside 0.25rem of padding) exactly on the star.
        translate: s.above ? '-50% calc(-100% + 0.625rem)' : '-50% -0.625rem'
      }}
    >
      <div data-node={starId(s.name)} className="will-change-transform">
        <button
          type="button"
          onFocus={() => open({ kind: 'skill', id: s.name })}
          onBlur={close}
          onClick={() => open({ kind: 'skill', id: s.name })}
          // Nothing to press: it shows what the skill is, which is its description.
          aria-describedby={descId}
          data-on={lit || undefined}
          className={cn(
            live && 'intro-piece',
            'board-node group relative flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 focus-ring transition-opacity duration-300',
            s.above ? 'flex-col-reverse' : 'flex-col'
          )}
          style={flight}
        >
          <span
            data-hit={`skill:${s.name}`}
            data-shape="circle"
            className={cn(
              'size-3 rounded-full border-2 border-foreground transition-[background-color,border-color] duration-200',
              lit ? 'star-lit' : ACCENT_BG[AREAS[s.area].accent]
            )}
          />
          <span
            data-hit={`skill:${s.name}`}
            className={cn(
              'leading-tight font-medium whitespace-nowrap',
              lit
                ? 'lit-text font-semibold'
                : 'text-muted-foreground group-hover:text-foreground'
            )}
            // Never smaller than its usual size, however small the board.
            style={{ fontSize: 'calc(0.875rem * var(--text-k, 1))' }}
          >
            {s.name}
          </span>
        </button>
        <span id={descId} hidden>
          {desc}
        </span>
      </div>
    </li>
  )
})

/** A satellite's name for screen readers: what it is, its detail, and that it leaves the page. */
const satelliteLabel = (s: Satellite) =>
  `${s.kind === 'press' ? `Press: ${s.title}, ${s.detail}` : `${s.title}: ${s.detail}`}${
    s.kind !== 'email' ? ' (opens in a new tab)' : ''
  }`

/** A satellite on the board, orbiting the Me node. */
const SatelliteNode = memo(function SatelliteNode({
  satellite: s,
  x,
  y,
  ox,
  oy,
  lx,
  ly,
  isActive,
  live,
  fly,
  open,
  close
}: {
  satellite: Satellite
  /** Which way the photo's light reaches it (lightFrom). */
  lx: number
  ly: number
  /** Its spot (% of the board), and its offset from the photo (px). */
  x: number
  y: number
  ox: number
  oy: number
  isActive: boolean
  live: boolean
  fly: Fly
  open: Open
  close: () => void
}) {
  const flight = useMemo(
    () => fly(x, y, s.kind, [ox, oy]),
    [fly, x, y, s.kind, ox, oy]
  )
  return (
    <li
      className="absolute z-10"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        ...lightVars(lx, ly),
        // Put the disc's center (inside 0.25rem of padding) on the satellite's point.
        translate: '-50% calc(-1.8rem * var(--node-k, 1) - 0.25rem)'
      }}
    >
      <div data-node={satId(s.kind)} className="will-change-transform">
        <a
          href={s.href}
          data-sat={s.kind}
          {...(s.kind !== 'email'
            ? { target: '_blank', rel: 'noopener noreferrer' }
            : {})}
          onFocus={() => open({ kind: 'satellite', id: s.kind })}
          onBlur={close}
          aria-label={satelliteLabel(s)}
          data-on={isActive || undefined}
          className={cn(
            live && 'intro-piece',
            'board-node group relative flex flex-col items-center rounded-lg p-1 focus-ring transition-opacity duration-300'
          )}
          style={flight}
        >
          {/* It opens somewhere else: an arrow off the disc's top right says so while it's lit
              (globals.css, .sat-arrow). Inside the link, so it moves with the node. */}
          {s.kind !== 'email' && (
            <ArrowUpRightIcon weight="bold" aria-hidden className="sat-arrow" />
          )}
          <SatelliteDisc
            satellite={s}
            lit={isActive}
            hit={`satellite:${s.kind}`}
            className="size-[calc(3.6rem*var(--node-k,1))]"
            artClassName="w-[calc(2.3rem*var(--node-k,1))]"
          />
          <span
            data-hit={`satellite:${s.kind}`}
            className={cn(
              'mt-1 leading-[1.34] font-semibold',
              isActive && 'lit-text'
            )}
            style={{ fontSize: 'calc(0.8125rem * var(--text-k, 1))' }}
          >
            {s.label}
          </span>
        </a>
      </div>
    </li>
  )
})

/** The Me node. Clicking does nothing; a tap opens the About on touch screens. */
const MeNode = memo(function MeNode({
  me,
  meOpen,
  live,
  open,
  close
}: {
  me: readonly [number, number]
  meOpen: boolean
  live: boolean
  open: Open
  close: () => void
}) {
  return (
    <div
      className="absolute z-20"
      style={{
        left: `${me[0]}%`,
        top: `${me[1]}%`,
        translate: '-50% calc(-5.25rem * var(--node-k, 1))'
      }}
    >
      <div data-node={ME_ID} className="will-change-transform">
        <div
          role="button"
          tabIndex={0}
          aria-expanded={meOpen}
          aria-describedby="me-about"
          onFocus={() => open({ kind: 'me' })}
          onBlur={close}
          // A button answers to Enter and Space: they show and hide the bio.
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return
            e.preventDefault()
            if (meOpen) close()
            else open({ kind: 'me' })
          }}
          onPointerUp={(e) => {
            if (e.pointerType !== 'mouse')
              if (meOpen) close()
              else open({ kind: 'me' })
          }}
          className={cn(
            live && 'intro-me',
            'flex w-max cursor-default flex-col items-center rounded-2xl pb-2 text-center focus-ring'
          )}
          // The intro grows it from the photo's centre.
          style={{ transformOrigin: '50% calc(5.25rem * var(--node-k, 1))' }}
        >
          <Portrait
            hit="me"
            className={cn(
              'size-[calc(10.5rem*var(--node-k,1))]',
              meOpen && LIT_RING
            )}
          />
          <p
            data-hit="me"
            className="mt-[calc(1rem*var(--node-k,1))] leading-[1.34] font-semibold tracking-tight whitespace-nowrap"
            // The photo shrinks with the board; the name only a little, and the role not at all.
            style={{ fontSize: 'calc(1.5rem * var(--name-k, 1))' }}
          >
            {PROFILE.name}
          </p>
          <p
            data-hit="me"
            className="mt-1 leading-[1.43] whitespace-nowrap text-muted-foreground"
            style={{ fontSize: 'calc(0.9375rem * var(--text-k, 1))' }}
          >
            {PROFILE.role} · {PROFILE.location.split(',')[0]}
          </p>
        </div>

        {/* The bio, always in the markup; shown only while the Me node itself is hovered. */}
        <div
          id="me-about"
          role="tooltip"
          // While it's showing, the pointer can rest on it (useIntentHover).
          data-pop={meOpen || undefined}
          className={cn(
            'dark ink-pop pointer-events-none absolute top-full left-1/2 w-[34rem] -translate-x-1/2 rounded-lg bg-background p-5 text-foreground shadow-pop transition-[opacity,translate] duration-200 motion-reduce:transition-none',
            meOpen ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
          )}
        >
          <About />
        </div>
      </div>
    </div>
  )
})

/* ---------- the constellation ---------- */

/** The bubble a Story's address names: /projects/<slug> or /work/<slug>. */
const slugAt = (path: string) =>
  path.match(/^\/(?:projects|work)\/([\w-]+)\/?$/)?.[1] ?? null

type OpenStory = {
  /**
   * Which opening this is. Each one gets a panel of its own: a Story asked for again while it's
   * still on its way out (Back, then Forward) starts fresh, and doesn't pick up the half-closed
   * panel where it was left.
   */
  id: number
  slug: string
  instant: boolean
  closing: boolean
  /** Reached with the panel's own previous/next: it swaps in place, with no growing out. */
  stepped?: 'prev' | 'next'
}

/** An angle as 0…360 clockwise from the right, however it was written (-145 and 215 are one place). */
const turn = (deg: number) => ((deg % 360) + 360) % 360

/**
 * Where an angle falls on the way round the board for the keyboard: 0 at nine o'clock, growing
 * clockwise. Tab goes round each ring of nodes the way the eye does, starting at the upper left
 * (where reading starts) and ending at the lower left.
 */
const clock = (deg: number) => turn(deg - 180)

/** From `lg` up the board shows; below it, the column. */
const WIDE = '(min-width: 64rem)'
const onWideChange = (cb: () => void) => {
  const mq = window.matchMedia(WIDE)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

/**
 * Keeps only the layout this screen shows. The server sends both the board and the column (it
 * can't know the screen, and CSS hides the other one, so nothing flashes and the page reads the
 * same without JavaScript). In the browser, the one that isn't showing is never brought to life:
 * its server markup is left alone while the page hydrates, then dropped, so a phone doesn't carry
 * the whole board (or a laptop the column) in the page and in every render. If the window later
 * crosses the breakpoint, the other layout is built then, and both stay from there on.
 *
 * `children` is told whether its layout is arriving late like that (true) or was there from the
 * start (false).
 */
function OneLayout({
  wide,
  inert,
  children
}: {
  wide: boolean
  /** Out of reach while something covers the page. */
  inert: boolean
  children: (late: boolean) => ReactNode
}) {
  // Whether this layout was the hidden one when the page loaded (always false on the server).
  const [skipped] = useState(
    () =>
      typeof window !== 'undefined' && window.matchMedia(WIDE).matches !== wide
  )
  // null on the server and while hydrating; then whether the screen shows this layout.
  const fits = useSyncExternalStore<boolean | null>(
    onWideChange,
    () => window.matchMedia(WIDE).matches === wide,
    () => null
  )
  const [kept, setKept] = useState(false)
  if (fits && !kept) setKept(true)

  if (fits === null)
    return skipped ? (
      // Hydrating the hidden layout: claim the server's markup as is, without rendering into it.
      <div
        className="contents"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: '' }}
      />
    ) : (
      <div className="contents" inert={inert}>
        {children(false)}
      </div>
    )
  return fits || kept ? (
    <div className="contents" inert={inert}>
      {children(skipped)}
    </div>
  ) : null
}

export function Constellation({
  skills,
  projects,
  work,
  satellites,
  stories,
  initialStory
}: {
  skills: Skill[]
  projects: Project[]
  work: WorkNode[]
  satellites: Satellite[]
  /** Every Story that has been written, by bubble slug. */
  stories: Record<string, Story>
  /** The Story the address opened (/projects/<slug>, /work/<slug>): open from the start, no intro. */
  initialStory?: string
}) {
  const layout = LAYOUT
  // The replay button plays the intro again by remounting the board.
  const [replays, setReplays] = useState(0)
  const stars = useMemo(() => layoutStars(layout, skills), [layout, skills])
  const bubbles = useMemo(
    () =>
      placeBubbles(layout, [
        ...work.map((w) => ({ ...w, kind: 'work' as const })),
        ...projects
          .filter((p) => !OFF_BOARD.includes(p.slug))
          .map((p) => ({ ...p, kind: 'project' as const }))
      ]),
    [layout, projects, work]
  )

  // The open Story, and whether this page put its address in the history (so closing can go Back).
  const [story, setStory] = useState<OpenStory | null>(
    initialStory
      ? { id: 0, slug: initialStory, instant: true, closing: false }
      : null
  )
  const opened = useRef(0)
  const pushed = useRef(false)
  const openStory = useCallback((slug: string) => {
    if (window.location.pathname !== storyPath(slug)) {
      window.history.pushState(null, '', storyPath(slug))
      pushed.current = true
    }
    setStory({ id: ++opened.current, slug, instant: false, closing: false })
  }, [])
  const closeStory = useCallback(
    () => setStory((s) => s && { ...s, closing: true }),
    []
  )
  // The panel's previous and next: the Story changes where it is, taking over the address
  // (replaced, not added to the history, so closing still goes back to the page in one step).
  const stepStory = useCallback((slug: string, dir: 'prev' | 'next') => {
    window.history.replaceState(null, '', storyPath(slug))
    setStory({
      id: ++opened.current,
      slug,
      instant: true,
      closing: false,
      stepped: dir
    })
  }, [])
  // Whether Stories fill the window (from `lg`); kept here so it holds from one Story to the next.
  const still = useMotionPaused()
  const [storyFull, setStoryFull] = useState(false)
  const toggleStoryFull = useCallback(() => setStoryFull((f) => !f), [])
  // Stories in the page's own order (by time), for previous and next.
  // Previous and next follow what the viewer is looking at. On the board the bubbles sit round
  // the photo, so the Stories go round it too: next is the bubble clockwise, previous the one
  // counterclockwise, and it never runs out. In the column they're a list, so the Stories go down
  // it and stop at its ends. (Until the page knows the screen, the list's order.)
  const onBoard = useSyncExternalStore<boolean | null>(
    onWideChange,
    () => window.matchMedia(WIDE).matches,
    () => null
  )
  const storyOrder = useMemo(
    () =>
      [...bubbles].sort((a, b) =>
        onBoard ? turn(a.deg) - turn(b.deg) : rank(a.slug) - rank(b.slug)
      ),
    [bubbles, onBoard]
  )
  const storyClosed = useCallback(() => {
    // Focus goes back to the bubble the Story shrank into (the one showing: the board's or the
    // column's), so the keyboard carries on from where the Story was, not the top of the page.
    const slug = slugAt(window.location.pathname)
    setStory((s) => {
      const at = slug ?? s?.slug
      const link =
        at &&
        [
          ...document.querySelectorAll<HTMLElement>(
            `a[href="${storyPath(at)}"][aria-haspopup]`
          )
        ].find((a) => a.getClientRects().length > 0)
      if (link) queueMicrotask(() => link.focus({ preventScroll: true }))
      return null
    })
    if (!slugAt(window.location.pathname)) return
    if (pushed.current) {
      pushed.current = false
      window.history.back()
    } else window.history.replaceState(null, '', '/')
  }, [])
  // Back and Forward open and close Stories too.
  useEffect(() => {
    const onPop = () => {
      const slug = slugAt(window.location.pathname)
      pushed.current = false
      const id = ++opened.current
      setStory((s) =>
        slug
          ? // Already open (and staying): nothing to do. One that's closing is opened again.
            s?.slug === slug && !s.closing
            ? s
            : { id, slug, instant: false, closing: false }
          : s && { ...s, closing: true }
      )
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const storyBubble = story && bubbles.find((b) => b.slug === story.slug)
  const storySlug = story?.slug
  const storyAt = storyOrder.findIndex((b) => b.slug === storySlug)
  const storyStep = (by: 1 | -1) => {
    const n = storyOrder.length
    if (storyAt < 0 || n < 2) return null
    const to = storyAt + by
    if (onBoard) return storyOrder[(to + n) % n]
    return storyOrder[to] ?? null
  }
  const storyPrev = storyStep(-1)
  const storyNext = storyStep(1)
  const storySkills = useMemo(
    () => skills.filter((s) => storySlug && s.projects.includes(storySlug)),
    [skills, storySlug]
  )
  // While a Story is open the page behind it holds still (overlay.ts); it starts moving again as
  // the Story begins to close, so the panel lands on a bubble that's already drifting.
  const covering = Boolean(story && storyBubble && !story.closing)
  useLayoutEffect(() => {
    setPageCovered(covering)
    return () => setPageCovered(false)
  }, [covering])
  useEffect(() => {
    if (!storyBubble) return
    document.title = `${storyBubble.title} · ${PROFILE.name}`
    return () => {
      // Back to the home page's title (layout.tsx), even when the page loaded on a Story.
      document.title = `${PROFILE.name} · ${PROFILE.role}`
    }
  }, [storyBubble])

  return (
    <>
      {/* While a Story is open the page behind it is inert: out of reach of the Tab key and of
          screen readers, like the modal dialog it is. */}
      <OneLayout wide inert={covering}>
        {(late) => (
          <Board
            key={replays}
            run={replays}
            layout={layout}
            intro={INTRO}
            // Settled from the start when the page opened on a Story, or when the board first
            // appears because a narrow window was widened: the supernova is for arriving.
            skipIntro={(late || Boolean(initialStory)) && replays === 0}
            stars={stars}
            bubbles={bubbles}
            satellites={satellites}
            onOpenStory={openStory}
          />
        )}
      </OneLayout>

      <OneLayout wide={false} inert={covering}>
        {() => (
          <Column
            stars={stars}
            bubbles={bubbles}
            satellites={satellites}
            onOpenStory={openStory}
          />
        )}
      </OneLayout>

      {story && storyBubble && (
        <StoryPanel
          key={story.id}
          bubble={storyBubble}
          story={stories[story.slug] ?? null}
          skills={storySkills}
          instant={story.instant}
          stepped={story.stepped}
          closing={story.closing}
          full={storyFull}
          onToggleFull={toggleStoryFull}
          prev={storyPrev}
          next={storyNext}
          onStep={stepStory}
          onRequestClose={closeStory}
          onClosed={storyClosed}
        />
      )}

      {/* These two come in the order they sit, left to right, so Tab crosses them that way. */}
      {/* Pause the page's ambient motion (overlay.ts): beside the other round buttons. Not shown
          under reduced motion, where none of it runs to begin with, nor below `lg`, where the page
          is a plain column with nothing to pause. */}
      <button
        type="button"
        onClick={() => setMotionPaused(!still)}
        aria-label="Pause background motion"
        aria-pressed={still}
        title={still ? 'Resume motion' : 'Pause motion'}
        className={cn(
          'intro-chrome chrome-rim round-btn fixed right-[4.25rem] bottom-4 z-40 hidden size-10 items-center justify-center rounded-full border-2 text-foreground shadow-card-hover focus-ring motion-reduce:hidden! lg:flex',
          INTRO.ms > 0 && 'lg:right-[7.25rem]'
        )}
      >
        {still ? (
          <PlayIcon weight="fill" className="size-4" aria-hidden />
        ) : (
          <PauseIcon weight="fill" className="size-4" aria-hidden />
        )}
      </button>

      {/* Replay the supernova: beside the light/dark switch, on the full-screen board only. */}
      {INTRO.ms > 0 && (
        <button
          type="button"
          onClick={() => setReplays((n) => n + 1)}
          aria-label="Replay the opening animation"
          title="Replay"
          // Under reduced motion there's no animation to replay, so no button either.
          className="intro-chrome chrome-rim round-btn fixed right-[4.25rem] bottom-4 z-40 hidden size-10 items-center justify-center rounded-full border-2 text-foreground shadow-card-hover focus-ring motion-reduce:hidden! lg:flex"
        >
          <ArrowCounterClockwiseIcon
            weight="bold"
            className="size-4"
            aria-hidden
          />
        </button>
      )}
    </>
  )
}

/**
 * The constellation from `lg` up: one screen, Me node at the center. Memoized (as is Column): a
 * Story opening or closing over it changes nothing in it, so it isn't rendered again for that.
 */
const Board = memo(function Board({
  layout,
  intro,
  run,
  skipIntro,
  stars: scattered,
  bubbles: placed,
  satellites,
  onOpenStory
}: {
  layout: Layout
  intro: Intro
  /** Which playing of the intro this is (0 the first, then one more for each replay). */
  run: number
  /** Start settled, as if the intro had played (a Story opened from its address). */
  skipIntro: boolean
  stars: Star[]
  bubbles: Bubble[]
  satellites: Satellite[]
  onOpenStory: (slug: string) => void
}) {
  const [active, setActive] = useState<Active>(null)
  const { open, close } = useHoverIntent(setActive)

  const board = useRef<HTMLDivElement>(null)
  const size = useBoardSize(board)
  const ME = layout.me
  // One scale for the layout's distances, from the board's size; the discs and the text each
  // take their own share of it (nodeScales), so a small board shrinks discs before words.
  // Worked out as if text were its usual 16px (a larger text size is a smaller board, in effect);
  // `reach` is the same scale in real px, for the distances, and `disc` likewise for the discs.
  const scale = layoutScale(layout, size.w / size.rem, size.h / size.rem)
  const scales = nodeScales(scale)
  const reach = scale * size.rem
  const disc = scales.disc * size.rem
  const { stars, hubs } = useMemo(
    () =>
      spreadStars(layout, scattered, size.w, size.h, scales.text * size.rem),
    [layout, scattered, size.w, size.h, scales.text, size.rem]
  )
  const boardSize = useMemo<[number, number]>(
    () => (size.w ? [size.w, size.h] : layout.reference),
    [size.w, size.h, layout.reference]
  )
  const bubbles = useMemo(
    () =>
      placed.map((b) => {
        const [x, y] = around(layout, b.r, b.deg, reach, boardSize)
        return { ...b, x, y }
      }),
    [placed, layout, reach, boardSize]
  )
  const linked = useMemo(
    () => linksOf(active, stars, satellites),
    [active, stars, satellites]
  )
  const activeStar =
    active?.kind === 'skill'
      ? stars.find((s) => s.name === active.id)
      : undefined
  const activeBubble =
    active?.kind === 'project'
      ? bubbles.find((p) => p.slug === active.id)
      : undefined
  const activeSat =
    active?.kind === 'satellite'
      ? satellites.find((s) => s.kind === active.id)
      : undefined
  const meOpen = active?.kind === 'me'

  // The intro plays once. After it's over every intro class and effect is dropped, so nothing
  // (resizing across the breakpoint, a re-render) can ever replay it.
  // The moment it blows: after the build-up and the core's brief collapse.
  const blast = intro.buildup + intro.kick
  // The cracks that split the core during the build-up: none at first, then more and more, each
  // a jagged line from near the centre to the rim.
  const cracks = useMemo(() => {
    const n = 16
    return Array.from({ length: n }, (_, i) => {
      const r = (k: string) => hash(`crack${i}/${k}`)
      const deg = r('a') * 360
      const t = (deg * Math.PI) / 180
      // Jagged: four hops outward, each knocked off line.
      let rad = 4 + r('r0') * 14
      let ang = t
      const pts: string[] = []
      for (let step = 0; step <= 4; step++) {
        pts.push(
          `${(50 + Math.sin(ang) * rad).toFixed(1)} ${(50 - Math.cos(ang) * rad).toFixed(1)}`
        )
        rad +=
          ((52 - rad) / (4 - Math.min(step, 3))) * (0.7 + r(`s${step}`) * 0.3)
        ang = t + (r(`j${step}`) - 0.5) * 0.5
      }
      // Sparse early, a flurry at the end: the √ crowds the later ones together.
      const at = Math.round(
        intro.buildup * (0.2 + 0.78 * Math.sqrt(i / (n - 1))) +
          (r('w') - 0.5) * 40
      )
      return {
        deg: Math.round(deg),
        path: `M${pts.join('L')}`,
        at,
        width: +(1 + r('w2') ** 2 * 2.5).toFixed(1),
        color: IRI[Math.floor(r('c') * IRI.length)]
      }
    })
  }, [intro.buildup])
  // Light breaking out through the cracks: beams that fire out of the core at random angles, race
  // far out and vanish, then fire again on their own uneven beat. None at first, then more and
  // more often, until the blast.
  const beams = useMemo(() => {
    const n = 36
    return Array.from({ length: n }, (_, i) => {
      const r = (k: string) => hash(`beam${i}/${k}`)
      return {
        // Some fire straight out of a crack, the rest anywhere.
        deg: Math.round(
          i < cracks.length && r('x') < 0.6
            ? cracks[i].deg + (r('a') - 0.5) * 12
            : r('a') * 360
        ),
        at: Math.round(intro.buildup * (0.25 + 0.75 * Math.sqrt(r('w')))),
        // One firing is the first part of this; the rest is dark, so each beam is sporadic.
        cycle: Math.round(160 + r('t') ** 1.5 * 520),
        width: +(1.2 + r('b') ** 3 * 4).toFixed(1),
        length: Math.round(50 + r('h') ** 2 * 240),
        reach: Math.round(160 + r('d') * 520),
        color: IRI[Math.floor(r('c') * IRI.length)]
      }
    })
  }, [cracks, intro.buildup])
  const introTotal =
    blast + intro.spread + intro.ms * (1.1 + 0.35 * intro.chaos) + 394
  // Hover comes back as soon as the nodes are out on the board (mostly flown, still settling), long
  // before the rest of the intro is done.
  const readyAt = blast + intro.spread * 0.5 + intro.ms * 0.4
  const [played, setPlayed] = useState(skipIntro)
  const [ready, setReady] = useState(skipIntro || readyAt <= 0)
  const live = !played

  // The intro doubles as the loader. Until what it shows has loaded (your photo, the fonts), the
  // board waits: only a small core shows, churning softly, with everything else held at its first
  // frame (globals.css, .intro-wait). The wait is ended by a small inline script in the page's
  // <head> (intro.ts, INTRO_START_SCRIPT), not from here: the supernova is CSS, so it starts
  // without waiting for this code to arrive, and can't be held up by a slow or failed script.
  // This only finds out when it started and falls in step: its timers, and what's hoverable when.
  const [waiting, setWaiting] = useState(!skipIntro)
  // How far into the intro it is when the board falls in step with it (ms).
  const startAt = useRef(0)
  useEffect(() => {
    if (!waiting) return
    let timer = 0
    // Not on an animation frame: a tab opened in the background never gets one, and would wait
    // for ever.
    const fall = (t: number) => {
      startAt.current = Math.max(0, Math.round(t))
      timer = window.setTimeout(() => setWaiting(false), 0)
    }
    // The first time, the inline script starts it: fall in with wherever it has got to.
    const sync = () => {
      const s = window.__intro
      if (s) fall(s.t + performance.now() - s.at)
    }
    // A replay (or a page that somehow has no inline script): start it from here, carrying on from
    // the size the core has swelled to.
    const start = () => {
      document.documentElement.classList.add('intro-go')
      const core = board.current?.querySelector<HTMLElement>('.intro-core')
      const size = core ? parseFloat(getComputedStyle(core).scale) || 0 : 0
      fall(coreTimeAt(size) * (intro.buildup + intro.kick + 450))
    }
    if (run > 0) {
      start()
      return () => window.clearTimeout(timer)
    }
    if (window.__intro) sync()
    else document.addEventListener('intro-go', sync, { once: true })
    // If the script never spoke, don't wait on it past its own cap.
    const cap = window.setTimeout(
      () => {
        if (!window.__intro) start()
      },
      Math.max(0, INTRO_CAP + 250 - performance.now())
    )
    return () => {
      document.removeEventListener('intro-go', sync)
      window.clearTimeout(cap)
      window.clearTimeout(timer)
    }
  }, [waiting, run, intro.buildup, intro.kick])
  // The wait is over: every intro animation (on the board, and the page's controls) jumps to where
  // the core had got to, and the timers start from there too.
  useLayoutEffect(() => {
    if (waiting) return
    const el = board.current
    const t = startAt.current
    if (el && t > 0)
      for (const a of document.getAnimations()) {
        const target = (a.effect as KeyframeEffect | null)?.target
        if (
          a instanceof CSSAnimation &&
          target &&
          (el.contains(target) || target.classList.contains('intro-chrome'))
        )
          a.currentTime = t
      }
    const timers = [
      window.setTimeout(() => setReady(true), Math.max(0, readyAt - t)),
      window.setTimeout(() => setPlayed(true), Math.max(0, introTotal - t))
    ]
    return () => timers.forEach((x) => window.clearTimeout(x))
  }, [waiting, readyAt, introTotal])
  const on = (cls: string) => (live ? cls : '')

  // The order things come in the page, which is the order Tab reaches them and a screen reader
  // reads them. It follows the layout, not the data: you at the centre first, then each ring
  // outward (the links round you, then the work round them), each gone round clockwise from the
  // upper left, then the constellations, also clockwise from the upper left. Inside one, the stars
  // keep their own order, which is the order its lines join them in.
  const tabSatellites = useMemo(
    () =>
      [...satellites].sort(
        (a, b) =>
          clock(layout.satellites[a.kind].deg) -
          clock(layout.satellites[b.kind].deg)
      ),
    [satellites, layout]
  )
  const tabBubbles = useMemo(
    () => [...bubbles].sort((a, b) => clock(a.deg) - clock(b.deg)),
    [bubbles]
  )
  const tabHubs = useMemo(() => {
    const at = ([x, y]: readonly [number, number]) =>
      clock(
        (Math.atan2((y - ME[1]) * boardSize[1], (x - ME[0]) * boardSize[0]) *
          180) /
          Math.PI
      )
    return (
      Object.entries(hubs) as [Skill['area'], readonly [number, number]][]
    ).sort((a, b) => at(a[1]) - at(b[1]))
  }, [hubs, ME, boardSize])

  // The intro: each node is thrown out from the Me node (by `burst`), nearer ones first, and with
  // `chaos` each one goes its own way: its own speed and start, a spin, a curve off the straight
  // line, and a different size at the start. Seeded by the node's id,
  // so it's the same on the server and in the browser.
  const delayAt = useCallback(
    (x: number, y: number) =>
      Math.round(
        (Math.hypot((x - ME[0]) * 1.6, y - ME[1]) / Math.hypot(50 * 1.6, 50)) *
          intro.spread
      ),
    [ME, intro.spread]
  )
  // `px` gives a satellite's offset from the photo in px, which (unlike its % spot) is known
  // before the board is measured, so its flight never changes mid-air.
  const fly: Fly = useCallback(
    (x, y, id, px, star) => {
      if (!live) return NO_FLIGHT
      const c = intro.chaos
      const r = (k: string) => hash(`${id}/${k}`) - 0.5 // -0.5 … 0.5
      const at: [number, number] = px ? ME : [x, y]
      const vars: Record<string, string> = {
        ...(px
          ? {
              '--gx': (-px[0] * intro.burst).toFixed(1),
              '--gy': (-px[1] * intro.burst).toFixed(1)
            }
          : {
              '--fx': ((ME[0] - x) * intro.burst).toFixed(2),
              '--fy': ((ME[1] - y) * intro.burst).toFixed(2)
            }),
        '--spin': `${(r('spin') * 36 * c).toFixed(1)}deg`,
        '--s0': Math.min(
          0.9,
          intro.scale * (1 + (r('size') + 0.5) * 4 * c)
        ).toFixed(2),
        '--dur': `${Math.round(intro.ms * (star ? intro.stars : 1) * (1.1 + r('speed') * 0.7 * c))}ms`,
        '--intro-delay': `${Math.max(0, Math.round(blast + delayAt(at[0], at[1]) + r('start') * intro.jitter * c))}ms`
      }
      return vars as CSSProperties
    },
    [live, intro, ME, blast, delayAt]
  )
  // When each star has all but reached its spot (the same sums as `fly`): its start, plus the
  // share of its flight (intro.lines) that covers nearly all the distance. Null once it's played.
  const starArrivals = useMemo(() => {
    if (!live) return null
    const m: Record<string, number> = {}
    for (const s of stars) {
      const r = (k: string) => hash(`${s.name}/${k}`) - 0.5
      const start = Math.max(
        0,
        blast + delayAt(s.x, s.y) + r('start') * intro.jitter * intro.chaos
      )
      const dur =
        intro.ms * intro.stars * (1.1 + r('speed') * 0.7 * intro.chaos)
      m[starId(s.name)] = start + dur * intro.lines
    }
    return m
  }, [live, stars, blast, delayAt, intro])
  // An area's title starts fading in as its stars arrive and finishes as they settle.
  const titleDelay = (x: number, y: number) =>
    Math.round(blast + delayAt(x, y) + intro.ms * 0.3)
  // The page's controls fade in alongside the titles (at a typical title's moment).
  const chromeDelay = Math.round(blast + intro.spread * 0.5 + intro.ms * 0.3)

  // The debris: each spark's own direction, distance, size, colour, speed, start, how bright it
  // stays as dust and how fast it twinkles. Seeded, so it's the same everywhere.
  const sparks = useMemo(
    () =>
      Array.from({ length: intro.debris }, (_, i) => {
        const r = (k: string) => hash(`spark${i}/${k}`)
        const a = (i / intro.debris) * Math.PI * 2 + r('a') * 0.9
        const dist = 150 + r('d') ** 0.8 * 620
        return {
          id: `spark:${i}`,
          dx: Math.round(Math.cos(a) * dist),
          dy: Math.round(Math.sin(a) * dist * 0.7),
          size: Math.round((2 + r('s') * 4) * 10) / 10,
          tone: SPARK_TONES[Math.floor(r('c') * SPARK_TONES.length)],
          speed: 0.8 + r('t') * 1.0,
          wait: Math.round(r('w') * 70),
          rest: Math.round((0.18 + r('o') * 0.32) * 100) / 100,
          twinkle: Math.round(1800 + r('k') * 3200)
        }
      }),
    [intro.debris]
  )

  // The specks that fall into the core during the build-up, each landing just before (or right
  // at) the collapse.
  const motes = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i): Mote => {
        const r = (k: string) => hash(`mote${i}/${k}`)
        const a = (i / 16) * Math.PI * 2 + r('a')
        const dist = 140 + r('d') * 220
        const dur = intro.buildup * (0.45 + r('t') * 0.45)
        return {
          mx: Math.round(Math.cos(a) * dist),
          my: Math.round(Math.sin(a) * dist * 0.75),
          size: 2 + r('s') * 3,
          tone: SPARK_TONES[i % SPARK_TONES.length],
          dur: Math.round(dur),
          delay: Math.round(blast - dur - r('w') * 105)
        }
      }),
    [intro.buildup, blast]
  )

  // A satellite's offset from the photo (px), from the layout, scaled with the board.
  const satOffset = (kind: Satellite['kind']): [number, number] => {
    const { r, deg } = layout.satellites[kind]
    return [
      r * reach * Math.cos((deg * Math.PI) / 180),
      r * reach * Math.sin((deg * Math.PI) / 180)
    ]
  }

  // Satellites and bubbles both sit a scaled distance from the photo, so the layout keeps its shape.
  const satPos = useMemo(() => {
    const m: Record<string, [number, number]> = {}
    for (const s of satellites) {
      const { r, deg } = layout.satellites[s.kind]
      m[s.kind] = around(layout, r, deg, reach, boardSize)
    }
    return m
  }, [satellites, reach, boardSize, layout])

  const motionNodes = useMemo(() => {
    const m: Record<string, MotionNode> = {}
    // The Me node leans toward the cursor too, heavier than the rest so it moves the least.
    m[ME_ID] = {
      x: ME[0],
      y: ME[1],
      weight: 0.5,
      r: 84 * disc,
      reach: REACH.me,
      pullReach: 30,
      travel: 3
    }
    for (const s of satellites) {
      const [x, y] = satPos[s.kind]
      m[satId(s.kind)] = {
        x,
        y,
        weight: 0.8,
        r: 28.8 * disc,
        reach: REACH.satellite,
        // The same long, soft approach as a star, moving a little less.
        pullReach: 30,
        travel: 4
      }
    }
    for (const s of stars)
      m[starId(s.name)] = {
        x: s.x,
        y: s.y,
        weight: 1,
        r: 6,
        reach: REACH.skill,
        // Stars sit close together: a shorter pull keeps neighbours from meeting.
        travel: STAR_TRAVEL
      }
    for (const n of bubbles)
      m[bubbleId(n.slug)] = {
        x: n.x,
        y: n.y,
        weight: 0.6,
        r: BUBBLE_STYLE[n.size].disc * 8 * disc,
        reach: REACH.project,
        // Heavier than a star: pulled from as far, but moving a little less.
        pullReach: 30,
        travel: 4
      }
    // Dust isn't here: it floats by itself in CSS (Dust), so the loop never touches it.
    return m
  }, [stars, bubbles, satellites, satPos, ME, disc])

  const activeId = activeStar
    ? starId(activeStar.name)
    : activeBubble
      ? bubbleId(activeBubble.slug)
      : activeSat
        ? satId(activeSat.kind)
        : meOpen
          ? ME_ID
          : null
  // Only what's actually on the board: a skill can name a project kept off it (Branch).
  const linkedIds = useMemo(
    () =>
      new Set(
        [
          ...[...linked.skills].map(starId),
          ...[...linked.projects].map(bubbleId)
        ].filter((id) => id in motionNodes)
      ),
    [linked, motionNodes]
  )

  const placeLines = useCursorGravity(
    board,
    motionNodes,
    activeId,
    ready,
    played
  )
  useIntentHover(board, active, setActive, ready)
  const { w, h } = size
  const px = (id: string) => {
    const n = motionNodes[id]
    return { x: (n.x / 100) * w, y: (n.y / 100) * h }
  }

  // The lines: each area's figure always; the active node's links on hover.
  const fixedLines = useMemo<{ a: string; b: string; accent: Accent }[]>(
    () =>
      Object.keys(AREAS).flatMap((area) => {
        const list = stars.filter((s) => s.area === area)
        return figure(list, w && h ? w / h : 1.6).map(([a, b]) => ({
          a: starId(list[a].name),
          b: starId(list[b].name),
          accent: AREAS[area as Skill['area']].accent
        }))
      }),
    [stars, w, h]
  )
  const hoverLines: { a: string; b: string }[] =
    activeId && activeId in motionNodes
      ? [...linkedIds].map((id) => ({ a: activeId, b: id }))
      : []
  // Put a new hover's lines on their (moving) nodes before they're first painted.
  useLayoutEffect(() => {
    placeLines.current()
  }, [placeLines, activeId, linkedIds])

  // The areas holding the active star, or the stars the active bubble used.
  const litAreas = new Set(
    stars
      .filter((s) => activeStar?.name === s.name || linked.skills.has(s.name))
      .map((s) => s.area as string)
  )

  const anchor = activeStar ?? activeBubble
  const satAnchor = activeSat ? satPos[activeSat.kind] : undefined

  return (
    <div
      ref={board}
      className={cn(
        'relative hidden h-dvh min-h-[46rem] w-full overflow-x-clip lg:block',
        // While the intro plays: the page around the board clips what it throws past its edges.
        live && 'intro-live',
        live && intro.shake > 0 && 'intro-shake',
        // Held at its first frame until the opening is started (see `waiting`).
        live && waiting && 'intro-wait',
        // Nothing on the board can be hovered or clicked until it has landed.
        !ready && 'intro-lock [&_*]:pointer-events-none'
      )}
      // How long the core's own animation runs (ms), for the script that starts the opening.
      data-intro-run={intro.buildup + intro.kick + 450}
      // While something is hovered, everything unrelated dims (globals.css, .board-node).
      data-hovering={active !== null || undefined}
      style={
        {
          '--node-k': scales.disc,
          '--text-k': scales.text,
          '--name-k': scales.name,
          '--intro-kick': `${intro.kick}ms`,
          '--intro-build': `${intro.buildup}ms`,
          '--intro-blast': `${blast}ms`,
          '--intro-ms': `${intro.ms}ms`,
          '--intro-scale': intro.scale,
          '--shake': intro.shake
        } as CSSProperties
      }
      // Escape puts away whatever popover is showing, without moving the pointer or focus.
      onKeyDown={(e) => {
        if (e.key === 'Escape' && active) setActive(null)
      }}
      onClick={(e) => {
        // A click just off a satellite, while it's the one lit, follows its link.
        if (active?.kind !== 'satellite') return
        if ((e.target as Element).closest('a,button,[role=button],#me-about'))
          return
        board.current
          ?.querySelector<HTMLAnchorElement>(`a[data-sat="${active.id}"]`)
          ?.click()
      }}
    >
      {w > 0 && (
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="pointer-events-none absolute inset-0 size-full"
          aria-hidden
          focusable="false"
        >
          <FigureLines
            lines={fixedLines}
            nodes={motionNodes}
            w={w}
            h={h}
            // Each line catches on as its own two stars reach their spots.
            arriveAt={starArrivals}
          />
          {hoverLines.map((l) => {
            const A = px(l.a)
            const B = px(l.b)
            return (
              <g key={`${l.a}-${l.b}`} className="hover-lines">
                <line
                  data-a={l.a}
                  data-b={l.b}
                  x1={A.x}
                  y1={A.y}
                  x2={B.x}
                  y2={B.y}
                  className="hover-line"
                  strokeWidth={2}
                />
                <line
                  data-a={l.a}
                  data-b={l.b}
                  x1={A.x}
                  y1={A.y}
                  x2={B.x}
                  y2={B.y}
                  className="constellation-flow hover-line-light"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
              </g>
            )
          })}
        </svg>
      )}

      {/* The intro's light: a screen-wide bloom, a flash at the core, and a shockwave that runs
          off every edge of the screen. All gone in well under a second. */}
      {/* Debris: sparks thrown out by the blast that stay on as faint, twinkling dust, floating and
          pulled by the cursor like everything else. */}
      {!live && <Dust sparks={sparks} me={ME} />}
      {/* The build-up: a churning ball of colour where your photo will be, light gathering
          around it and specks falling into it. At the blast it bursts and your photo is there. */}
      {live && intro.buildup > 0 && (
        <>
          <span
            aria-hidden
            className="intro-core pointer-events-none absolute z-30 size-36 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${ME[0]}%`, top: `${ME[1]}%` }}
          >
            {/* The light around the orb: none while it's sealed, flaring as it cracks (an opacity
                fade, so it stays smooth). */}
            <span className="core-glow absolute -inset-1/2 rounded-full" />
            {/* Light breaking out: nothing at first, then beams fire out of the core at random,
                racing far out and vanishing, more and more often toward the blast. */}
            {beams.map((b, i) => (
              <span
                key={`beam${i}`}
                // Every other beam is left out on low-end devices (.lite).
                data-extra={i % 2 === 1 || undefined}
                className="absolute top-1/2 left-1/2"
                style={{ rotate: `${b.deg}deg` }}
              >
                <span
                  className="core-beam absolute"
                  style={
                    {
                      width: `${b.width}px`,
                      height: `${b.length}px`,
                      '--ray-color': `var(--iri-${b.color})`,
                      '--reach': `${-b.reach}px`,
                      animationDuration: `${b.cycle}ms`,
                      animationDelay: `${b.at}ms`
                    } as CSSProperties
                  }
                />
              </span>
            ))}
            {/* The orb: polished chrome with blobs of light lurching around inside it. */}
            <span className="core-orb absolute inset-0 overflow-hidden rounded-full">
              {[
                // [colour, blend]: dark reflections and coloured light thrash around under bright
                // highlights, the way a chrome ball throws its surroundings back.
                [
                  'radial-gradient(circle, #23262c 0%, transparent 62%)',
                  'normal'
                ],
                [
                  'radial-gradient(circle, var(--iri-magenta) 0%, transparent 58%)',
                  'normal'
                ],
                [
                  'radial-gradient(circle, var(--iri-cyan) 0%, transparent 58%)',
                  'screen'
                ],
                [
                  'radial-gradient(circle, #fbfcfd 0%, transparent 52%)',
                  'screen'
                ],
                [
                  'radial-gradient(circle, var(--iri-violet) 0%, transparent 60%)',
                  'normal'
                ],
                [
                  'radial-gradient(circle, var(--iri-gold) 0%, transparent 55%)',
                  'screen'
                ],
                [
                  'radial-gradient(circle, #3a3f48 0%, transparent 58%)',
                  'normal'
                ],
                [
                  'radial-gradient(circle, var(--iri-mint) 0%, transparent 55%)',
                  'screen'
                ],
                [
                  'radial-gradient(circle, #fbfcfd 0%, transparent 46%)',
                  'screen'
                ]
              ].map(([bg, blend], i) => {
                const r = (k: string) => hash(`blob${i}/${k}`) - 0.5
                const j = (k: string) => `${Math.round(r(k) * 70)}%`
                return (
                  <span
                    key={i}
                    // A soft gradient, no blur filter: blurring nine moving layers is costly.
                    data-extra={i > 4 || undefined}
                    className="core-blob absolute inset-[-25%]"
                    style={
                      {
                        background: bg,
                        mixBlendMode: blend as CSSProperties['mixBlendMode'],
                        '--j1x': j('1x'),
                        '--j1y': j('1y'),
                        '--j2x': j('2x'),
                        '--j2y': j('2y'),
                        '--j3x': j('3x'),
                        '--j3y': j('3y'),
                        animationDuration: `${Math.round(201 + (r('t') + 0.5) * 228)}ms`
                      } as CSSProperties
                    }
                  />
                )
              })}
              {/* The white-hot centre, pulsing. */}
              <span className="core-heart absolute inset-[30%] rounded-full bg-[radial-gradient(circle,#fbfcfd_0%,color-mix(in_oklab,#fbfcfd_60%,transparent)_40%,transparent_70%)] blur-sm" />
              {/* The cracks themselves: jagged white-hot lines splitting the shell, each one opening
                  at its own moment. */}
              <svg
                viewBox="0 0 100 100"
                data-extra
                className="core-cracks absolute inset-0 size-full overflow-visible"
              >
                {cracks
                  .filter((_, i) => i % 2 === 0)
                  .map((c, i) => (
                    <path
                      key={i}
                      d={c.path}
                      pathLength={1}
                      className="core-crack"
                      style={
                        {
                          '--crack-color': `var(--iri-${c.color})`,
                          strokeWidth: 0.6 + c.width * 0.25,
                          animationDelay: `${c.at}ms`
                        } as CSSProperties
                      }
                    />
                  ))}
              </svg>
            </span>
          </span>
          <span
            aria-hidden
            className="intro-halo pointer-events-none absolute size-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--iri-violet)_35%,white)_0%,color-mix(in_oklab,var(--iri-cyan)_26%,transparent)_30%,color-mix(in_oklab,var(--iri-magenta)_16%,transparent)_48%,transparent_68%)]"
            style={{ left: `${ME[0]}%`, top: `${ME[1]}%` }}
          />
        </>
      )}
      {/* The specks falling in and the debris thrown out, on one canvas (over the halo, under the
          core, as they were). */}
      {live && (
        <IntroFx
          sparks={sparks}
          motes={intro.buildup > 0 ? motes : NO_MOTES}
          me={ME}
          ms={intro.ms}
          blast={blast}
        />
      )}
      {live && intro.bloom && (
        <span
          aria-hidden
          className="intro-bloom pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at ${ME[0]}% ${ME[1]}%, color-mix(in oklab, var(--brand) 30%, white) 0%, color-mix(in oklab, var(--brand) 22%, transparent) 26%, color-mix(in oklab, var(--brand) 8%, transparent) 50%, transparent 78%)`
          }}
        />
      )}
      {live && intro.flash && (
        <span
          aria-hidden
          className="intro-flash pointer-events-none absolute size-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,#fbfcfd_0%,color-mix(in_oklab,var(--iri-cyan)_45%,white)_16%,color-mix(in_oklab,var(--iri-violet)_40%,transparent)_32%,color-mix(in_oklab,var(--iri-magenta)_22%,transparent)_48%,transparent_70%)]"
          style={{ left: `${ME[0]}%`, top: `${ME[1]}%` }}
        />
      )}
      {live && intro.shockwave && (
        <>
          <span
            aria-hidden
            className="intro-shock pointer-events-none absolute size-40 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-brand/70"
            style={{ left: `${ME[0]}%`, top: `${ME[1]}%` }}
          />
          <span
            aria-hidden
            data-extra
            className="intro-shock intro-shock-2 pointer-events-none absolute size-40 -translate-x-1/2 -translate-y-1/2 rounded-full border border-brand/40"
            style={{ left: `${ME[0]}%`, top: `${ME[1]}%` }}
          />
        </>
      )}

      {/* The nodes, in the order they read: you, your links, your work, your skills. Each group
          is a plain list (its items are placed on the board, so the lists themselves take up no
          room), with headings a screen reader can jump between. */}
      {/* The Me node. Clicking does nothing; a tap opens the About on touch screens. */}
      <MeNode me={ME} meOpen={meOpen} live={live} open={open} close={close} />

      {/* Satellites, orbiting the Me node. */}
      <nav aria-label="Links">
        <ul role="list">
          {tabSatellites.map((s) => {
            const [x, y] = satPos[s.kind]
            const [ox, oy] = satOffset(s.kind)
            const [lx, ly] = lightFrom(ME, x, y, boardSize[0], boardSize[1])
            return (
              <SatelliteNode
                key={s.kind}
                satellite={s}
                x={x}
                y={y}
                ox={ox}
                oy={oy}
                lx={lx}
                ly={ly}
                isActive={activeSat?.kind === s.kind}
                live={live}
                fly={fly}
                open={open}
                close={close}
              />
            )
          })}
        </ul>
      </nav>

      {/* Bubbles: work and projects around the Me node. */}
      <section>
        <h2 className="sr-only">Work and projects</h2>
        <ul role="list">
          {tabBubbles.map((b) => {
            const [lx, ly] = lightFrom(ME, b.x, b.y, boardSize[0], boardSize[1])
            return (
              <BubbleNode
                key={b.slug}
                bubble={b}
                lx={lx}
                ly={ly}
                lit={
                  activeBubble?.slug === b.slug || linked.projects.has(b.slug)
                }
                live={live}
                fly={fly}
                open={open}
                close={close}
                onOpen={onOpenStory}
                desc={bubbleDesc(b, stars)}
              />
            )
          })}
        </ul>
      </section>

      {/* Stars, an area at a time. The area's name is plain text at its cluster's heart: an area
          with a lit star stays bright (and strengthens), so you can always see which area a skill
          belongs to. */}
      <section>
        <h2 className="sr-only">Skills</h2>
        {tabHubs.map(([area, hub]) => (
          <section key={area}>
            <h3
              className={cn(
                on('intro-label'),
                'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-xs font-semibold tracking-wide whitespace-nowrap uppercase transition-[opacity,color] duration-300',
                ACCENT_TEXT[AREAS[area as Skill['area']].accent],
                !litAreas.has(area) && active && 'opacity-40'
              )}
              style={
                {
                  left: `${hub[0]}%`,
                  top: `${hub[1]}%`,
                  // Fade in as the area's stars land around it.
                  '--intro-label-delay': `${titleDelay(hub[0], hub[1])}ms`
                } as CSSProperties
              }
            >
              {area}
            </h3>
            <ul role="list">
              {stars
                .filter((s) => s.area === area)
                .map((s) => (
                  <StarNode
                    key={s.name}
                    star={s}
                    lit={
                      activeStar?.name === s.name || linked.skills.has(s.name)
                    }
                    live={live}
                    fly={fly}
                    open={open}
                    close={close}
                    desc={starDesc(s, bubbles)}
                  />
                ))}
            </ul>
          </section>
        ))}
      </section>

      {/* The ink popover beside the active star, bubble or satellite. */}
      {(anchor || satAnchor) && (
        <div
          // For the eye only: the same words are each node's description (aria-describedby),
          // which is there whether or not the popover is. The pointer can rest on it.
          aria-hidden
          data-pop
          className={cn(
            'dark ink-pop pointer-events-none absolute z-30 w-80 rounded-lg bg-background p-4 text-foreground shadow-pop',
            (anchor?.y ?? satAnchor![1]) > 60 && '-translate-y-full',
            // Toward the middle for stars and bubbles; outward for satellites, clear of the Me node.
            (anchor ? anchor.x > 50 : satAnchor![0] < 50) && '-translate-x-full'
          )}
          style={(() => {
            const [x, y] = anchor ? [anchor.x, anchor.y] : satAnchor!
            const left = anchor ? x > 50 : x < 50
            const gap = activeBubble
              ? `${(BUBBLE_STYLE[activeBubble.size].disc / 2) * scales.disc + 1}rem`
              : activeSat
                ? '2.5rem'
                : '1.5rem'
            return {
              left: `calc(${x}% ${left ? '-' : '+'} ${gap})`,
              top: `calc(${y}% ${y > 60 ? '- 0.5rem' : '+ 0.5rem'})`
            }
          })()}
        >
          <Explain
            star={activeStar}
            bubble={activeBubble}
            satellite={activeSat}
            bubbles={bubbles}
            stars={stars}
          />
        </div>
      )}

      {/* The page's own controls (this hint, the replay button and the theme switch, which sit
          outside the board) stay hidden through the build-up and fade in with the area titles, so
          the screen is clear while the supernova grows. Full-screen board only. */}
      {/* Without JavaScript nothing would ever end the wait, so let the intro play as it is. */}
      <noscript>
        <style>{`.intro-wait, .intro-wait *, .intro-chrome { animation-play-state: running !important; }`}</style>
      </noscript>
      {live && intro.buildup > 0 && (
        // The fade is named for this playing of the intro. Replayed while the last one is still
        // going, the same name would be the same animation to the browser, already run, and the
        // controls would sit there through the blast; a new name starts it again every time.
        <style>{`@keyframes intro-chrome-${run} { from { opacity: 0 } } @media (min-width: 64rem) and (prefers-reduced-motion: no-preference) { .intro-chrome { animation: intro-chrome-${run} ${Math.round(intro.ms * 0.6)}ms ease-out ${chromeDelay}ms backwards; } }`}</style>
      )}
      <p className="intro-chrome pointer-events-none absolute bottom-4 left-5 text-xs text-muted-foreground">
        Hover or focus anything to see how it connects.
      </p>
    </div>
  )
})

/* ---------- below lg: the column ---------- */

/** Down the page by time: what Jackson is working on now first, the oldest work last. */
const ORDER = [
  'waltz',
  'anyform',
  'cratest',
  'oracle',
  'trailblaze',
  'careerfoundry',
  'koistream',
  'tedx',
  'branch'
]
const rank = (slug: string) =>
  ORDER.includes(slug) ? ORDER.indexOf(slug) : ORDER.length

type Picked = { kind: 'me' } | { kind: 'star'; name: string }

/**
 * The constellation for phones and small tablets, made to be tapped, not hovered. Your photo, name
 * and role up top with the satellites; then work and projects as a list, newest first; then each skill
 * area as a cluster of stars. Tap a bubble and its Story opens; tap your photo or a star and a
 * sheet rises from the bottom with what it is and what it connects to (a star's bubbles as chips
 * that open their Stories); the page behind lights up whatever's related. Gentle drift only.
 */
const Column = memo(function Column({
  stars,
  bubbles,
  satellites,
  onOpenStory
}: {
  stars: Star[]
  bubbles: Bubble[]
  satellites: Satellite[]
  onOpenStory: (slug: string) => void
}) {
  const [picked, setPicked] = useState<Picked | null>(null)
  // Stable, so the sheet's open effect (focus and the Escape key) runs once per opening.
  const closeSheet = useCallback(() => setPicked(null), [])
  const ranked = [...bubbles].sort((a, b) => rank(a.slug) - rank(b.slug))
  const pickedStar =
    picked?.kind === 'star'
      ? stars.find((s) => s.name === picked.name)
      : undefined

  // What lights up on the page behind the sheet.
  const litStars = new Set(pickedStar ? [pickedStar.name] : [])
  const litBubbles = new Set(pickedStar ? pickedStar.projects : [])

  return (
    <div className="px-5 pt-10 pb-28 lg:hidden">
      {/* You: everything on this page lines up on the left edge. */}
      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={() => setPicked({ kind: 'me' })}
          aria-label={`About ${PROFILE.name}`}
          aria-haspopup="dialog"
          className="constellation-drift shrink-0 rounded-full focus-ring"
        >
          <Portrait
            // As tall as the name, role and button beside it (a little less on the narrowest
            // phones, so the name still fits on one line).
            className={cn(
              'size-24 min-[360px]:size-28',
              picked?.kind === 'me' && LIT_RING
            )}
          />
        </button>
        <div className="min-w-0">
          <p className="text-2xl leading-tight font-semibold tracking-tight">
            {PROFILE.name}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {PROFILE.role} · {PROFILE.location}
          </p>
          {/* The photo opens the About too, but nothing about a photo says so: this does. */}
          <button
            type="button"
            onClick={() => setPicked({ kind: 'me' })}
            aria-haspopup="dialog"
            className="mt-2.5 inline-flex h-8 items-center gap-1 rounded-full bg-primary pr-2.5 pl-3.5 text-sm font-semibold text-primary-foreground focus-ring"
          >
            About me
            <CaretRightIcon weight="bold" className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>
      <nav aria-label="Links">
        <ul role="list" className="mt-5 flex flex-wrap gap-1.5">
          {satellites.map((s) => (
            <li key={s.kind}>
              <a
                href={s.href}
                {...(s.kind !== 'email'
                  ? { target: '_blank', rel: 'noopener noreferrer' }
                  : {})}
                aria-label={satelliteLabel(s)}
                className="flex items-center gap-2 rounded-full border border-border bg-card/70 py-1 pr-3.5 pl-1 text-sm font-semibold focus-ring"
              >
                <SatelliteDisc satellite={s} className="size-8" />
                {s.label}
                {/* It opens somewhere else. */}
                {s.kind !== 'email' && (
                  <ArrowUpRightIcon
                    weight="bold"
                    aria-hidden
                    className="-ml-0.5 size-3.5 text-muted-foreground"
                  />
                )}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* Work and projects, newest first: a disc with its name, what it is and when. */}
      <h2 className="mt-10 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Work & projects
      </h2>
      {/* As many columns as fit, three at most (one on the narrowest phones, two on most, three
          from sm), read across then down. */}
      <ul
        role="list"
        className="mt-3 grid grid-cols-1 gap-x-2 gap-y-1 min-[22.5rem]:grid-cols-2 sm:grid-cols-3"
      >
        {ranked.map((b) => {
          const on = litBubbles.has(b.slug)
          return (
            <li key={b.slug}>
              <a
                href={storyPath(b.slug)}
                aria-haspopup="dialog"
                onClick={(e) => {
                  // A new tab or window, if that's what was asked for (as on the board).
                  if (
                    e.metaKey ||
                    e.ctrlKey ||
                    e.shiftKey ||
                    e.altKey ||
                    e.button !== 0
                  )
                    return
                  e.preventDefault()
                  onOpenStory(b.slug)
                }}
                className={cn(
                  '-mx-1.5 flex items-center gap-2.5 rounded-xl p-1.5 focus-ring transition-opacity duration-300',
                  picked && !on && 'opacity-45'
                )}
              >
                <BubbleDisc bubble={b} rem={2.75} lit={on} />
                <span className="min-w-0">
                  <span
                    className={cn(
                      'block text-sm leading-tight font-semibold tracking-tight',
                      on && 'lit-text'
                    )}
                  >
                    {b.title}
                  </span>
                  {/* What it is shows once a column is wide enough to hold it on one line. */}
                  <span className="mt-0.5 hidden text-sm leading-tight text-muted-foreground sm:block">
                    {b.tagline}
                  </span>
                  {bubbleWhen(b) && (
                    <span className="mt-0.5 block text-sm leading-tight text-muted-foreground">
                      {bubbleWhen(b)}
                    </span>
                  )}
                </span>
              </a>
            </li>
          )
        })}
      </ul>

      {/* Skills: each area a cluster of stars. */}
      <h2 className="sr-only">Skills</h2>
      <div className="mt-10 space-y-7">
        {Object.entries(AREAS).map(([area, { accent }]) => {
          const list = stars.filter((s) => s.area === area)
          return (
            <section key={area}>
              <h3
                className={cn(
                  'text-xs font-semibold tracking-wide uppercase',
                  ACCENT_TEXT[accent]
                )}
              >
                {area}
              </h3>
              <ul role="list" className="mt-2.5 flex flex-wrap gap-1.5">
                {list.map((s) => {
                  const on = litStars.has(s.name)
                  return (
                    <li key={s.name}>
                      <button
                        type="button"
                        onClick={() =>
                          setPicked({ kind: 'star', name: s.name })
                        }
                        aria-haspopup="dialog"
                        className={cn(
                          'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium focus-ring transition-[opacity,border-color,background-color] duration-300',
                          on
                            ? 'border-brand bg-brand/10 text-link'
                            : 'border-border bg-card/70',
                          picked && !on && 'opacity-45'
                        )}
                      >
                        <span
                          className={cn(
                            'size-2.5 shrink-0 rounded-full border border-foreground/60',
                            on ? 'border-brand bg-brand' : ACCENT_BG[accent]
                          )}
                          aria-hidden
                        />
                        {s.name}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>

      <Sheet
        picked={picked}
        star={pickedStar}
        bubbles={ranked}
        onOpenStory={(slug) => {
          setPicked(null)
          onOpenStory(slug)
        }}
        onClose={closeSheet}
      />
    </div>
  )
})

/**
 * The sheet that rises from the bottom on mobile: what's tapped, and its connections as chips that
 * open in place. Closes with its ✕, a swipe down, a tap above it or Escape. The page behind is
 * locked while it's up.
 */
function Sheet({
  picked,
  star,
  bubbles,
  onOpenStory,
  onClose
}: {
  picked: Picked | null
  star?: Star
  bubbles: Bubble[]
  onOpenStory: (slug: string) => void
  onClose: () => void
}) {
  const close = useRef<HTMLButtonElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const scrim = useRef<HTMLDivElement>(null)
  const open = picked !== null
  // Before the effect below moves focus into the sheet: this notes where it was, to hand it back.
  useReturnFocus(sheet, open)
  useEffect(() => {
    if (!open) return
    close.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useBodyLock(open)
  useFocusTrap(sheet, open)
  useSwipeToClose(sheet, scrim, open, onClose)

  // A new pick starts at the top of the sheet.
  useEffect(() => {
    sheet.current?.scrollTo({ top: 0 })
  }, [picked])

  return (
    <>
      <div
        ref={scrim}
        aria-hidden
        onClick={onClose}
        className={cn(
          'fixed inset-0 z-40 touch-none bg-[rgb(12_13_16/0.35)] transition-opacity duration-300 lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
      />
      <div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-label={
          star?.name ??
          (picked?.kind === 'me' ? `About ${PROFILE.name}` : 'Details')
        }
        inert={!open}
        className={cn(
          'dark ink-pop fixed inset-x-0 bottom-0 z-50 max-h-[70dvh] overflow-y-auto overscroll-contain rounded-t-2xl bg-background px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-foreground shadow-pop transition-transform duration-300 ease-out motion-reduce:transition-none lg:hidden',
          open ? 'translate-y-0' : 'translate-y-full'
        )}
      >
        <div
          className="mx-auto mb-3 h-1 w-10 rounded-full bg-foreground/20"
          aria-hidden
        />
        <button
          ref={close}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-4 rounded-full px-2 py-1 text-lg leading-none text-muted-foreground focus-ring"
        >
          ✕
        </button>

        {picked?.kind === 'me' && <About />}

        {star && (
          <>
            <p className="pr-8 text-xs font-medium text-muted-foreground">
              {star.area}
            </p>
            <p className="text-lg font-semibold">{star.name}</p>
            <p className="mt-2 text-sm text-pretty text-foreground/85">
              {star.explanation}
            </p>
            {star.projects.length > 0 && (
              <>
                <p className="mt-4 text-xs font-medium text-muted-foreground">
                  Used in
                </p>
                <ul role="list" className="mt-2 flex flex-wrap gap-2">
                  {bubbles
                    .filter((b) => star.projects.includes(b.slug))
                    .map((b) => (
                      <li key={b.slug}>
                        <button
                          type="button"
                          onClick={() => onOpenStory(b.slug)}
                          className="flex items-center gap-2 rounded-full bg-foreground/10 py-1 pr-3 pl-1 text-sm font-medium focus-ring"
                        >
                          <BubbleDisc bubble={b} rem={1.75} />
                          {b.title}
                        </button>
                      </li>
                    ))}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </>
  )
}
