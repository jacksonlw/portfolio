'use client'

import {
  ArrowsInSimpleIcon,
  ArrowsOutSimpleIcon,
  CaretLeftIcon,
  CaretRightIcon,
  XIcon
} from '@phosphor-icons/react/ssr'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import {
  useBodyLock,
  useFocusTrap,
  useSwipeToClose
} from '@/components/site/overlay'
import { discAccent } from '@/components/skills/disc'
import { type Project, type Skill, type WorkNode } from '@/content/profile'
import type { Story } from '@/content/types'
import { cn } from '@/lib/cn'
import { Body, Heading } from './story-content'
import { BLOOM_OFF, OPEN_MS, useStoryFlight } from './use-story-flight'

/*
 * A bubble's Story: the long write-up it opens into. The bubble's own disc grows out from where it
 * sits into the panel (a centered card from `lg`, the whole screen below that), and shrinks back
 * into it on close. The top recaps what hovering showed (what it is, when, the summary, links and
 * the skills behind it), then the gallery, then the beats, with pictures pulled in among the
 * paragraphs. Closes with its ✕, Escape, a click outside it, Back, or (on phones) a swipe down.
 *
 * Its header and footer stay put while the write-up scrolls between them. The header names the
 * Story (its disc, title and what it was) and holds the controls, and shrinks to a slim bar once
 * you scroll; the footer steps to the previous and next Story. From `lg` the card can be opened
 * up to fill the window.
 *
 * For the keyboard and screen readers it's a modal dialog: focus moves into it and stays there
 * (Tab goes round its controls; the page behind is inert, see Constellation), the write-up is a
 * stop of its own so the arrow keys can scroll it, and focus goes back to the bubble on close.
 * On a short screen (`short:`, a phone on its side or a window zoomed far in) the header and
 * footer stop being fixed and the whole panel scrolls as one, so they never crowd out the text.
 */

export type StoryBubble = (Project | WorkNode) & { kind: 'project' | 'work' }

/** How much of the foot of the write-up the surface is cut away from, once the card covers it (px). */
const FOOT_STRIP = 200
/** How far the card comes up over that strip before the cut is made (px). */
const FOOT_LEAD = 240
/** How long after opening a click outside the panel is ignored (ms): a double-click's worth. */
const OUTSIDE_GRACE_MS = 400

export function StoryPanel({
  bubble,
  story,
  skills,
  instant,
  stepped,
  full,
  onToggleFull,
  prev,
  next,
  onStep,
  closing,
  onRequestClose,
  onClosed
}: {
  bubble: StoryBubble
  story: Story | null
  /** The skills used in it, shown as chips in the recap. */
  skills: Skill[]
  /** Opened from a link, not a click: it's simply there, with no growing out of the bubble. */
  instant: boolean
  /** Reached with previous or next from another Story: which one, so focus stays on it. */
  stepped?: 'prev' | 'next'
  /** Filling the window (from `lg`) instead of sitting as a card. */
  full: boolean
  onToggleFull: () => void
  /** The Stories either side of this one, if any. */
  prev: StoryBubble | null
  next: StoryBubble | null
  onStep: (slug: string, dir: 'prev' | 'next') => void
  /** Set once something asks it to close: it plays its way out, then calls onClosed. */
  closing: boolean
  onRequestClose: () => void
  onClosed: () => void
}) {
  const panel = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const bloom = useRef<HTMLDivElement>(null)
  const replica = useRef<HTMLDivElement>(null)
  const bloomBg = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const scrim = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const controls = useRef<HTMLDivElement>(null)
  const prevBtn = useRef<HTMLButtonElement>(null)
  const nextBtn = useRef<HTMLButtonElement>(null)
  const titleId = `story-${bubble.slug}-title`

  // A click outside the panel closes it, but not one that lands in the first moments: the second
  // click of a double-click on the bubble falls on the scrim the first one just put up, and
  // would otherwise shut the Story as it opens (a blink of scrim and panel, then nothing).
  const [openedAt] = useState(() =>
    typeof performance === 'undefined' ? 0 : performance.now()
  )
  const closeFromOutside = useCallback(() => {
    if (performance.now() - openedAt > OUTSIDE_GRACE_MS) onRequestClose()
  }, [openedAt, onRequestClose])

  useBodyLock(true)
  useFocusTrap(panel, !closing)
  useSwipeToClose(panel, scrim, !closing, onRequestClose, scroller)

  // Once the write-up is scrolled the header shrinks to a slim bar. It grows back only at the
  // very top: the gap between the two marks keeps it from flickering as its own change in height
  // moves what's under it.
  const [compact, setCompact] = useState(false)
  // The write-up's end can come up off the footer for a moment: pulled past its end where the
  // browser lets it bounce, or when the header shrinks under a scroll that's already at the end.
  // Nothing covers the surface in that gap, so along the foot of the write-up the surface is cut
  // away, leaving the panel's plain card colour there.
  //
  // It's only cut once the card has come well up over that strip, where nobody can see it happen,
  // and scrolling does no more than flip between the two (cut, whole). Where the strip is and
  // when to flip are measured when the layout changes, never during a scroll: a style written on
  // every scroll event has the browser paint and commit on every frame of the scroll, and the
  // tiles coming into view wait behind that work and show blank.
  const trim = useRef({ cut: '', from: Infinity, on: '' })
  const applyTrim = useCallback(() => {
    const t = trim.current
    const want = (scroller.current?.scrollTop ?? 0) > t.from ? t.cut : ''
    if (want === t.on || !surface.current) return
    t.on = want
    surface.current.style.clipPath = want
  }, [])
  const measureTrim = useCallback(() => {
    const el = panel.current
    const area = scroller.current
    const card = content.current?.querySelector('[data-card]')
    if (!el || !area || !card) return
    const top = el.getBoundingClientRect().top
    // Where the strip starts, and where the card sits with the write-up at its top.
    const strip = area.getBoundingClientRect().bottom - top - FOOT_STRIP
    const cardTop = card.getBoundingClientRect().top + area.scrollTop - top
    trim.current.cut = `inset(0 0 ${Math.max(0, Math.round(el.clientHeight - strip))}px 0)`
    trim.current.from = cardTop - strip + FOOT_LEAD
    applyTrim()
  }, [applyTrim])
  useLayoutEffect(() => {
    measureTrim()
    const ro = new ResizeObserver(measureTrim)
    for (const el of [
      panel.current,
      content.current,
      panel.current?.querySelector('header')
    ])
      if (el) ro.observe(el)
    return () => ro.disconnect()
  }, [measureTrim])
  const onScroll = useCallback(() => {
    const y = scroller.current?.scrollTop ?? 0
    setCompact((c) => (y > 32 ? true : y < 4 ? false : c))
    applyTrim()
  }, [applyTrim])

  // Open and close: growing out of the bubble and back into it.
  useStoryFlight({
    bubble,
    instant,
    stepped,
    closing,
    onClosed,
    panel,
    scrim,
    bloom,
    bloomBg,
    replica,
    surface,
    content,
    controls,
    closeBtn,
    prevBtn,
    nextBtn
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onRequestClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onRequestClose])

  const stepper = (
    to: StoryBubble | null,
    dir: 'prev' | 'next',
    ref: React.RefObject<HTMLButtonElement | null>
  ) =>
    to ? (
      <button
        ref={ref}
        type="button"
        onClick={() => onStep(to.slug, dir)}
        className={cn(
          'flex min-w-0 items-center gap-2 rounded-full py-1.5 focus-ring transition-colors hover:bg-muted',
          dir === 'prev'
            ? 'pr-4 pl-2 text-left'
            : 'flex-row-reverse pr-2 pl-4 text-right'
        )}
      >
        {dir === 'prev' ? (
          <CaretLeftIcon
            weight="bold"
            className="size-4 shrink-0"
            aria-hidden
          />
        ) : (
          <CaretRightIcon
            weight="bold"
            className="size-4 shrink-0"
            aria-hidden
          />
        )}
        <span className="min-w-0">
          <span className="block text-xs leading-tight font-medium text-muted-foreground">
            {dir === 'prev' ? 'Previous' : 'Next'}
          </span>
          <span className="block truncate text-sm leading-tight font-semibold">
            {to.title}
          </span>
        </span>
      </button>
    ) : (
      <span />
    )

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 motion-reduce:transition-none lg:flex lg:items-center lg:justify-center lg:transition-[padding] lg:duration-300',
        full ? 'lg:p-0' : 'lg:p-4'
      )}
      onClick={(e) => e.target === e.currentTarget && closeFromOutside()}
    >
      <div
        ref={scrim}
        aria-hidden
        onClick={closeFromOutside}
        // Blurred only where the page shows around the card: from `lg`, and not while the Story
        // fills the window. Otherwise the panel covers the whole screen, and a blur nobody can
        // see would still be worked out on every frame.
        className={cn(
          'absolute inset-0 bg-[rgb(12_13_16/0.45)]',
          !full && 'lg:backdrop-blur-[2px]'
        )}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-compact={compact || undefined}
        className={cn(
          'group/panel relative flex h-full w-full flex-col overflow-hidden bg-card text-card-foreground shadow-pop will-change-transform motion-reduce:transition-none lg:border lg:transition-[max-width,height,border-radius] lg:duration-300 short:block short:overflow-x-hidden short:overflow-y-auto short:overscroll-contain',
          // A little larger than the write-up alone needs: the header and footer are always there.
          full
            ? 'lg:h-[100dvh] lg:max-w-[100vw] lg:rounded-none lg:border-transparent'
            : 'lg:h-[min(62rem,calc(100dvh-2rem))] lg:max-w-4xl lg:rounded-[2rem] lg:border-border'
        )}
        style={discAccent(bubble.slug)}
      >
        {/* The grained gradient the bubble's disc wears, grown to the panel's size. It stays put:
            the header, the summary and the gallery all sit straight on this one layer, so they're
            always the same picture (scrolled, or pulled past the top), and the write-up's card
            scrolls up over it. */}
        <div
          ref={surface}
          aria-hidden
          className="story-surface pointer-events-none absolute inset-0 -z-10"
        />
        {/* The controls: fixed in the panel's corner, so they never move as the header shrinks. */}
        <div
          ref={controls}
          className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-3 z-30 flex gap-1.5 short:sticky short:h-0 short:justify-end short:pr-3"
        >
          <button
            type="button"
            onClick={onToggleFull}
            // The name stays put and aria-pressed carries the state (not both changing at once).
            aria-label="Full screen"
            title={full ? 'Exit full screen' : 'Full screen'}
            aria-pressed={full}
            className="round-btn hidden size-10 items-center justify-center rounded-full bg-card/80 text-foreground focus-ring backdrop-blur hover:bg-muted lg:flex"
          >
            {full ? (
              <ArrowsInSimpleIcon
                weight="bold"
                className="size-4"
                aria-hidden
              />
            ) : (
              <ArrowsOutSimpleIcon
                weight="bold"
                className="size-4"
                aria-hidden
              />
            )}
          </button>
          <button
            ref={closeBtn}
            type="button"
            onClick={onRequestClose}
            aria-label="Close"
            title="Close"
            className="round-btn flex size-10 items-center justify-center rounded-full bg-card/80 text-foreground focus-ring backdrop-blur hover:bg-muted"
          >
            <XIcon weight="bold" className="size-4" aria-hidden />
          </button>
        </div>

        <Heading bubble={bubble} titleId={titleId} />

        <div
          ref={scroller}
          onScroll={onScroll}
          // A stop for the keyboard, so the arrow keys, Page Up/Down and Space scroll the write-up
          // (the page behind is locked, and the controls above aren't inside what scrolls).
          tabIndex={0}
          role="region"
          aria-label={`${bubble.title}: the story`}
          className={cn(
            'min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring short:overflow-visible'
          )}
        >
          {/* At least as tall as the area it scrolls in, with the card taking up the slack, so a
              short write-up's card runs down to the footer. */}
          <div ref={content} className="flex min-h-full flex-col">
            <Body
              bubble={bubble}
              story={story}
              skills={skills}
              // Clips wait for the panel to finish growing before they start.
              settleMs={instant ? 0 : OPEN_MS}
            />
          </div>
        </div>

        {(prev || next) && (
          <footer className="relative z-20 shrink-0 border-t border-border bg-card px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-8">
            <nav
              aria-label="Stories"
              className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3"
            >
              {stepper(prev, 'prev', prevBtn)}
              {stepper(next, 'next', nextBtn)}
            </nav>
          </footer>
        )}

        {/* The disc's colour and drawing, filling the panel as it grows, then fading away. */}
        <div
          ref={bloom}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-40 items-center justify-center opacity-0"
          style={BLOOM_OFF}
        >
          <div ref={bloomBg} className="story-surface absolute inset-0" />
          {/* An exact copy of the bubble's disc goes here (placeReplica). */}
          <div ref={replica} className="contents" />
        </div>
      </div>
    </div>
  )
}
