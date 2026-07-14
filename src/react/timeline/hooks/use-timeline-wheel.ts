"use client"

import * as React from 'react'

/** Clamp helper kept local so the hook stays dependency-free. */
function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v))
}

export interface UseTimelineWheelOptions {
  /** Element the wheel is captured on (the scroll viewport / timeline body). */
  targetRef: React.RefObject<HTMLElement | null>
  /** Current zoom (px per second) — the basis for the next zoom step. */
  pxPerSec: number
  /** Zoom clamps (px per second). */
  min?: number
  max?: number
  /** Wheel-delta → zoom-factor sensitivity (default 0.0015; higher = faster zoom). */
  sensitivity?: number
  /**
   * Zoom intent (ctrl/meta/alt + wheel, or trackpad pinch which sets `ctrlKey`). Receives
   * the clamped next `pxPerSec` and the pointer's `clientX`; the app applies it and
   * re-anchors so the time under the pointer stays put (the kit owns no layout — ADR-003).
   */
  onZoom?: (nextPxPerSec: number, pointer: { clientX: number }) => void
  /** Pan intent (shift + wheel). Receives a signed px delta for the app to scroll by. */
  onPan?: (deltaPx: number) => void
  /** Turn the gesture off. Default true. */
  enabled?: boolean
}

/**
 * useTimelineWheel — wheel zoom (centered, via the app's re-anchor) + shift-wheel pan, as
 * INTENT. Binds a NON-passive native `wheel` listener (React's synthetic onWheel is passive,
 * so `preventDefault` there is a no-op) and emits the proposed zoom/pan; the app owns the
 * commit + the re-anchor math, since only it knows whether it pans by scroll or by origin.
 *
 * Modifiers: ctrl/meta/alt (and trackpad pinch, which the browser reports as `ctrlKey`)
 * zoom; shift pans horizontally. A plain wheel is left alone (native scroll).
 */
export function useTimelineWheel({ targetRef, pxPerSec, min = 4, max = 240, sensitivity = 0.0015, onZoom, onPan, enabled = true }: UseTimelineWheelOptions): void {
  // Listeners bind once; read live values through a ref to avoid re-binding each render.
  const latest = React.useRef({ min, max, sensitivity, onZoom, onPan })
  React.useEffect(() => {
    latest.current = { min, max, sensitivity, onZoom, onPan }
  })

  // Optimistic current zoom: prop is authoritative (synced below), but each emit advances
  // it immediately so rapid wheel/pinch events COMPOUND instead of recomputing from a
  // stale base (the prop only catches up after React commits + the effect flushes).
  const live = React.useRef(pxPerSec)
  React.useEffect(() => {
    live.current = pxPerSec
  }, [pxPerSec])

  React.useEffect(() => {
    const el = targetRef.current
    if (!el || !enabled) return

    const handler = (e: WheelEvent) => {
      const { min, max, sensitivity, onZoom, onPan } = latest.current
      if ((e.ctrlKey || e.metaKey || e.altKey) && onZoom) {
        e.preventDefault() // stop the browser page-zoom / scroll
        const next = clamp(live.current * Math.exp(-e.deltaY * sensitivity), min, max)
        if (next !== live.current) {
          live.current = next
          onZoom(next, { clientX: e.clientX })
        }
      } else if (e.shiftKey && onPan) {
        e.preventDefault()
        // Trackpads report horizontal intent on deltaX; mice put it on deltaY under shift.
        onPan(e.deltaX !== 0 ? e.deltaX : e.deltaY)
      }
    }

    el.addEventListener('wheel', handler, { passive: false })
    return () => el.removeEventListener('wheel', handler)
  }, [targetRef, enabled])
}
