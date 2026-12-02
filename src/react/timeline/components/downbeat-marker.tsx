"use client"

import * as React from 'react'

import { cn } from '../../utils'
import { useTimelineDrag } from '../hooks/use-timeline-drag'
import { useResolvedViewport } from './timeline-viewport'
import type { TimelineViewportValue } from '../types'

export interface DownbeatMarkerProps extends Omit<React.ComponentProps<'div'>, 'onDrag'> {
  /** Current downbeat offset in seconds — where the marker sits on the ruler (the grid origin). */
  offsetSec: number
  /** Override the ambient viewport (else uses the nearest <TimelineViewport>). */
  viewport?: TimelineViewportValue | null
  /**
   * Snap a proposed offset to the musical grid (or any app rule). Applied to BOTH the live
   * drag preview and the committed value, so the marker lands exactly where the grid will.
   */
  snapSec?: (sec: number) => number
  /**
   * Commit the new offset (seconds, clamped to [0, duration]). Fires ONCE on release and on each
   * keyboard nudge — the app persists it (routes setGridSettings({ offsetSec })). Presence
   * enables the gesture; without it the marker is display-only and the line stays click-through.
   */
  onCommit?: (sec: number) => void
  /** Show the grab knob (default true). */
  knob?: boolean
}

/**
 * DownbeatMarker — a draggable handle on the timeline ruler marking the musical grid's downbeat
 * (the offset that becomes `tempoMap[0].startSec`). Built on the same viewport + {@link useTimelineDrag}
 * primitives as the {@link Playhead}: it positions at `secToPx(offsetSec)` so it stays registered with
 * the ruler/grid under any zoom/pan, tracks the pointer 1:1 via a local preview, snaps, and commits the
 * new offset ONCE on release (ADR-003: the kit proposes, the app persists). Render it inside a
 * `position:relative` lane (a {@link TimelineViewport} container is one).
 */
export function DownbeatMarker({
  offsetSec,
  viewport,
  snapSec,
  onCommit,
  knob = true,
  className,
  style,
  ...props
}: DownbeatMarkerProps) {
  const vp = useResolvedViewport(viewport)

  const clampSnap = React.useCallback(
    (sec: number) => {
      const snapped = snapSec ? snapSec(sec) : sec
      return Math.min(vp.durationSec, Math.max(0, snapped))
    },
    [snapSec, vp],
  )

  // Delta drag from the offset at grab (like the Playhead scrub) + a local preview so the handle
  // follows the pointer with no app round-trip; commit exactly once on release.
  const grabSec = React.useRef(0)
  const [preview, setPreview] = React.useState<number | null>(null)
  const drag = useTimelineDrag({
    viewport: vp,
    enabled: !!onCommit,
    onDragStart: () => { grabSec.current = offsetSec },
    onDrag: (s) => setPreview(clampSnap(grabSec.current + s.deltaSec)),
    onDragEnd: (s) => { onCommit?.(clampSnap(grabSec.current + s.deltaSec)); setPreview(null) },
  })

  const shownSec = preview ?? offsetSec
  const x = vp.secToPx(shownSec)

  // Keyboard nudge: arrows ±0.05s (±1s with Shift), Home → 0. The app clamps + persists.
  const onKnobKeyDown = (e: React.KeyboardEvent) => {
    if (!onCommit) return
    const step = e.shiftKey ? 1 : 0.05
    const next =
      e.key === 'ArrowLeft' ? shownSec - step
      : e.key === 'ArrowRight' ? shownSec + step
      : e.key === 'Home' ? 0
      : null
    if (next == null) return
    e.preventDefault()
    onCommit(Math.min(vp.durationSec, Math.max(0, next)))
  }

  return (
    <div
      data-slot="timeline-downbeat-marker"
      data-dragging={drag.dragging || undefined}
      aria-hidden={onCommit ? undefined : true}
      className={cn('pointer-events-none absolute top-0 bottom-0 z-10', className)}
      style={{ left: x, ...style }}
      {...props}
    >
      {/* The downbeat line spans the lanes (thinner + dimmer than the playhead so they read apart). */}
      <div className="absolute top-0 bottom-0 -left-px w-px bg-primary/70" />
      {knob &&
        (onCommit ? (
          // Grabbable diamond knob at the ruler row; only this captures the pointer.
          <div
            onPointerDown={drag.onPointerDown}
            onKeyDown={onKnobKeyDown}
            tabIndex={0}
            role="slider"
            aria-label="Grid downbeat offset"
            aria-valuemin={0}
            aria-valuemax={Math.round(vp.durationSec)}
            aria-valuenow={Math.round(shownSec * 100) / 100}
            className={cn(
              'pointer-events-auto absolute top-0 -left-2 flex h-4 w-4 cursor-grab touch-none items-start justify-center outline-none focus-visible:ring-2 focus-visible:ring-highlight',
              drag.dragging && 'cursor-grabbing',
            )}
          >
            <div
              className="mt-px size-2 bg-primary transition-transform"
              // Inline the rotation (+ drag scale) so the diamond renders even where a consumer's CSS
              // build tree-shakes the `rotate-45`/`scale-125` utilities (e.g. EW's partial bundle).
              style={{ transform: drag.dragging ? 'rotate(45deg) scale(1.25)' : 'rotate(45deg)' }}
            />
          </div>
        ) : (
          <div className="absolute top-px -left-1 size-2 bg-primary/70" style={{ transform: 'rotate(45deg)' }} />
        ))}
    </div>
  )
}
