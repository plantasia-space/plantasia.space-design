"use client"

import * as React from 'react'

import { useTimelineDrag } from './use-timeline-drag'
import { reorderTargetIndex, reorderShift } from '../reorder'

/** Per-row wiring the reorder hook hands back — spread onto a {@link TrackRow}'s `reorder` prop. */
export interface TrackReorderRowProps {
  /**
   * Spread on the row's drag handle (the grip): pointer-drag to reorder, plus keyboard
   * operability (focusable; ↑/↓ move the lane one slot) and the a11y role/label.
   */
  handleProps: {
    onPointerDown: (e: React.PointerEvent) => void
    onKeyDown: (e: React.KeyboardEvent) => void
    tabIndex?: number
    role: string
    'aria-label': string
  }
  /** True while THIS row is the one being dragged — elevate it and let it follow the pointer. */
  dragging?: boolean
  /** Cumulative vertical px offset to translate this row by (pointer delta, or a make-room shift). */
  offsetY?: number
  /** A make-room shift (a neighbour parting for the dragged row) — animate it, don't snap. */
  settling?: boolean
}

export interface UseTrackReorderOptions {
  /** How many lanes are in the reorderable set. */
  count: number
  /** Uniform lane height in px — maps vertical travel to whole-lane index steps. */
  rowHeight: number
  /** Commit: move the lane from `fromIndex` to `toIndex` (the app reorders its own list). */
  onReorder: (fromIndex: number, toIndex: number) => void
  /** Pixels the pointer must travel down/up before the press becomes a reorder. Default 4. */
  threshold?: number
  /** Turn reordering off. Default true. */
  enabled?: boolean
}

export interface TrackReorderHandle {
  /** Spread on lane `index`'s `TrackRow.reorder` — drag handle + live drag/shift styling. */
  rowProps: (index: number) => TrackReorderRowProps
  /** Index of the lane being dragged, or null. */
  draggingIndex: number | null
  /** Index the dragged lane would drop to, or null. */
  dropIndex: number | null
}

interface DragState {
  from: number
  to: number
  offsetY: number
}

/**
 * useTrackReorder — vertical drag-to-reorder for a stack of uniform-height lanes, the
 * sibling of {@link useBlockGesture} for the y-axis. Built on {@link useTimelineDrag}
 * (`axis: 'y'`): grabbing a lane's handle and dragging up/down lets it follow the pointer
 * while its neighbours part to make room; on release it emits `onReorder(from, to)`. Pure
 * GUI — it proposes the new order; the app commits the list change (ADR-003).
 *
 * Uniform `rowHeight` keeps the index math a single division — the common timeline case
 * (one lane height across the reorderable set). Reorder within one ordered set; mixing
 * lanes of different heights or across groups is an app concern.
 */
export function useTrackReorder({
  count,
  rowHeight,
  onReorder,
  threshold = 4,
  enabled = true,
}: UseTrackReorderOptions): TrackReorderHandle {
  const [drag, setDrag] = React.useState<DragState | null>(null)
  // The lane a pointer-down proposes (set on EVERY grip press), vs. the lane the gesture
  // actually committed to (copied from `pending` in onDragStart — which the primitive only
  // fires for an ACCEPTED press). Splitting them is what keeps a second grip press during an
  // in-flight drag (multi-touch) from corrupting the running gesture's source index: the
  // rejected press updates `pending` but never reaches onDragStart, so `from` stays put.
  const pendingIndex = React.useRef<number | null>(null)
  const fromRef = React.useRef<number | null>(null)
  // Latest count/rowHeight/onReorder for the window-bound drag closures.
  const latest = React.useRef({ count, rowHeight, onReorder })
  React.useEffect(() => {
    latest.current = { count, rowHeight, onReorder }
  })

  const targetIndex = (from: number, deltaY: number) => {
    const { count, rowHeight } = latest.current
    return reorderTargetIndex(from, deltaY, rowHeight, count)
  }

  const gesture = useTimelineDrag({
    axis: 'y',
    enabled,
    threshold,
    onDragStart: () => {
      fromRef.current = pendingIndex.current
    },
    onDrag: (s) => {
      const from = fromRef.current
      if (from == null) return
      setDrag({ from, to: targetIndex(from, s.deltaPxY), offsetY: s.deltaPxY })
    },
    onDragEnd: (s) => {
      const from = fromRef.current
      fromRef.current = null
      setDrag(null)
      if (from == null) return
      const to = targetIndex(from, s.deltaPxY)
      if (to !== from) latest.current.onReorder(from, to)
    },
  })

  const handleProps = (index: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (!enabled) return
      pendingIndex.current = index
      gesture.onPointerDown(e)
    },
    // Keyboard reorder: ↑/↓ move the lane one slot (the grabbed row keeps focus because the
    // app re-renders keyed rows, so React moves this same DOM node). The app commits.
    onKeyDown: (e: React.KeyboardEvent) => {
      if (!enabled) return
      const to = e.key === 'ArrowUp' ? index - 1 : e.key === 'ArrowDown' ? index + 1 : null
      if (to == null) return
      e.preventDefault()
      const { count, onReorder } = latest.current
      const clamped = Math.max(0, Math.min(count - 1, to))
      if (clamped !== index) onReorder(index, clamped)
    },
    tabIndex: enabled ? 0 : undefined,
    role: 'button',
    'aria-label': 'Reorder track — drag, or use the arrow keys',
  })

  const rowProps = (index: number): TrackReorderRowProps => {
    const base: TrackReorderRowProps = { handleProps: handleProps(index) }
    if (!drag) return base
    if (index === drag.from) return { ...base, dragging: true, offsetY: drag.offsetY }
    // Neighbours between the grabbed lane and the drop slot part by one lane to open the gap.
    const shift = reorderShift(index, drag.from, drag.to, rowHeight)
    return shift !== 0 ? { ...base, offsetY: shift, settling: true } : base
  }

  return { rowProps, draggingIndex: drag?.from ?? null, dropIndex: drag?.to ?? null }
}
