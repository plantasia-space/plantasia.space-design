"use client"

import * as React from 'react'

import { useTimelineDrag } from './use-timeline-drag'
import type { TimelineViewportValue } from '../types'

/** Proposed new geometry for a moved/trimmed block — seconds, before the app snaps/clamps. */
export interface BlockGeometry {
  startSec: number
  endSec: number
}

export interface UseBlockGestureOptions {
  id: string
  startSec: number
  endSec: number
  viewport: TimelineViewportValue
  /** Body drag → proposed `{startSec,endSec}` (both edges shifted). Enables body grab. */
  onMove?: (id: string, next: BlockGeometry) => void
  /** Edge drag → proposed seconds for the dragged edge. Enables the trim handles. */
  onTrim?: (id: string, edge: 'start' | 'end', sec: number) => void
  /** Click (no drag) → select. Additive when shift is held. */
  onSelect?: (id: string, additive: boolean) => void
  /**
   * Row height (px) of a lane — the unit the body drag's vertical movement is quantised
   * against. Required (with {@link onCrossTrack}) to enable cross-track dragging.
   */
  rowHeight?: number
  /**
   * Body drag END (vertical) → proposed `rowDelta` (negative = up, positive = down),
   * fired only when the cumulative vertical movement crosses half a {@link rowHeight}.
   * Enables vertical tracking on the body drag alongside the horizontal {@link onMove}.
   */
  onCrossTrack?: (id: string, rowDelta: number) => void
  /**
   * Grid snap for the proposed start/edge seconds — applied to BOTH the live preview AND the
   * committed value, so the clip visibly snaps to the grid as it's dragged (video-editor feel).
   * Identity (or omitted) = no snap. The app owns the grid decision (ADR-003) and passes the
   * function in so the kit can preview the same snap it will commit.
   */
  snapSec?: (sec: number) => number
  /** Minimum block length (seconds) a trim may not cross. Default 0.05. */
  minLenSec?: number
  /**
   * Commit the move/trim intent LIVE on every pointer-move (not only on release). Off by default:
   * a clip commits once on release so the app does one snap/clamp/persist + one timeline rebuild.
   * Opt in for cheap targets — e.g. a loop range, where the app expects the value to track the cursor
   * as the top ruler-draw does. The single release commit still fires (idempotent final).
   */
  live?: boolean
}

/**
 * Live, drag-local geometry the block renders at while a gesture is in flight — so the block
 * tracks the cursor 1:1 WITHOUT waiting on an app round-trip. `null` when not dragging (render
 * the committed `startSec`/`endSec` props instead).
 */
export interface BlockPreview {
  startSec: number
  endSec: number
  /** Vertical pixel offset for a cross-track body drag (0 otherwise) — translateY the block. */
  offsetY: number
}

export interface BlockGesture {
  /** True while the body is being dragged (for cursor / data-dragging styling). */
  dragging: boolean
  /** Where to render the block RIGHT NOW: the live preview while dragging, else `null`. */
  preview: BlockPreview | null
  /** Spread on the block body element. */
  bodyProps: {
    onPointerDown: (e: React.PointerEvent) => void
    onClick: (e: React.MouseEvent) => void
  }
  /** Spread on the left/start edge handle — `undefined` when `onTrim` is unset. */
  trimStartProps?: { onPointerDown: (e: React.PointerEvent) => void }
  /** Spread on the right/end edge handle — `undefined` when `onTrim` is unset. */
  trimEndProps?: { onPointerDown: (e: React.PointerEvent) => void }
}

/**
 * useBlockGesture — the shared move/trim/select controller for a positioned block
 * ({@link Clip}, {@link AudioClip}, and any custom block). Standard video-editor (DaVinci /
 * Premiere) clip-drag: the block follows the cursor **1:1 and locally** (a {@link BlockPreview}
 * the component renders at, no app re-render per move), snaps to the app's grid as it moves, and
 * **commits exactly ONCE on release** — so the app does one snap/clamp/persist (+ one timeline
 * rebuild), never one per pointer-move. Body drag shifts both edges (and tracks the vertical axis
 * for cross-track moves); the two edge handles trim one edge each. Emits INTENT only (proposed
 * seconds); the app commits (ADR-003).
 *
 * Click vs. drag: nothing commits until the pointer passes the drag threshold, and a completed
 * drag suppresses the trailing select-click (the flag clears on the next body pointer-down, which
 * always precedes a genuine select-click — a post-drag click often never fires because the pointer
 * releases off the block).
 */
export function useBlockGesture({ id, startSec, endSec, viewport, onMove, onTrim, onSelect, rowHeight, onCrossTrack, snapSec, minLenSec = 0.05, live = false }: UseBlockGestureOptions): BlockGesture {
  // Anchor geometry at pointer-down. Because we no longer commit per-move, the props don't change
  // mid-drag, but snapshotting keeps the gesture self-contained and correct across any re-render.
  const origin = React.useRef<BlockGeometry>({ startSec, endSec })
  const snapshot = () => {
    origin.current = { startSec, endSec }
  }
  const didDrag = React.useRef(false)
  const markDragged = () => {
    didDrag.current = true
  }
  const snap = React.useCallback((sec: number) => (snapSec ? snapSec(sec) : sec), [snapSec])

  // Live preview geometry (drag-local). Rendered by the component so the block tracks the cursor
  // without any app round-trip; cleared on release once the commit lands.
  const [preview, setPreview] = React.useState<BlockPreview | null>(null)

  // Cross-track is opt-in: only when BOTH a row height and handler are supplied does the body drag
  // also track the vertical axis (started on movement in either direction) and emit a quantised row
  // delta on release. Absent these, behaviour is X-only.
  const crossTrack = !!(rowHeight && onCrossTrack)

  const move = useTimelineDrag({
    viewport,
    enabled: !!onMove,
    axis: crossTrack ? 'both' : 'x',
    onDragStart: snapshot,
    onDrag: (s) => {
      const len = origin.current.endSec - origin.current.startSec
      const start = snap(origin.current.startSec + s.deltaSec)
      setPreview({ startSec: start, endSec: start + len, offsetY: crossTrack ? s.deltaPxY : 0 })
      if (live) onMove?.(id, { startSec: start, endSec: start + len })
    },
    onDragEnd: (s) => {
      markDragged()
      const len = origin.current.endSec - origin.current.startSec
      const start = snap(origin.current.startSec + s.deltaSec)
      // ONE commit on release: the final time, plus (if it crossed half a row) the track change.
      onMove?.(id, { startSec: start, endSec: start + len })
      if (crossTrack && Math.abs(s.deltaPxY) >= rowHeight! / 2) {
        const rowDelta = Math.round(s.deltaPxY / rowHeight!)
        if (rowDelta !== 0) onCrossTrack!(id, rowDelta)
      }
      setPreview(null)
    },
  })
  const trimStart = useTimelineDrag({
    viewport,
    enabled: !!onTrim,
    onDragStart: snapshot,
    onDrag: (s) => {
      const start = Math.min(snap(origin.current.startSec + s.deltaSec), origin.current.endSec - minLenSec)
      setPreview({ startSec: start, endSec: origin.current.endSec, offsetY: 0 })
      if (live) onTrim?.(id, 'start', start)
    },
    onDragEnd: (s) => {
      markDragged()
      const start = Math.min(snap(origin.current.startSec + s.deltaSec), origin.current.endSec - minLenSec)
      onTrim?.(id, 'start', start)
      setPreview(null)
    },
  })
  const trimEnd = useTimelineDrag({
    viewport,
    enabled: !!onTrim,
    onDragStart: snapshot,
    onDrag: (s) => {
      const end = Math.max(snap(origin.current.endSec + s.deltaSec), origin.current.startSec + minLenSec)
      setPreview({ startSec: origin.current.startSec, endSec: end, offsetY: 0 })
      if (live) onTrim?.(id, 'end', end)
    },
    onDragEnd: (s) => {
      markDragged()
      const end = Math.max(snap(origin.current.endSec + s.deltaSec), origin.current.startSec + minLenSec)
      onTrim?.(id, 'end', end)
      setPreview(null)
    },
  })

  const edge = (handler: (e: React.PointerEvent) => void) => (e: React.PointerEvent) => {
    e.stopPropagation() // don't also start a body move
    handler(e)
  }

  return {
    dragging: move.dragging || trimStart.dragging || trimEnd.dragging,
    preview,
    bodyProps: {
      onPointerDown: (e) => {
        didDrag.current = false
        move.onPointerDown(e)
      },
      onClick: (e) => {
        if (didDrag.current) {
          didDrag.current = false
          return
        }
        onSelect?.(id, e.shiftKey)
      },
    },
    trimStartProps: onTrim ? { onPointerDown: edge(trimStart.onPointerDown) } : undefined,
    trimEndProps: onTrim ? { onPointerDown: edge(trimEnd.onPointerDown) } : undefined,
  }
}
