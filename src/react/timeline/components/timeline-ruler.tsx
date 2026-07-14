"use client"

import * as React from 'react'

import { cn } from '../../utils'
import { formatClock } from '../format'
import { chooseLabelStep, DEFAULT_LABEL_GAP_PX, TIME_STEP_LADDER_SEC } from '../nice-step'
import { useResolvedViewport } from './timeline-viewport'
import { useTimelineDrag } from '../hooks/use-timeline-drag'
import type { TimelineViewportValue } from '../types'

export interface TimelineRulerProps extends Omit<React.ComponentProps<'div'>, 'onSeek'> {
  viewport?: TimelineViewportValue | null
  /**
   * Seconds between labeled ticks. Omit (the default) for SPACE-BASED spacing: the interval is
   * chosen from a nice-number ladder (1, 2, 5, 10, 15, 30, 60, …s) against the current zoom so
   * labels stay comfortably spaced — fine on a short track, coarse on a long one — instead of
   * flooding the axis. Pass a number to force a fixed interval (it still re-spaces with zoom).
   */
  intervalSec?: number
  /** Target minimum pixel gap between auto-spaced labels (default 72). Ignored if `intervalSec` is set. */
  labelGapPx?: number
  /** Click-to-seek: fired with the seconds value under the click. */
  onSeek?: (sec: number) => void
  /**
   * Drag across the ruler to draw a loop — fires the PROPOSED `{startSec,endSec}`
   * (ordered, clamped to the project) on each move; the app commits via `setLoopSec`.
   * A plain click still seeks. Presence of this prop enables the draw gesture.
   */
  onLoopDraw?: (loop: { startSec: number; endSec: number }) => void
  /**
   * Render the clock tick labels (default true). Set false for a label-less interaction
   * strip — a dedicated loop-draw or seek-to row that carries the gesture but no time text
   * (the time labels live in their own row above).
   */
  showLabels?: boolean
}

/**
 * TimelineRuler — the time axis: labeled tick marks every `intervalSec`, positioned
 * through the shared viewport so they re-space as you zoom. Click anywhere on the track
 * area to seek (`onSeek` with the seconds under the pointer). Renders only the lane
 * portion; pair it with your own left gutter header.
 */
export function TimelineRuler({
  viewport,
  intervalSec,
  labelGapPx = DEFAULT_LABEL_GAP_PX,
  onSeek,
  onLoopDraw,
  showLabels = true,
  className,
  ...props
}: TimelineRulerProps) {
  const vp = useResolvedViewport(viewport)
  const ref = React.useRef<HTMLDivElement>(null)

  // An explicit `intervalSec` forces a fixed step; otherwise pick a nice second-interval from the
  // current zoom (px/sec) so labels stay ~`labelGapPx` apart instead of flooding on a long track.
  // Guard the render-time loop: a non-positive / non-finite interval would never advance.
  const step =
    intervalSec != null && intervalSec > 0 && Number.isFinite(intervalSec)
      ? intervalSec
      : chooseLabelStep(vp.pxPerSec, TIME_STEP_LADDER_SEC, labelGapPx)
  const ticks: number[] = []
  for (let t = 0; t <= vp.durationSec + 1e-6; t += step) ticks.push(t)

  const clampSec = (s: number) => Math.min(vp.durationSec, Math.max(0, s))

  // Drag across the ruler draws a loop from the press time to the pointer time. Uses the
  // absolute-pointer (laneRef) path so In/Out are real positions, not deltas.
  const didDraw = React.useRef(false)
  const draw = useTimelineDrag({
    viewport: vp,
    laneRef: ref,
    enabled: !!onLoopDraw,
    onDrag: (s) => {
      const a = clampSec(s.fromSec)
      const b = clampSec(s.pointerSec)
      onLoopDraw?.({ startSec: Math.min(a, b), endSec: Math.max(a, b) })
    },
    onDragEnd: () => {
      didDraw.current = true
    },
  })

  // Every press starts a fresh gesture: clear the suppress flag here (a seek-click is
  // always preceded by a press), never relying on a post-draw click that may not fire
  // when the pointer releases off the short ruler.
  const handlePointerDown = (e: React.PointerEvent) => {
    didDraw.current = false
    draw.onPointerDown(e)
  }

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (didDraw.current) {
      didDraw.current = false // a draw just happened — don't also seek
      return
    }
    if (!onSeek) return
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    onSeek(clampSec(vp.pxToSec(e.clientX - rect.left)))
  }

  return (
    <div
      ref={ref}
      data-slot="timeline-ruler"
      onPointerDown={onLoopDraw ? handlePointerDown : undefined}
      onClick={handleClick}
      className={cn(
        'relative h-7 select-none border-b border-border font-mono text-[9px] text-muted-foreground',
        (onSeek || onLoopDraw) && 'cursor-text',
        className,
      )}
      {...props}
    >
      {showLabels && ticks.map((t) => (
        <div key={t} className="absolute bottom-0 top-0 flex flex-col justify-end" style={{ left: vp.secToPx(t) }}>
          <span className="absolute bottom-1 left-1 whitespace-nowrap">{formatClock(t)}</span>
          <span className="absolute bottom-0 left-0 h-1 w-px bg-border" />
        </div>
      ))}
    </div>
  )
}
