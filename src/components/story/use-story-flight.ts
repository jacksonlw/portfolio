import {
  useEffect,
  useLayoutEffect,
  type CSSProperties,
  type RefObject
} from 'react'
import { prefersReducedMotion } from '@/components/site/overlay'
import type { StoryBubble } from './story-panel'

/* eslint-disable react-hooks/immutability -- the panel's refs come in as arguments, which the
   compiler takes as frozen; the effects below write to the elements they point at, as they did
   inside StoryPanel. */
/*
 * The Story panel's flight: growing out of its bubble's disc on open, and shrinking back into it
 * on close. StoryPanel calls useStoryFlight with its refs; nothing here renders.
 */

export const OPEN_MS = 340
const CLOSE_MS = 320
/**
 * The one curve the panel moves on, both ways: a quick spring with a slight bounce (damping 0.76,
 * about 2.5% past its mark, then settled). 0 → 1 over t in 0…1; it's most of the way there by a
 * third of the run, so the morph reads as fast, and the rest is the settle.
 */
function spring(t: number) {
  if (t <= 0) return 0
  if (t >= 1) return 1
  const z = 0.76
  const w = (2 * Math.PI) / 0.7
  const wd = w * Math.sqrt(1 - z * z)
  return (
    1 -
    Math.exp(-z * w * t) *
      (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t))
  )
}
/**
 * One frame of the panel between its resting box (p = 0) and the disc (p = 1): moved so its
 * center sits on the disc's, and clipped toward a circle `rim` wider than the disc. No stretch,
 * no spin: a rounded box becoming a circle. Past either end (the spring's bounce) the shape holds
 * (the circle is never cut smaller than the disc) and only the give shows: opening, the card
 * swells a touch past its size; closing, the circle rides a few pixels past the bubble and back.
 */
function between(
  to: DOMRect,
  radius: number,
  disc: DOMRect,
  p: number,
  rim = 0
) {
  const dx = disc.left + disc.width / 2 - (to.left + to.width / 2)
  const dy = disc.top + disc.height / 2 - (to.top + to.height / 2)
  const shape = Math.min(1, Math.max(0, p))
  const ix = ((to.width - disc.width) / 2 - rim) * shape
  const iy = ((to.height - disc.height) / 2 - rim) * shape
  const r = radius + (disc.width / 2 + rim - radius) * shape
  const swell = 1 + Math.max(0, -p) * 0.6
  return {
    transform: `translate(${dx * p}px, ${dy * p}px) scale(${swell})`,
    clipPath: `inset(${iy}px ${ix}px round ${r}px)`
  }
}
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
/** How the bloom starts out: not in the page (showBloom brings it in for the morph). */
export const BLOOM_OFF: CSSProperties = { display: 'none' }

/** Every copy of the bubble's disc (the board's, the column's, a sheet chip's). */
const discEls = (slug: string) => [
  ...document.querySelectorAll<HTMLElement>(`[data-disc="${CSS.escape(slug)}"]`)
]

/** The disc on screen right now, if it can be seen: the one the panel grows from and lands in. */
function visibleDisc(slug: string) {
  let best: { el: HTMLElement; rect: DOMRect } | null = null
  for (const el of discEls(slug)) {
    const r = el.getBoundingClientRect()
    const seen =
      r.width > 0 &&
      r.bottom > 0 &&
      r.right > 0 &&
      r.top < innerHeight &&
      r.left < innerWidth
    if (seen && (!best || r.width > best.rect.width)) best = { el, rect: r }
  }
  return best
}

/**
 * While its Story is open the bubble's disc is gone from the constellation: it has become the
 * panel. It comes back when the panel lands in it.
 */
const hideDiscs = (slug: string, hidden: boolean) =>
  discEls(slug).forEach((el) => (el.style.opacity = hidden ? '0' : ''))

/**
 * Puts an exact copy of the bubble's disc (its rim, glow, lit state and drawing, at its on-screen
 * size) at the middle of the panel. Clipped down to the disc's circle, the panel then *is* the
 * disc, so the hand-off to and from the real one is seamless.
 */
function placeReplica(
  slot: HTMLElement | null,
  disc: HTMLElement,
  rect: DOMRect
) {
  if (!slot) return
  const copy = disc.cloneNode(true) as HTMLElement
  copy.removeAttribute('data-disc')
  copy.removeAttribute('data-hit')
  copy.classList.remove('constellation-drift')
  copy.style.opacity = ''
  copy.style.transition = 'none'
  copy.style.flex = 'none'
  copy.style.position = 'relative'
  // What the disc takes from where it sits on the board: which way the light falls on it and how
  // far the board has shrunk it. Without these the copy is lit from the top left, and the light
  // jumps round the disc at the hand-off.
  const from = getComputedStyle(disc)
  for (const name of ['--lx', '--ly', '--node-k', '--text-k']) {
    const value = from.getPropertyValue(name)
    if (value) copy.style.setProperty(name, value)
  }
  // The board scales its nodes to the screen; match what's actually drawn.
  copy.style.scale = String(rect.width / (disc.offsetWidth || rect.width))
  slot.replaceChildren(copy)
}

/** Keeps the copy's lit ring in step with the real disc, so nothing changes at the hand-off. */
function syncReplica(slot: HTMLElement | null, disc: HTMLElement) {
  const copy = slot?.firstElementChild as HTMLElement | null | undefined
  if (!copy) return
  const cls = disc.className.replace(/\bconstellation-drift\b/, '')
  if (copy.className !== cls) copy.className = cls
  if (disc.hasAttribute('data-lit')) copy.setAttribute('data-lit', '')
  else copy.removeAttribute('data-lit')
}

/**
 * How far past the disc the clip opens once the panel has landed on it, to let the copy's shadow
 * and lit ring back in before the real disc takes over (px).
 */
const RIM = 28
const EASE_OUT = (x: number) => 1 - (1 - x) ** 3
/** How far into the close the panel has become the disc; the rest lets the shadow back in. */
const LANDED = 0.5

/**
 * The keyframes that take the panel from the disc's spot and size to its own resting box `to`:
 * a circle exactly the disc's size, opening out into the card. Sampled along the spring, so the
 * bounce is in them and they play with a linear easing.
 */
function morph(to: DOMRect, radius: number, disc: DOMRect) {
  const N = 40
  return Array.from({ length: N + 1 }, (_, i) =>
    between(to, radius, disc, 1 - spring(i / N))
  )
}

/**
 * The bloom (the disc's colour and its copy, over the whole panel) is only in the page while the
 * panel is growing or shrinking. The rest of the time it's display: none, not merely clear.
 */
function showBloom(el: HTMLElement | null) {
  if (el) el.style.display = 'flex'
  return el
}
const hideBloom = (el: HTMLElement | null) => {
  if (el) el.style.display = 'none'
}

const radiusOf = (el: HTMLElement) =>
  parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0

type Ref<T> = RefObject<T | null>

export function useStoryFlight({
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
}: {
  bubble: StoryBubble
  instant: boolean
  stepped?: 'prev' | 'next'
  closing: boolean
  onClosed: () => void
  panel: Ref<HTMLDivElement>
  scrim: Ref<HTMLDivElement>
  bloom: Ref<HTMLDivElement>
  bloomBg: Ref<HTMLDivElement>
  replica: Ref<HTMLDivElement>
  surface: Ref<HTMLDivElement>
  content: Ref<HTMLDivElement>
  controls: Ref<HTMLDivElement>
  closeBtn: Ref<HTMLButtonElement>
  prevBtn: Ref<HTMLButtonElement>
  nextBtn: Ref<HTMLButtonElement>
}) {
  // Open: grow out of the bubble, the disc's colour giving way to the page as the text fades in.
  useLayoutEffect(() => {
    const el = panel.current
    if (!el) return
    // Stepped here from another Story: focus stays on the button that was pressed, if this
    // Story has one too.
    const first =
      (stepped === 'prev' && prevBtn.current) ||
      (stepped === 'next' && nextBtn.current) ||
      closeBtn.current
    first?.focus({ preventScroll: true })
    hideDiscs(bubble.slug, true)
    if (stepped) {
      // The new write-up eases in where the last one was.
      const fade = prefersReducedMotion()
        ? undefined
        : content.current?.animate(
            { opacity: [0, 1] },
            { duration: 180, easing: 'ease-out' }
          )
      return () => {
        fade?.cancel()
        hideDiscs(bubble.slug, false)
      }
    }
    if (instant) return
    const found = prefersReducedMotion() ? null : visibleDisc(bubble.slug)
    const disc = found?.rect
    if (found) placeReplica(replica.current, found.el, found.rect)
    let bloomFade: Animation | undefined
    const anims: (Animation | undefined)[] = [
      scrim.current?.animate(
        { opacity: [0, 1] },
        { duration: OPEN_MS * 0.6, easing: 'ease-out' }
      )
    ]
    if (!disc)
      anims.push(
        el.animate({ opacity: [0, 1] }, { duration: 200, easing: 'ease-out' })
      )
    else
      anims.push(
        el.animate(morph(el.getBoundingClientRect(), radiusOf(el), disc), {
          duration: OPEN_MS,
          easing: 'linear'
        }),
        // The bubble's drawing is gone almost at once; the panel is what you watch.
        (bloomFade = showBloom(bloom.current)?.animate(
          { opacity: [1, 0] },
          { duration: 100, easing: 'ease-out' }
        )),
        content.current?.animate(
          { opacity: [0, 1] },
          { duration: 200, delay: 70, easing: EASE, fill: 'backwards' }
        )
      )
    // Once it has faded, the bloom is taken out altogether (until the close): left in place at
    // no opacity it would still be two more panel-sized layers for the browser to carry.
    const bloomEl = bloom.current
    if (bloomFade) bloomFade.onfinish = () => hideBloom(bloomEl)
    // Measured from where things sit at rest, so a second run (React's dev double-mount) starts clean.
    return () => {
      anims.forEach((a) => a?.cancel())
      hideBloom(bloomEl)
      hideDiscs(bubble.slug, false)
    }
    // Only the first opening of this panel grows; a re-render never replays it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Close: shrink back into the bubble (or fade, under reduced motion or with it off screen).
  useEffect(() => {
    if (!closing) return
    const el = panel.current
    if (!el) return onClosed()
    const found = prefersReducedMotion() ? null : visibleDisc(bubble.slug)
    // Everything leaves from where it is, not from where it would have been at rest. Closed
    // while it's still opening (a quick second click, Escape straight after), the panel is a
    // small circle near its bubble, the scrim half there and the text not yet in: starting the
    // way out from "fully open" would flash the whole Story up for a frame first.
    const opacityNow = (node: Element | null) =>
      node ? Number(getComputedStyle(node).opacity) : 1
    const opening = el
      .getAnimations()
      .find((a) => a.playState === 'running' && !(a instanceof CSSTransition))
    // How far toward the disc the panel still is (0 at rest, 1 the disc itself).
    const p0 = opening
      ? Math.min(
          1,
          Math.max(0, 1 - spring(Number(opening.currentTime ?? 0) / OPEN_MS))
        )
      : 0
    // The less there is left to shrink, the less time it takes.
    const ms = CLOSE_MS * Math.max(0.4, 1 - p0)
    scrim.current?.animate(
      { opacity: [opacityNow(scrim.current), 0] },
      { duration: ms * 0.6, easing: 'ease-out', fill: 'forwards' }
    )
    let raf = 0
    let fallback = 0
    let done = false
    const finish = () => {
      if (done) return
      done = true
      cancelAnimationFrame(raf)
      window.clearTimeout(fallback)
      // The real disc is back and the panel gone in the same frame: React takes a moment to
      // remove it, and until then the copy would sit on top of the disc, doubling its glow.
      hideDiscs(bubble.slug, false)
      if (el.parentElement) el.parentElement.style.visibility = 'hidden'
      onClosed()
    }
    if (found) {
      const textNow = opacityNow(content.current)
      const bloomNow =
        bloom.current?.style.display === 'none' ? 0 : opacityNow(bloom.current)
      // The opening, if it's still under way, is dropped (the loop below carries on from where
      // it had got to, p0), and the panel is measured where it rests. Only the opening is
      // dropped, not a change of size still easing along (to or from filling the window):
      // cancelling that would jump the panel to the size it was heading for.
      for (const a of el.getAnimations())
        if (!(a instanceof CSSTransition)) a.cancel()
      // (On a short screen the panel itself scrolls: back to its top, where the copy is drawn.)
      el.scrollTop = 0
      const to = el.getBoundingClientRect()
      const radius = radiusOf(el)
      // Instead it stops at the size it has right now: the clip below is worked out against
      // this box, and a box still changing under it would land a circle that isn't the disc's.
      Object.assign(el.style, {
        transition: 'none',
        flex: 'none',
        width: `${to.width}px`,
        maxWidth: 'none',
        height: `${to.height}px`,
        borderRadius: `${radius}px`
      })
      placeReplica(replica.current, found.el, found.rect)
      // (If it was still fading out from the opening, that's dropped, and with it the hiding
      // that was to follow.)
      bloom.current?.getAnimations().forEach((a) => a.cancel())
      // The disc's colour and drawing come up fast, so it's the bubble that comes home.
      showBloom(bloom.current)?.animate(
        { opacity: [bloomNow, 1] },
        { duration: ms * 0.3, easing: 'ease-out', fill: 'forwards' }
      )
      // Driven frame by frame rather than as fixed keyframes: the disc keeps drifting (and leaning
      // toward the cursor) while hidden, so each frame aims at where it is now, and the panel ends
      // exactly on top of the real disc.
      // The text goes at once (the disc's colour is coming up over it anyway).
      content.current?.animate(
        { opacity: [textNow, 0] },
        { duration: ms * 0.25, fill: 'forwards' }
      )
      if (controls.current) controls.current.style.visibility = 'hidden'
      const start = performance.now()
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / ms))
        // First the panel becomes the disc: it stays solid the whole way down, ending as a circle
        // exactly the disc's size with the copy filling it, so there is never a ring of panel
        // round the bubble. Only then, with nothing of the panel left to see, is its fill dropped
        // and the clip eased open a little, letting the copy's shadow back in softly. By the time
        // the real disc takes over, the two look the same.
        const landed = t >= LANDED
        const rim = landed ? RIM * EASE_OUT((t - LANDED) / (1 - LANDED)) : 0
        Object.assign(
          el.style,
          between(
            to,
            radius,
            found.el.getBoundingClientRect(),
            p0 + (1 - p0) * spring(t),
            rim
          )
        )
        el.style.backgroundColor = landed ? 'transparent' : ''
        el.style.borderColor = 'transparent'
        el.style.boxShadow = 'none'
        if (bloomBg.current) bloomBg.current.style.opacity = landed ? '0' : ''
        if (surface.current) surface.current.style.opacity = landed ? '0' : ''
        syncReplica(replica.current, found.el)
        if (t >= 1) finish()
        else raf = requestAnimationFrame(step)
      }
      // The first step is taken here and now, not on the next frame: the opening was dropped
      // just above, and a frame drawn before the loop's first would show the panel at rest.
      step(start)
    } else {
      const fade = el.animate(
        { opacity: [opacityNow(el), 0] },
        { duration: 180, easing: 'ease-in', fill: 'forwards' }
      )
      fade.onfinish = finish
    }
    // Never left stuck if frames stop coming (a background tab): it simply closes.
    fallback = window.setTimeout(finish, ms + 400)
    return () => {
      done = true
      cancelAnimationFrame(raf)
      window.clearTimeout(fallback)
    }
    // The refs are the panel's own and never change; the list is as it was inside StoryPanel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing, bubble.slug, onClosed])
}
