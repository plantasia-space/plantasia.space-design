"use client"

import * as React from 'react'

import { useOptionalViewport } from '../components/timeline-viewport'
import type { TimelineViewportValue } from '../types'

/** Live state of an in-progress timeline drag, reported on every pointer move. */
export interface TimelineDragState {
  /** Cumulative x movement (px) since pointer-down. */
  deltaPx: number
  /** Cumulative y movement (px) since pointer-down — the vertical axis (track reorder). */
  deltaPxY: number
  /** {@link deltaPx} converted to seconds at the current zoom (`deltaPx / pxPerSec`). */
  deltaSec: number
  /**
   * Lane-relative seconds under the pointer at pointer-down. Absolute (origin-aware)
   * only when a `laneRef` is supplied; otherwise `0` (delta-based gestures don't need it).
   */
  fromSec: number
  /** Lane-relative seconds under the pointer right now (`fromSec + deltaSec`). */
  pointerSec: number
}

export interface UseTimelineDragOptions {
  /** Explicit viewport; falls back to the ambient {@link TimelineViewport} context. */
  viewport?: TimelineViewportValue | null
  /**
   * The scrolling lane element, for gestures that need ABSOLUTE pointer seconds
   * (loop-draw, marquee, scrub). Omit for delta-only gestures (move/trim/pan/resize).
   */
  laneRef?: React.RefObject<HTMLElement | null>
  onDragStart?: (s: TimelineDragState, e: React.PointerEvent) => void
  onDrag?: (s: TimelineDragState, e: PointerEvent) => void
  onDragEnd?: (s: TimelineDragState, e: PointerEvent) => void
  /**
   * Pixels the pointer must travel before a press becomes a drag, so a plain click
   * (select) still fires without starting a drag. Default 3.
   */
  threshold?: number
  /**
   * Which axis the {@link threshold} gates on — the gesture's primary direction.
   * `'x'` (default) for time-axis gestures (move/trim/loop/pan); `'y'` for the vertical
   * track-reorder gesture; `'both'` to start on movement in either direction. Only the
   * threshold test changes — `deltaPx`/`deltaPxY` are always both reported.
   */
  axis?: 'x' | 'y' | 'both'
  /** Turn the gesture off (e.g. when no move/trim handler is wired). Default true. */
  enabled?: boolean
}

/** Spread `onPointerDown` onto the grabbable element; read `dragging` for live styling. */
export interface TimelineDragHandle {
  onPointerDown: (e: React.PointerEvent) => void
  dragging: boolean
}

/**
 * useTimelineDrag — the kit's one gesture primitive. Captures a pointer drag, converts
 * movement to seconds through the shared viewport, and reports cumulative deltas so a
 * component can translate the proposed seconds into an INTENT callback (move, trim, pan,
 * loop draw/resize, marquee). Pure GUI: it computes geometry and never commits — the app
 * receives the intent and decides snap/clamp/persist (ADR-003).
 *
 * Click vs. drag: nothing fires until the pointer passes `threshold` px, so an element
 * can also carry an `onClick` (e.g. select) without the two colliding.
 */
export function useTimelineDrag(options: UseTimelineDragOptions = {}): TimelineDragHandle {
  const { viewport, laneRef, onDragStart, onDrag, onDragEnd, threshold = 3, axis = 'x', enabled = true } = options
  // Optional: a pure-pixel gesture (e.g. a marquee) can run without a viewport — then the
  // seconds fields (deltaSec/fromSec/pointerSec) report 0.
  const vp = useOptionalViewport(viewport)

  const [dragging, setDragging] = React.useState(false)
  // pointerId of the in-flight drag, or null. Serializes gestures so a second pointer
  // (multi-touch on the same element) can't corrupt the one already in progress.
  const activePointer = React.useRef<number | null>(null)
  // Teardown for the in-flight drag's window listeners — so an unmount mid-drag doesn't
  // leak them (they'd otherwise live until a matching pointerup that may never come).
  const teardown = React.useRef<(() => void) | null>(null)
  React.useEffect(() => () => teardown.current?.(), [])

  // Latest values in a ref so the window listeners (bound once per drag) always read
  // current zoom / handlers. Written in an effect (not during render) so a discarded
  // concurrent render can't mutate it.
  const latest = React.useRef({ vp, laneRef, onDrag, onDragEnd, threshold, axis })
  React.useEffect(() => {
    latest.current = { vp, laneRef, onDrag, onDragEnd, threshold, axis }
  })

  const onPointerDown = React.useCallback(
    (e: React.PointerEvent) => {
      if (!enabled || e.button !== 0 || activePointer.current != null) return
      activePointer.current = e.pointerId
      const startX = e.clientX
      const startY = e.clientY
      const vp0 = latest.current.vp
      const laneLeft = latest.current.laneRef?.current?.getBoundingClientRect().left ?? null
      const fromSec = vp0 && laneLeft != null ? vp0.pxToSec(startX - laneLeft) : 0
      let started = false

      const stateAt = (clientX: number, clientY: number): TimelineDragState => {
        const deltaPx = clientX - startX
        const deltaPxY = clientY - startY
        // Guard a missing/zero/NaN zoom (no viewport, or a not-yet-measured 0px
        // container) → the seconds fields stay 0; pixel deltas still flow.
        const pps = latest.current.vp?.pxPerSec
        const deltaSec = pps ? deltaPx / pps : 0
        return { deltaPx, deltaPxY, deltaSec, fromSec, pointerSec: fromSec + deltaSec }
      }

      // Has the gesture's gating axis moved past the threshold? (deltaPx/deltaPxY are
      // always both reported; only this start-test cares about direction.)
      const passedThreshold = (s: TimelineDragState) => {
        const t = latest.current.threshold
        if (latest.current.axis === 'y') return Math.abs(s.deltaPxY) >= t
        if (latest.current.axis === 'both') return Math.hypot(s.deltaPx, s.deltaPxY) >= t
        return Math.abs(s.deltaPx) >= t
      }

      const handleMove = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return
        const s = stateAt(ev.clientX, ev.clientY)
        if (!started) {
          if (!passedThreshold(s)) return
          started = true
          setDragging(true)
        }
        latest.current.onDrag?.(s, ev)
      }

      const detach = () => {
        window.removeEventListener('pointermove', handleMove)
        window.removeEventListener('pointerup', handleUp)
        window.removeEventListener('pointercancel', handleUp)
        activePointer.current = null
        teardown.current = null
      }

      const handleUp = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return
        const wasDragging = started
        detach()
        if (wasDragging) {
          setDragging(false)
          latest.current.onDragEnd?.(stateAt(ev.clientX, ev.clientY), ev)
        }
      }

      teardown.current = detach
      window.addEventListener('pointermove', handleMove)
      window.addEventListener('pointerup', handleUp)
      window.addEventListener('pointercancel', handleUp)
      onDragStart?.(stateAt(startX, startY), e)
    },
    // onDragStart is read at bind time; the rest flow through `latest`.
    [enabled, onDragStart],
  )

  return { onPointerDown, dragging }
}
