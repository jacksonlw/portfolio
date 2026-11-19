'use client'

import { ArrowUpRightIcon } from '@phosphor-icons/react/ssr'
import Image from 'next/image'
import { memo, useId, useMemo, type CSSProperties, type ReactNode } from 'react'
import { Illustration } from '@/components/illustrations/registry'
import { RichText } from '@/components/site/rich-text'
import {
  bubbleWhen,
  PROFILE,
  storyPath,
  type Satellite
} from '@/content/profile'
import { ACCENT_BG } from '@/lib/accent'
import { cn } from '@/lib/cn'
import { discAccent } from './disc'
import {
  AREAS,
  BUBBLE_STYLE,
  type Star,
  type Bubble,
  type Active,
  lightVars,
  ME_ID,
  satId,
  starId,
  bubbleId
} from './layout'
import photo from '../../../public/profile-cutout.png'
import photoMask from '../../../public/profile-cutout-mask.png'

/*
 * The board's nodes (bubbles, stars, satellites and the Me node) and the discs, popover content
 * and descriptions they share with the column (constellation.tsx).
 */

/* ---------- shared pieces ---------- */

/** The shapes of colour drifting behind the photo (globals.css, .sun-shape: one rule each). */
export const SUN_SHAPES = [1, 2, 3, 4, 5, 6, 7]

/** The figure's outline, as a CSS mask: the light laid on the photo falls only on the figure. */
export const FIGURE_MASK = {
  '--figure-mask': `url(${photoMask.src})`
} as CSSProperties

/**
 * Jackson's photo in its ring: cut out of its room and standing in front of polished chrome, lit
 * to belong there (globals.css, .portrait-figure and what's in it).
 */
export function Portrait({
  className,
  hit
}: {
  className?: string
  hit?: string
}) {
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
export const LIT_RING = 'lit-light'

/** A bubble's disc with its illustration. */
export function BubbleDisc({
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
export function SatelliteDisc({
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
export function About() {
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
export function Explain({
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
export function starDesc(star: Star, bubbles: Bubble[]) {
  const used = bubbles.filter((p) => star.projects.includes(p.slug))
  return `${star.explanation}${
    used.length ? ` Used in ${used.map((p) => p.title).join(', ')}.` : ''
  }`
}

/** The same for a bubble. */
export function bubbleDesc(bubble: Bubble, stars: Star[]) {
  const used = stars.filter((s) => s.projects.includes(bubble.slug))
  return `${bubble.kind === 'work' ? 'Work' : 'Project'}. ${bubble.summary}${
    used.length ? ` Built with ${used.map((s) => s.name).join(', ')}.` : ''
  } Opens the story.`
}

/** The popover's eyebrow for a bubble: work or project, and when (or the tagline, if no date). */
export const eyebrow = (b: Bubble, withTagline: boolean) =>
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
export function BubbleTarget({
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
export type Fly = (
  x: number,
  y: number,
  id: string,
  px?: [number, number],
  /** A star: it flies at the stars' own, quicker pace (intro.stars). */
  star?: boolean
) => CSSProperties
export const NO_FLIGHT: CSSProperties = {}

export type Open = (a: NonNullable<Active>) => void

/** A bubble on the board: its disc, title, tagline and dates, linking to its Story. */
export const BubbleNode = memo(function BubbleNode({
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
export const StarNode = memo(function StarNode({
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
export const satelliteLabel = (s: Satellite) =>
  `${s.kind === 'press' ? `Press: ${s.title}, ${s.detail}` : `${s.title}: ${s.detail}`}${
    s.kind !== 'email' ? ' (opens in a new tab)' : ''
  }`

/** A satellite on the board, orbiting the Me node. */
export const SatelliteNode = memo(function SatelliteNode({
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
export const MeNode = memo(function MeNode({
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
