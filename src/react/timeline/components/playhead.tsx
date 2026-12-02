"use client"

import * as React from 'react'

import { cn } from '../../utils'
import type { Transport } from 'entangled-worlds-orbiters-shared/clock'
import { useBeat } from '../hooks/use-beat'
import { useTimelineDrag } from '../hooks/use-timeline-drag'
import { useResolvedViewport } from './timeline-viewport'
import type { TimelineViewportValue } from '../types'

export interface PlayheadProps extends React.ComponentProps<'div'> {
  /** Transport to follow (subscribes per-frame). */
  transport: Transport
  /** Override the ambient viewport (else uses the nearest <TimelineViewport>). */
  viewport?: TimelineViewportValue | null
  /** Show the triangular knob at the top (default true). */
  knob?: boolean
  /**
   * Make the knob grabbable to scrub: dragging it left/right fires the PROPOSED seconds
   * (the position at grab + the drag delta) on each move; the app commits via `seekSec`
   * (and decides clamp / pause-while-scrubbing). Presence of this prop enables the gesture
   * — the line stays click-through; only the knob captures the pointer. (Ruler-drag is
   * loop-draw, so the knob is the scrub handle.)
   */
  onScrub?: (sec: number) => void
}

/**
 * Playhead — the accent vertical line (+ optional triangular knob) at the live
 * transport position. Subscribes to the per-frame position via `useBeat` and converts
 * it to an x-pixel through the shared viewport, so it stays registered with the ruler,
 * grid and clips under any zoom/pan. Absolutely positioned — render it inside a
 * `position:relative` lane (the {@link TimelineViewport} container is one).
 */
export function Playhead({ transport, viewport, knob = true, onScrub, className, style, ...props }: PlayheadProps) {
  const vp = useResolvedViewport(viewport)
  const { positionSec } = useBeat(transport)
  const x = vp.secToPx(positionSec)

  // Scrub = a DELTA drag from the position at grab: no laneRef needed, the knob just
  // follows the pointer relative to where it was grabbed (the natural scrub feel).
  const grabSec = React.useRef(0)
  const scrub = useTimelineDrag({
    viewport: vp,
    enabled: !!onScrub,
    onDragStart: () => {
      grabSec.current = positionSec
    },
    onDrag: (s) => onScrub?.(grabSec.current + s.deltaSec),
  })

  // Keyboard scrub: arrows nudge ±1s, Home/End jump to the ends (the app clamps + commits).
  // `posRef` mirrors the live position but advances IMMEDIATELY on each key, so several presses
  // inside one frame accumulate (the committed positionSec only catches up on the next tick).
  const posRef = React.useRef(positionSec)
  React.useEffect(() => {
    posRef.current = positionSec
  })
  const onKnobKeyDown = (e: React.KeyboardEvent) => {
    if (!onScrub) return
    const base = posRef.current
    const next =
      e.key === 'ArrowLeft' ? base - 1
      : e.key === 'ArrowRight' ? base + 1
      : e.key === 'Home' ? 0
      : e.key === 'End' ? vp.durationSec
      : null
    if (next == null) return
    e.preventDefault()
    posRef.current = next
    onScrub(next)
  }

  return (
    <div
      data-slot="timeline-playhead"
      data-scrubbing={scrub.dragging || undefined}
      aria-hidden={onScrub ? undefined : true}
      className={cn('pointer-events-none absolute top-0 bottom-0 z-20', className)}
      style={{ left: x, ...style }}
      {...props}
    >
      <div className="absolute top-0 bottom-0 -left-px w-0.5 bg-primary" />
      {knob &&
        (onScrub ? (
          // A finger-friendly hit box around the triangle; only this captures the pointer.
          <div
            onPointerDown={scrub.onPointerDown}
            onKeyDown={onKnobKeyDown}
            tabIndex={0}
            role="slider"
            aria-label="Scrub playhead"
            aria-valuemin={0}
            aria-valuemax={Math.round(vp.durationSec)}
            aria-valuenow={Math.round(positionSec)}
            className={cn(
              // Sits at the lane top (not above it) so it never overlaps the ruler row's seek band.
              'pointer-events-auto absolute top-0 -left-2 flex h-4 w-4 cursor-grab touch-none items-start justify-center outline-none focus-visible:ring-2 focus-visible:ring-highlight',
              scrub.dragging && 'cursor-grabbing',
            )}
          >
            <div
              className={cn(
                'size-0 border-x-[7px] border-t-[10px] border-x-transparent border-t-primary transition-transform',
                scrub.dragging && 'scale-125',
              )}
            />
          </div>
        ) : (
          <div className="absolute -top-px -left-[7px] size-0 border-x-[7px] border-t-[10px] border-x-transparent border-t-primary" />
        ))}
    </div>
  )
}
