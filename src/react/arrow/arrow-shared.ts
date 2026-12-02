// Small internals shared by the DOM-drawn arrow controls (Keys / Range / Multislider /
// Envelope in ../modules) and the canvas ones (Knob / Slider / Switch). Not part of the public
// barrel — the contract lives in `types.ts`.

import * as React from "react"

/**
 * Split a semicolon colour list into slots, falling back per slot to `defaults`.
 * Values are used as-is in CSS (so `var(--token)` and `color-mix(...)` work and
 * follow theme changes for free — no resolve step like the canvas controls need).
 */
export function colorSlots(colors: string | undefined, defaults: readonly string[]): string[] {
  const parts = (colors ?? "").split(";").map(s => s.trim())
  return defaults.map((d, i) => parts[i] || d)
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// The canvas controls resolve their colours to computed values, so they repaint when the theme
// moves: a `.dark` class on <html>, or the system scheme. One watcher for every control on the
// page, not one per control.
let themeVersion = 0
const themeListeners = new Set<() => void>()
let stopWatchingTheme: (() => void) | null = null

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener)
  if (!stopWatchingTheme && typeof window !== "undefined") {
    const bump = () => {
      themeVersion += 1
      themeListeners.forEach(notify => notify())
    }
    const mo = new MutationObserver(bump)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    const mql = window.matchMedia?.("(prefers-color-scheme: dark)")
    mql?.addEventListener?.("change", bump)
    stopWatchingTheme = () => {
      mo.disconnect()
      mql?.removeEventListener?.("change", bump)
    }
  }
  return () => {
    themeListeners.delete(listener)
    if (!themeListeners.size) {
      stopWatchingTheme?.()
      stopWatchingTheme = null
    }
  }
}

const getThemeVersion = () => themeVersion

/** Moves on every theme change: a dependency that re-resolves a control's colours. */
export function useThemeVersion(): number {
  return React.useSyncExternalStore(subscribeTheme, getThemeVersion, getThemeVersion)
}

/**
 * Colours (`var(--…)`, relative colours, anything CSS takes) as computed against `anchor`, the
 * control's own theme scope. Every probe goes in before the first read, so the page recalculates
 * its styles once per control instead of once per colour; they go in one hidden holder, so the
 * anchor gains a single child for the moment it takes.
 */
export function resolveColors(parts: readonly string[], anchor: HTMLElement): string[] {
  const holder = document.createElement("span")
  holder.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden"
  const probes = parts.map(c => {
    const probe = document.createElement("span")
    probe.style.color = c
    return probe
  })
  holder.append(...probes)
  anchor.appendChild(holder)
  const out = probes.map((probe, i) => getComputedStyle(probe).color || parts[i])
  holder.remove()
  return out
}

/** Snap `v` to the grid `lo + k·step` (no-op for a missing or non-positive step). */
export function snapTo(v: number, lo: number, step: number | undefined): number {
  if (!step || step <= 0) return v
  const snapped = Math.round((v - lo) / step) * step + lo
  const decimals = (step.toString().split(".")[1] || "").length
  return parseFloat(snapped.toFixed(Math.min(decimals, 6)))
}

/** What a control accepts right now: min…max, narrowed by a limit. */
export function acceptedSpan(min: number, max: number, limit?: readonly [number, number] | null): [number, number] {
  return [Math.max(min, limit?.[0] ?? min), Math.min(max, limit?.[1] ?? max)]
}

/**
 * A key or wheel step of `delta` from `current`, where `land` is every rule the control applies (its
 * step, a snap, a limit). A step that would land back where it started, or behind it, carries on in
 * the direction pressed to the next value `land` gives, never past the accepted end `span`. Starts
 * from `from` (default current + delta). Null when there is nowhere to go: already at the end, or a
 * value outside a narrowed limit pressed further away from it.
 */
export function stepOn(
  current: number,
  delta: number,
  land: (v: number) => number,
  span: readonly [number, number],
  from = current + delta,
): number | null {
  if (delta === 0) return null
  const dir = Math.sign(delta)
  const edge = dir > 0 ? span[1] : span[0]
  if ((current - edge) * dir >= 0) return null
  const stuck = (v: number) => (land(v) - current) * dir <= 0
  let next = from
  for (let i = 0; stuck(next); i++) {
    const further = next + delta
    if (i >= 10000 || (further - edge) * dir > Math.abs(delta)) return null
    next = further
  }
  return next
}

/**
 * Stops a drag. `stop()` just detaches (unmount); `stop({ end: true })` ends it
 * as if released — the control's end handler runs, so it can commit.
 */
export type StopDrag = (opts?: { end?: boolean }) => void

/**
 * Follow a drag on `window` until release. Tracking the window (not pointer
 * capture) keeps the drag going anywhere on screen and always ends it — even
 * when the button is let go outside the control. Pass the `pointerId` that
 * started the drag so a second finger can neither steer nor end it.
 */
export function startWindowDrag(
  onMove: (e: PointerEvent) => void,
  onEnd: (e: PointerEvent | null) => void,
  pointerId?: number,
): StopDrag {
  const mine = (e: PointerEvent) => pointerId === undefined || e.pointerId === pointerId
  const move = (e: PointerEvent) => {
    if (!mine(e)) return
    e.preventDefault()
    onMove(e)
  }
  const up = (e: PointerEvent) => {
    if (!mine(e)) return
    stop({ end: true }, e)
  }
  const blur = () => stop({ end: true })
  let done = false
  const stop = (opts?: { end?: boolean }, e: PointerEvent | null = null) => {
    if (done) return
    done = true
    window.removeEventListener("pointermove", move)
    window.removeEventListener("pointerup", up)
    window.removeEventListener("pointercancel", up)
    window.removeEventListener("blur", blur)
    if (opts?.end) onEnd(e)
  }
  window.addEventListener("pointermove", move, { passive: false })
  window.addEventListener("pointerup", up)
  window.addEventListener("pointercancel", up)
  window.addEventListener("blur", blur)
  return opts => stop(opts)
}

/**
 * Bind a wheel handler that can keep the page from scrolling. React attaches `onWheel` as a passive
 * listener, so `preventDefault()` in it is ignored and the page (or the panel around the control)
 * scrolls while the control turns. This binds a native non-passive listener on `ref`'s element and
 * always calls the latest `onWheel`, so the handler may close over the current render.
 */
export function useWheelHandler(ref: React.RefObject<HTMLElement | null>, onWheel: (e: WheelEvent) => void) {
  const handlerRef = React.useRef(onWheel)
  handlerRef.current = onWheel
  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const listener = (e: WheelEvent) => handlerRef.current(e)
    el.addEventListener("wheel", listener, { passive: false })
    return () => el.removeEventListener("wheel", listener)
  }, [ref])
}

/**
 * Run a handler the consumer passed alongside the control's own. The consumer's runs first; the
 * control's still runs unless the consumer's own handler called `preventDefault()` (an event
 * something else had already prevented behaves as if no consumer handler were passed).
 * Spreading the consumer's props after the control's handlers would instead replace them and
 * break dragging or keys.
 */
export function composeHandlers<E extends React.SyntheticEvent>(
  theirs: ((e: E) => void) | undefined,
  ours: ((e: E) => void) | undefined,
): ((e: E) => void) | undefined {
  if (!theirs) return ours
  if (!ours) return theirs
  return (e: E) => {
    const preventedBefore = e.defaultPrevented
    theirs(e)
    if (preventedBefore || !e.defaultPrevented) ours(e)
  }
}

/**
 * Like composeHandlers, but the control's handler always runs. For cleanup and bookkeeping the
 * consumer must not be able to skip: ending a drag, tracking hover.
 */
export function chainHandlers<E extends React.SyntheticEvent>(
  theirs: ((e: E) => void) | undefined,
  ours: (e: E) => void,
): (e: E) => void {
  if (!theirs) return ours
  return (e: E) => {
    theirs(e)
    ours(e)
  }
}

/** Detect a double press from pointerdown timestamps (preventDefault on pointerdown eats dblclick). */
export function makeDoublePress(windowMs = 300) {
  const last = { at: 0, key: "" as string | number }
  return (key: string | number): boolean => {
    const now = Date.now()
    const hit = now - last.at < windowMs && last.key === key
    last.at = hit ? 0 : now
    last.key = key
    return hit
  }
}

/**
 * An element's box in its own CSS pixels, and how a transform above it maps that box to the
 * screen (e.g. a module panel whose row is scaled down to fit a phone). Size a canvas from
 * `width` / `height`, and turn a pointer into local pixels with `(clientX - left) / scaleX`:
 * `getBoundingClientRect()` alone is already scaled, so a canvas sized from it shrinks twice.
 */
export function localBox(el: HTMLElement) {
  const rect = el.getBoundingClientRect()
  const width = el.offsetWidth || rect.width
  const height = el.offsetHeight || rect.height
  return {
    width,
    height,
    left: rect.left,
    top: rect.top,
    scaleX: width > 0 && rect.width > 0 ? rect.width / width : 1,
    scaleY: height > 0 && rect.height > 0 ? rect.height / height : 1,
  }
}

/**
 * Canvas sizing + painting for the canvas controls. `measure` sizes the backing store (a layout
 * read, and a canvas reset) — it runs on mount, on resize, and when its own identity changes
 * (geometry props). `draw` only paints: a value change redraws without re-measuring and without
 * rebuilding the observer, which a knob driven every frame would otherwise do ~3× per value.
 */
export function useCanvasPaint(
  containerRef: React.RefObject<HTMLElement | null>,
  measure: () => void,
  draw: () => void,
) {
  const drawRef = React.useRef(draw)
  drawRef.current = draw

  React.useEffect(() => {
    measure()
    drawRef.current()
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      measure()
      drawRef.current()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [containerRef, measure])

  React.useEffect(() => {
    draw()
  }, [draw])
}
