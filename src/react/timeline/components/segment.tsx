"use client"

import * as React from 'react'

import { cn } from '../../utils'
import { formatClock } from '../format'
import { useResolvedViewport } from './timeline-viewport'
import { useTimelineDrag } from '../hooks/use-timeline-drag'
import type { TimelineViewportValue } from '../types'

/** Proposed new export range (seconds) for a moved segment, before the app snaps/clamps. */
export interface SegmentMoveIntent {
  inSec: number
  outSec: number
}

export interface SegmentProps extends Omit<React.ComponentProps<'div'>, 'onDrag'> {
  /** Export In/Out range in seconds. */
  inSec: number
  outSec: number
  viewport?: TimelineViewportValue | null
  /** Show In/Out edge handles (default true). */
  handles?: boolean
  /** Center caption (default "drag to move"). */
  caption?: React.ReactNode
  /** Drag the band body to move the whole range — proposed `{inSec,outSec}` (app commits). */
  onMove?: (next: SegmentMoveIntent) => void
  /** Drag an In/Out handle — proposed seconds for that edge (app enforces min/clamp). */
  onTrim?: (edge: 'in' | 'out', sec: number) => void
}

/**
 * Segment — the export In/Out band on the segment row: an accent-outlined region with
 * In/Out edge handles and a center caption, positioned through the shared viewport.
 * Pairs with a dimming overlay outside the range (compose that separately). Emits intent
 * only — `onMove`/`onTrim` report PROPOSED seconds; the app snaps/clamps/persists
 * (ADR-003). Place in a `position:relative` lane.
 */
export function Segment({ inSec, outSec, viewport, handles = true, caption = 'drag to move', onMove, onTrim, className, style, ...props }: SegmentProps) {
  const vp = useResolvedViewport(viewport)

  // Anchor the range at pointer-down so cumulative deltas survive app re-renders mid-drag.
  const origin = React.useRef<SegmentMoveIntent>({ inSec, outSec })
  const snapshot = () => {
    origin.current = { inSec, outSec }
  }
  // Live, drag-local range so the band tracks the cursor 1:1 without an app round-trip; the app
  // commits ONCE on release (one snap/clamp/persist + one timeline rebuild, not one per move).
  const [preview, setPreview] = React.useState<SegmentMoveIntent | null>(null)

  const move = useTimelineDrag({
    viewport: vp,
    enabled: !!onMove,
    onDragStart: snapshot,
    onDrag: (s) => setPreview({ inSec: origin.current.inSec + s.deltaSec, outSec: origin.current.outSec + s.deltaSec }),
    onDragEnd: (s) => {
      onMove?.({ inSec: origin.current.inSec + s.deltaSec, outSec: origin.current.outSec + s.deltaSec })
      setPreview(null)
    },
  })
  const trimIn = useTimelineDrag({
    viewport: vp,
    enabled: !!onTrim,
    onDragStart: snapshot,
    onDrag: (s) => setPreview({ inSec: origin.current.inSec + s.deltaSec, outSec: origin.current.outSec }),
    onDragEnd: (s) => {
      onTrim?.('in', origin.current.inSec + s.deltaSec)
      setPreview(null)
    },
  })
  const trimOut = useTimelineDrag({
    viewport: vp,
    enabled: !!onTrim,
    onDragStart: snapshot,
    onDrag: (s) => setPreview({ inSec: origin.current.inSec, outSec: origin.current.outSec + s.deltaSec }),
    onDragEnd: (s) => {
      onTrim?.('out', origin.current.outSec + s.deltaSec)
      setPreview(null)
    },
  })

  // While dragging, render the band (and its In/Out readout) at the live preview; else the props.
  const dispIn = preview ? preview.inSec : inSec
  const dispOut = preview ? preview.outSec : outSec
  const { left, width } = vp.rectFor(dispIn, dispOut)

  const onEdgePointerDown = (handler: (e: React.PointerEvent) => void) => (e: React.PointerEvent) => {
    e.stopPropagation() // don't also start a body move
    handler(e)
  }

  return (
    <div
      data-slot="timeline-segment"
      data-dragging={move.dragging || trimIn.dragging || trimOut.dragging || undefined}
      onPointerDown={onMove ? move.onPointerDown : undefined}
      className={cn(
        'absolute top-1/2 flex h-4 -translate-y-1/2 items-center justify-between rounded-full border border-primary/50 bg-primary/10 px-2.5 font-mono text-[8px] text-primary',
        onMove && 'cursor-grab data-[dragging]:cursor-grabbing',
        className,
      )}
      style={{ left, width, ...style }}
      {...props}
    >
      <span>In {formatClock(dispIn)}</span>
      <span className="text-foreground">{caption}</span>
      <span>Out {formatClock(dispOut)}</span>
      {handles && (
        <>
          <span
            data-slot="timeline-segment-handle"
            data-edge="in"
            onPointerDown={onTrim ? onEdgePointerDown(trimIn.onPointerDown) : undefined}
            className={cn(
              'absolute -left-px top-1/2 h-5 w-1.5 -translate-y-1/2 rounded-sm bg-primary',
              onTrim && 'cursor-ew-resize',
            )}
          />
          <span
            data-slot="timeline-segment-handle"
            data-edge="out"
            onPointerDown={onTrim ? onEdgePointerDown(trimOut.onPointerDown) : undefined}
            className={cn(
              'absolute -right-px top-1/2 h-5 w-1.5 -translate-y-1/2 rounded-sm bg-primary',
              onTrim && 'cursor-ew-resize',
            )}
          />
        </>
      )}
    </div>
  )
}
