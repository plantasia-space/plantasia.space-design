"use client"

import * as React from 'react'

import { cn } from '../../utils'
import { useResolvedViewport } from './timeline-viewport'
import { useTimelineDrag } from '../hooks/use-timeline-drag'
import type { TimelineViewportValue } from '../types'

export interface SlipClipProps {
  /** The fixed region (clip) on the timeline — the output window. It stays put while the content slips. */
  startSec: number
  endSec: number
  /**
   * Source time shown at the region's LEFT edge — the "slip" in-point. Dragging the content changes
   * this. May be NEGATIVE (the region starts before the source = a lead-in of silence).
   */
  sourceInSec: number
  /** Total source-content duration (seconds) — the full thing that slides under the region. */
  sourceDurationSec: number
  viewport?: TimelineViewportValue | null
  /**
   * Clamp bounds for the emitted `sourceInSec`. Default keeps the region FULLY covered by the source
   * (no silence): `min = 0` and `max = sourceDuration − regionDuration`. Pass a negative `minSourceInSec`
   * to allow a silent lead-in, or a larger `maxSourceInSec` to allow trailing silence.
   */
  minSourceInSec?: number
  maxSourceInSec?: number
  /** Slip intent — the proposed `sourceInSec` as the content is dragged (the app clamps + persists). */
  onSlip?: (sourceInSec: number) => void
  /**
   * The source content drawn to FILL its full-source rect at true scale (e.g. a `<Waveform>`). It's
   * rendered twice — dimmed across the whole source for context, and bright inside the fixed region
   * window — so the user sees the whole take and exactly which slice is kept.
   */
  children: React.ReactNode
  className?: string
}

/**
 * SlipClip — the **slip** tool (DAW/NLE "slip edit"): a fixed region/clip on the timeline with the
 * source content sliding UNDERNEATH it. The region's position + size don't move; dragging the body
 * moves the *content* (`onSlip` → a new source in-point, which may go negative for a silent lead-in),
 * choosing which part of the take lands in the output window. Presentation + intent only (ADR-003) —
 * the app commits. Place in a `position:relative` lane; pair the region with whatever chrome you want.
 */
export function SlipClip({
  startSec,
  endSec,
  sourceInSec,
  sourceDurationSec,
  viewport,
  // Default = the region stays fully within the source (no silence at either edge).
  minSourceInSec = 0,
  maxSourceInSec = Math.max(0, sourceDurationSec - (endSec - startSec)),
  onSlip,
  children,
  className,
}: SlipClipProps) {
  const vp = useResolvedViewport(viewport)
  const region = vp.rectFor(startSec, endSec)

  // Anchor the in-point at pointer-down so cumulative deltas survive app re-renders mid-drag.
  const origin = React.useRef(sourceInSec)
  // Live, drag-local in-point so the take slides under the region 1:1 without an app round-trip; the
  // app commits ONCE on release (one clamp/persist + one rebuild, not one per pointer-move).
  const [preview, setPreview] = React.useState<number | null>(null)
  const proposed = (deltaSec: number) => Math.max(minSourceInSec, Math.min(maxSourceInSec, origin.current - deltaSec))
  const drag = useTimelineDrag({
    viewport: vp,
    enabled: !!onSlip,
    onDragStart: () => { origin.current = sourceInSec },
    // Drag the content RIGHT (deltaSec > 0) → earlier audio sits under the region → in-point drops.
    onDrag: (s) => setPreview(proposed(s.deltaSec)),
    onDragEnd: (s) => { onSlip?.(proposed(s.deltaSec)); setPreview(null) },
  })

  // The full source at true scale: its t=0 sits at timeline (startSec - sourceInSec), so the source
  // point `sourceInSec` lands exactly at the region's left edge. Use the live preview while dragging.
  const dispSourceInSec = preview != null ? preview : sourceInSec
  const srcLeftSec = startSec - dispSourceInSec
  const source = vp.rectFor(srcLeftSec, srcLeftSec + sourceDurationSec)

  return (
    <div
      data-slot="slip-clip"
      data-dragging={drag.dragging || undefined}
      onPointerDown={onSlip ? drag.onPointerDown : undefined}
      className={cn('absolute inset-y-0 left-0 right-0 touch-none', onSlip && 'cursor-grab data-[dragging]:cursor-grabbing', className)}
    >
      {/* dim full source — the out-of-region context (the part of the take that won't be kept) */}
      <div className="pointer-events-none absolute inset-y-0 opacity-30" style={{ left: source.left, width: source.width }}>
        {children}
      </div>
      {/* the fixed region window — the SAME content, bright, clipped to [startSec, endSec] */}
      <div
        className="pointer-events-none absolute inset-y-0 overflow-hidden rounded-md border border-primary bg-primary/5"
        style={{ left: region.left, width: region.width }}
      >
        <div className="absolute inset-y-0" style={{ left: source.left - region.left, width: source.width }}>
          {children}
        </div>
      </div>
    </div>
  )
}
