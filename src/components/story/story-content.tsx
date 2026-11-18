'use client'

import {
  ArrowUpRightIcon,
  CaretLeftIcon,
  CaretRightIcon,
  PauseIcon,
  PlayIcon
} from '@phosphor-icons/react/ssr'
import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from 'react'
import { Illustration } from '@/components/illustrations/registry'
import { RichText } from '@/components/site/rich-text'
import {
  prefersReducedMotion,
  useReducedMotion
} from '@/components/site/overlay'
import { discAccent, surfaceSeed } from '@/components/skills/disc'
import { bubbleWhen, formatDates, type Skill } from '@/content/profile'
import type { GalleryItem, Story } from '@/content/types'
import { cn } from '@/lib/cn'
import type { StoryBubble } from './story-panel'

/** What a Story is, in a line: its kind, the role or tagline, when, and where it stands. */
export function factsOf(b: StoryBubble) {
  const role = 'role' in b && b.role ? b.role : null
  const status =
    b.kind === 'project' && 'status' in b && b.status
      ? {
          live: 'Live',
          archived: 'Archived'
        }[b.status]
      : null
  return [
    b.kind === 'work' ? 'Work' : 'Project',
    role ?? b.tagline,
    b.dates ? formatDates(b.dates) : bubbleWhen(b),
    status
  ].filter(Boolean)
}

/**
 * The panel's header: the Story's disc, title and what it was. Full size at the top of the
 * write-up; once it's scrolled (data-compact on the panel) everything in it eases down to a slim
 * bar that stays over the text.
 */
export const Heading = memo(function Heading({
  bubble: b,
  titleId
}: {
  bubble: StoryBubble
  titleId: string
}) {
  return (
    <header className="relative z-20 shrink-0 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-4 transition-[padding,box-shadow] duration-200 ease-out group-data-[compact]/panel:pt-[max(0.5rem,env(safe-area-inset-top))] group-data-[compact]/panel:pb-2 group-data-[compact]/panel:shadow-[0_1px_0_var(--border),0_10px_18px_-14px_rgb(12_13_16/0.5)] motion-reduce:transition-none sm:px-10">
      <div className="mx-auto flex w-full max-w-4xl items-center gap-3 sm:gap-4">
        <span
          // The Story's own disc keeps its full chrome rim (globals.css, .node-disc[data-rim]).
          data-rim
          className="node-disc flex size-14 shrink-0 items-center justify-center rounded-full border-2 transition-[width,height] duration-200 ease-out group-data-[compact]/panel:size-10 motion-reduce:transition-none sm:size-[4.5rem] sm:group-data-[compact]/panel:size-10"
          style={discAccent(b.slug)}
        >
          <Illustration name={b.slug} decorative className="h-auto w-[76%]" />
        </span>
        {/* Room on the right for the controls in the panel's corner. */}
        <div className="min-w-0 flex-1 pr-12 lg:pr-24">
          <h2
            id={titleId}
            // Wraps at full size (a long title on a narrow or zoomed screen is never cut short);
            // one line only in the slim bar.
            className="text-[1.75rem] leading-tight font-semibold tracking-tight text-balance break-words transition-[font-size] duration-200 ease-out group-data-[compact]/panel:truncate group-data-[compact]/panel:text-lg motion-reduce:transition-none sm:text-[2.25rem] sm:group-data-[compact]/panel:text-lg"
          >
            {b.title}
          </h2>
          <p className="mt-0.5 text-sm font-medium text-foreground/70 transition-[font-size] duration-200 ease-out group-data-[compact]/panel:mt-0 group-data-[compact]/panel:truncate group-data-[compact]/panel:text-xs motion-reduce:transition-none">
            {factsOf(b).join(' · ')}
          </p>
        </div>
      </div>
    </header>
  )
})

/**
 * Everything the panel scrolls: the recap, the gallery and the beats. Memoized, so the panel
 * starting to close doesn't render the whole write-up again on the first frame of its way out.
 */
export const Body = memo(function Body({
  bubble,
  story,
  skills,
  settleMs
}: {
  bubble: StoryBubble
  story: Story | null
  skills: Skill[]
  /** How long the panel takes to open (ms): nothing plays until then. */
  settleMs: number
}) {
  const media = new Map(story?.gallery.map((g) => [g.id, g]))
  return (
    <>
      <Recap bubble={bubble} skills={skills} />
      {story && story.gallery.length > 0 && (
        <Gallery items={story.gallery} settleMs={settleMs} />
      )}
      {/* The card is a layer of its own, and a solid one (will-change, on plain bg-card). When
          the write-up is flung faster than the browser can draw it, the part not drawn yet is
          then filled with the card's colour, and the text simply arrives a moment late.
          Otherwise that part is see-through, and the coloured surface behind flashes up
          through the text. */}
      <div data-card className="flex-1 bg-card will-change-transform">
        <div className="mx-auto w-full max-w-4xl space-y-12 px-5 pt-10 pb-12 sm:px-10">
          {story && story.sections.length > 0 ? (
            story.sections.map((s) => (
              <section key={s.heading}>
                <h3 className="text-title">{s.heading}</h3>
                <div className="mt-4 space-y-4 text-[1.125rem] leading-relaxed text-pretty text-foreground/90">
                  {s.blocks.map((b, i) =>
                    b.kind === 'text' ? (
                      <p key={i}>
                        <RichText text={b.text} />
                      </p>
                    ) : media.get(b.id) ? (
                      <InlineMedia key={i} item={media.get(b.id)!} />
                    ) : null
                  )}
                </div>
              </section>
            ))
          ) : (
            <p className="text-muted-foreground">
              The full story is still being written.
            </p>
          )}
        </div>
      </div>
    </>
  )
})

/** The top of the write-up, under the header: the summary, its links and the skills behind it. */
export function Recap({
  bubble: b,
  skills
}: {
  bubble: StoryBubble
  skills: Skill[]
}) {
  return (
    <div className="px-5 pt-2 pb-8 sm:px-10">
      <div className="mx-auto w-full max-w-4xl">
        <p className="text-lg text-pretty text-foreground/90 sm:text-lede">
          {b.summary}
        </p>
        {b.links.length > 0 && (
          <ul role="list" className="mt-5 flex flex-wrap gap-2">
            {b.links.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground focus-ring transition-colors hover:bg-brand hover:text-brand-foreground"
                >
                  {l.label}
                  <ArrowUpRightIcon
                    weight="bold"
                    className="size-3.5"
                    aria-hidden
                  />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {skills.length > 0 && (
          <>
            <p className="mt-6 text-xs font-medium text-foreground/70">
              Built with
            </p>
            <ul role="list" className="mt-2 flex flex-wrap gap-1.5">
              {skills.map((s) => (
                <li
                  key={s.name}
                  className="rounded-full border border-foreground/15 bg-card/60 px-3 py-1 text-sm font-medium"
                >
                  {s.name}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}

/* ---------- media ---------- */

/**
 * A clip: muted and looping, playing only while `playing`. Under reduced motion it waits for a
 * tap. Once it's going, a small button in its corner pauses it and starts it again: anything
 * that moves by itself for more than a few seconds needs a way to be stopped.
 */
export function Clip({
  item,
  playing,
  className,
  style
}: {
  item: GalleryItem
  playing: boolean
  className?: string
  style?: CSSProperties
}) {
  const video = useRef<HTMLVideoElement>(null)
  const reduce = useReducedMotion()
  const [started, setStarted] = useState(false)
  const [stopped, setStopped] = useState(false)
  useEffect(() => {
    const v = video.current
    if (!v) return
    if (playing && !stopped && (!reduce || started)) v.play().catch(() => {})
    else v.pause()
  }, [playing, reduce, started, stopped])
  // When the Story closes, the clip lets go of what it had loaded and its decoder straight away,
  // not whenever the browser next tidies up: open enough Stories in a row and those add up.
  useEffect(() => {
    const v = video.current
    return () => {
      // (Only once it has really left the page: in development React runs this once on a clip
      // that's staying, to check that effects clean up.)
      queueMicrotask(() => {
        if (!v || v.isConnected) return
        v.pause()
        v.removeAttribute('src')
        v.load()
      })
    }
  }, [])
  return (
    <span className="relative block w-fit max-w-full">
      <video
        ref={video}
        src={item.src}
        poster={item.poster ?? undefined}
        muted
        loop
        playsInline
        // With a poster to show, nothing of the clip is fetched until it first plays.
        preload={item.poster ? 'none' : 'metadata'}
        aria-label={item.caption}
        className={className}
        style={style}
      />
      {reduce && !started && (
        <button
          type="button"
          onClick={() => setStarted(true)}
          aria-label={`Play: ${item.caption}`}
          className="absolute inset-0 m-auto flex size-14 items-center justify-center rounded-full bg-background/85 text-foreground shadow-pop focus-ring"
        >
          <PlayIcon weight="fill" className="size-5" aria-hidden />
        </button>
      )}
      {(!reduce || started) && (
        <button
          type="button"
          onClick={() => setStopped((s) => !s)}
          aria-label={`${stopped ? 'Play' : 'Pause'}: ${item.caption}`}
          title={stopped ? 'Play' : 'Pause'}
          className="absolute right-2 bottom-2 flex size-8 items-center justify-center rounded-full bg-background/85 text-foreground shadow-pop focus-ring"
        >
          {stopped ? (
            <PlayIcon weight="fill" className="size-3.5" aria-hidden />
          ) : (
            <PauseIcon weight="fill" className="size-3.5" aria-hidden />
          )}
        </button>
      )}
    </span>
  )
}

/** One gallery item at its own shape: in a phone's screen, a browser window, or as it is. */
export function Framed({
  item,
  playing,
  fit
}: {
  item: GalleryItem
  playing: boolean
  /** In the gallery every slide fits inside its slide; inline, it's sized by width. */
  fit: 'height' | 'width'
}) {
  // In the gallery the picture is as large as fits its slide, whatever its shape, and its frame
  // hugs it. The slide is a size container (Gallery), so the limits are the slide's own width and
  // height less the frame's chrome: a wide screenshot on a phone is bounded by width, a phone
  // screenshot by height, and neither is stretched or letterboxed inside its frame.
  const chrome =
    item.frame === 'phone'
      ? ['10px', '10px']
      : item.frame === 'browser'
        ? ['2px', 'calc(1.5rem + 2px)']
        : ['0px', '0px']
  const sized = fit === 'height' ? 'block h-auto w-auto' : 'block h-auto w-full'
  const limits =
    fit === 'height'
      ? {
          maxWidth: `calc(100cqw - ${chrome[0]})`,
          maxHeight: `calc(100cqh - ${chrome[1]})`
        }
      : undefined
  const inner =
    item.kind === 'video' ? (
      <Clip item={item} playing={playing} className={sized} style={limits} />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={item.src}
        alt={item.caption}
        loading="lazy"
        decoding="async"
        draggable={false}
        className={sized}
        style={limits}
      />
    )
  if (item.frame === 'phone')
    return (
      <span
        className={cn(
          'block overflow-hidden rounded-[1.75rem] border-[5px] border-foreground/85 bg-foreground shadow-pop',
          fit === 'height' ? 'w-fit' : 'mx-auto w-full max-w-[13rem]'
        )}
      >
        {inner}
      </span>
    )
  if (item.frame === 'browser')
    return (
      <span
        className={cn(
          'flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-pop',
          fit === 'height' && 'w-fit'
        )}
      >
        <span
          aria-hidden
          className="flex h-6 shrink-0 items-center gap-1.5 bg-muted px-3"
        >
          <span className="size-2 rounded-full bg-foreground/20" />
          <span className="size-2 rounded-full bg-foreground/20" />
          <span className="size-2 rounded-full bg-foreground/20" />
        </span>
        <span className="block">{inner}</span>
      </span>
    )
  return inner
}

/** A gallery item pulled in among a beat's paragraphs, playing while it's on screen. */
export function InlineMedia({ item }: { item: GalleryItem }) {
  const el = useRef<HTMLElement>(null)
  const seen = useInView(el)
  return (
    <figure ref={el} className="!mt-8 !mb-8">
      <div
        className={cn(
          'story-surface relative flex justify-center rounded-xl px-6 py-8',
          item.frame === 'browser' && 'px-4 sm:px-8'
        )}
        // Painted straight into the write-up as it scrolls (globals.css): no layers of its own.
        data-flat
        style={surfaceSeed(`picture:${item.id}`)}
      >
        <Framed item={item} playing={seen} fit="width" />
      </div>
      <figcaption className="mt-2 text-sm text-muted-foreground">
        {item.caption}
      </figcaption>
    </figure>
  )
}

export function useInView(el: React.RefObject<Element | null>) {
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (!el.current) return
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), {
      threshold: 0.4
    })
    io.observe(el.current)
    return () => io.disconnect()
  }, [el])
  return seen
}

/**
 * The gallery: a slideshow of the Story's pictures and clips. It never moves on by itself: arrows,
 * a swipe, or ← and → move it, and a clip plays only while its slide is showing (and on screen).
 */
export function Gallery({
  items,
  settleMs
}: {
  items: GalleryItem[]
  /** How long the panel takes to open (ms): the first clip starts once it has. */
  settleMs: number
}) {
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  // Phone screenshots need the height. A gallery of only wide pictures is shorter on a narrow
  // screen, where they're bounded by width and a tall slide would be mostly empty.
  const tall = items.some((g) => g.frame === 'phone')
  // A clip plays only once the panel has opened (decoding video while it grows costs frames), and
  // only while the gallery is on screen, not while you're reading further down.
  const seen = useInView(track)
  const [settled, setSettled] = useState(settleMs === 0)
  useEffect(() => {
    if (settled) return
    const t = window.setTimeout(() => setSettled(true), settleMs)
    return () => window.clearTimeout(t)
  }, [settled, settleMs])

  const go = useCallback(
    (i: number) => {
      const t = track.current
      if (!t) return
      const n = Math.max(0, Math.min(items.length - 1, i))
      t.scrollTo({
        left: n * t.clientWidth,
        behavior: prefersReducedMotion() ? 'instant' : 'smooth'
      })
    },
    [items.length]
  )

  useEffect(() => {
    const t = track.current
    if (!t) return
    const onScroll = () => setIndex(Math.round(t.scrollLeft / t.clientWidth))
    t.addEventListener('scroll', onScroll, { passive: true })
    return () => t.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      if ((e.target as Element).closest('input,textarea,[contenteditable]'))
        return
      e.preventDefault()
      go(index + (e.key === 'ArrowRight' ? 1 : -1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, index])

  // An arrow disappears at its end of the gallery. If it was the one being pressed, focus moves
  // to the other arrow instead of being dropped.
  const prevArrow = useRef<HTMLButtonElement>(null)
  const nextArrow = useRef<HTMLButtonElement>(null)
  const pressed = useRef<-1 | 1 | 0>(0)
  useEffect(() => {
    const dir = pressed.current
    if (!dir) return
    const ended = dir < 0 ? index === 0 : index === items.length - 1
    if (!ended) return
    pressed.current = 0
    ;(dir < 0 ? nextArrow : prevArrow).current?.focus({ preventScroll: true })
  }, [index, items.length])

  const arrow = (dir: -1 | 1, label: string, icon: ReactNode) => (
    <button
      ref={dir < 0 ? prevArrow : nextArrow}
      type="button"
      onClick={() => {
        pressed.current = dir
        go(index + dir)
      }}
      onBlur={() => (pressed.current = 0)}
      aria-label={label}
      disabled={dir < 0 ? index === 0 : index === items.length - 1}
      className={cn(
        'absolute top-1/2 z-10 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 text-foreground shadow-pop focus-ring transition-opacity disabled:pointer-events-none disabled:opacity-0 sm:flex',
        dir < 0 ? 'left-3' : 'right-3'
      )}
    >
      {icon}
    </button>
  )

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Gallery"
      className="relative"
    >
      <div
        ref={track}
        data-swipe-x
        className={cn(
          'flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain [&::-webkit-scrollbar]:hidden',
          tall
            ? 'h-[min(30rem,62dvh)]'
            : 'h-[min(17rem,62dvh)] sm:h-[min(30rem,62dvh)]'
        )}
      >
        {items.map((g, i) => (
          <div
            key={g.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${items.length}`}
            className="flex h-full w-full shrink-0 snap-center items-center justify-center px-4 py-5 sm:px-14 sm:py-6"
          >
            <div className="[container-type:size] flex size-full items-center justify-center">
              <Framed
                item={g}
                playing={settled && seen && i === index}
                fit="height"
              />
            </div>
          </div>
        ))}
      </div>
      {items.length > 1 && (
        <>
          {arrow(
            -1,
            'Previous',
            <CaretLeftIcon weight="bold" className="size-4" aria-hidden />
          )}
          {arrow(
            1,
            'Next',
            <CaretRightIcon weight="bold" className="size-4" aria-hidden />
          )}
        </>
      )}
      <div className="flex flex-col gap-1 bg-card px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-10">
        <p
          className="min-w-0 text-sm text-pretty text-muted-foreground"
          aria-live="polite"
        >
          {items[index]?.caption}
        </p>
        {items.length > 1 && (
          // Each dot sits in a 24px button: the dot is what you see, the button what you hit.
          <div className="-mx-2 flex shrink-0 flex-wrap sm:mx-0">
            {items.map((g, i) => (
              <button
                key={g.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Show ${i + 1} of ${items.length}`}
                aria-current={i === index || undefined}
                className="flex h-6 min-w-6 items-center justify-center rounded-full px-0.5 focus-ring"
              >
                <span
                  className={cn(
                    // The clear border shows up as a real one in forced-colours mode, where
                    // background colours are dropped.
                    'h-2 rounded-full border border-transparent transition-[width,background-color] duration-300 motion-reduce:transition-none',
                    i === index
                      ? 'w-5 bg-foreground forced-colors:bg-[Highlight]'
                      : 'w-2 bg-foreground/50'
                  )}
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
