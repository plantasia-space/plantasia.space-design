// One requestAnimationFrame for every loader, orb and typing Terminal line on the page, at 30
// frames a second (the figures move on 0.9–5.6 s cycles; more frames would only cost). A figure
// is on the clock only while it is on screen, and the loop stops when nothing is on it.

import { prepare, resetCanvasFont, resetInks, toInk, type DrawFn, type Ink } from './paint'

type FrameFn = (now: number) => void

/** The lib's animation frame interval, as the anatomy figures use. */
const FRAME_MS = 1000 / 30

const subs = new Set<FrameFn>()
let raf = 0
let last = 0

function loop(now: number): void {
  raf = 0
  if (!subs.size) return
  raf = requestAnimationFrame(loop)
  // A few ms of slack so a 60 Hz display lands on every other frame, not every third.
  if (document.hidden || (last && now - last < FRAME_MS - 3)) return
  last = now
  subs.forEach((fn) => fn(now))
}

/** Run `fn` on every frame (30 a second) until the returned function is called. */
export function onFrame(fn: FrameFn): () => void {
  subs.add(fn)
  if (!raf && typeof requestAnimationFrame !== 'undefined') raf = requestAnimationFrame(loop)
  return () => {
    subs.delete(fn)
    if (!subs.size && raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }
}

/** The person asked for less motion: figures show one still frame, words appear whole. */
export function prefersReducedMotion(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** The moment a still figure shows: every one of them reads well here. */
export const STILL_T = 2.3

/** Canvases are drawn at most at twice their CSS size. */
const MAX_DPR = 2

interface Figure {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  draw: DrawFn
  size: number
  start: number
  ink: Ink | null
  still: boolean
  /** Held on its current frame by the caller (a finished bud): off the clock until let go. */
  held: boolean
  visible: boolean
  /** On the clock (on screen and moving). */
  tick: FrameFn | null
}

const figures = new Map<Element, Figure>()
let io: IntersectionObserver | null | undefined

function play(f: Figure): void {
  if (f.still || f.held || !f.visible || f.tick) return
  const tick = (now: number): void => paint(f, now)
  f.tick = tick
  onFrame(tick)
}

function pause(f: Figure): void {
  if (!f.tick) return
  subs.delete(f.tick)
  f.tick = null
  if (!subs.size && raf) {
    cancelAnimationFrame(raf)
    raf = 0
  }
}

function observeVisibility(f: Figure): void {
  if (io === undefined) {
    io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            for (const e of entries) {
              const fig = figures.get(e.target)
              if (!fig) continue
              fig.visible = e.isIntersecting
              ;(e.isIntersecting ? play : pause)(fig)
            }
          })
        : null
  }
  io?.observe(f.canvas)
}

// A theme change can move every colour and the title font: read them again. One watcher for every
// figure, on the theme's own switches only (not <html style>, which apps write while dragging),
// and gone when the last figure is.
let stopTheme: (() => void) | null = null

function refreshAll(): void {
  resetCanvasFont()
  resetInks()
  figures.forEach((f) => {
    f.ink = null
    if (f.still) paint(f, 0)
  })
}

function watchTheme(): void {
  if (stopTheme || typeof MutationObserver === 'undefined') return
  const mo = new MutationObserver(refreshAll)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
  const mql = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: dark)') : null
  mql?.addEventListener?.('change', refreshAll)
  stopTheme = () => {
    mo.disconnect()
    mql?.removeEventListener?.('change', refreshAll)
  }
}

let fontsWatched = false

function watchFonts(): void {
  if (fontsWatched || typeof document === 'undefined' || !document.fonts) return
  fontsWatched = true
  // The title font may arrive after the first frames; still figures draw again with it.
  document.fonts.ready.then(() => {
    resetCanvasFont()
    figures.forEach((f) => f.still && paint(f, 0))
  })
}

function paint(f: Figure, now: number): void {
  if (!f.ink) f.ink = toInk(getComputedStyle(f.canvas).color)
  const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1)
  const px = Math.round(f.size * dpr)
  if (f.canvas.width !== px) f.canvas.width = f.canvas.height = px
  const c = f.ctx
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.clearRect(0, 0, f.size, f.size)
  prepare(c, f.ink)
  f.draw(c, f.size, f.still ? STILL_T : Math.max(0, (now - f.start) / 1000))
}

/** A canvas a figure is drawn into, frame by frame. */
export interface AnimatedCanvas {
  /** Draw another figure from the next frame on; its time keeps running. */
  setDraw(draw: DrawFn): void
  setSize(size: number): void
  /** Read the canvas's colour again (after its `color` changed) and redraw. */
  refresh(): void
  /** Draw a still figure again, after something its drawing reads changed. Moving ones need nothing. */
  redraw(): void
  /** Hold the figure on the frame it shows now (off the clock), or let it move again. */
  hold(on: boolean): void
  destroy(): void
}

/**
 * Draw `draw` into `canvas` at `size` CSS px, on the shared clock. The ink is the canvas's own
 * CSS `color`, so a figure takes `currentColor` unless the caller sets one (an entity colour).
 * Time starts at 0 when it mounts, so each appearance begins at the start of its loop.
 */
export function animateCanvas(canvas: HTMLCanvasElement, opts: { draw: DrawFn; size: number }): AnimatedCanvas {
  const ctx = canvas.getContext('2d')
  const style = (size: number): void => {
    canvas.style.width = `${size}px`
    canvas.style.height = `${size}px`
  }
  style(opts.size)
  if (!ctx) return { setDraw() {}, setSize: style, refresh() {}, redraw() {}, hold() {}, destroy() {} }

  const f: Figure = {
    canvas,
    ctx,
    draw: opts.draw,
    size: opts.size,
    start: performance.now(),
    ink: null,
    still: prefersReducedMotion(),
    held: false,
    visible: true,
    tick: null,
  }
  figures.set(canvas, f)
  watchTheme()
  watchFonts()
  // Drawn once now, so nothing is blank before the first frame or while off screen.
  paint(f, f.start)
  play(f)
  observeVisibility(f)

  const redraw = (): void => {
    if (f.still) paint(f, 0)
  }

  return {
    setDraw(draw) {
      f.draw = draw
      redraw()
    },
    setSize(size) {
      f.size = size
      style(size)
      redraw()
    },
    refresh() {
      f.ink = null
      redraw()
    },
    redraw,
    hold(on) {
      if (f.held === on) return
      f.held = on
      if (on) {
        pause(f)
        if (!f.still) paint(f, performance.now())
      } else play(f)
    },
    destroy() {
      pause(f)
      io?.unobserve(canvas)
      figures.delete(canvas)
      if (!figures.size) {
        stopTheme?.()
        stopTheme = null
      }
    },
  }
}
