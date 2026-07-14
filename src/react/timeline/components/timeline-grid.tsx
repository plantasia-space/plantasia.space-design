"use client"

import * as React from 'react'

import { cn } from '../../utils'
import type { MusicalProjection } from 'entangled-worlds-orbiters-shared/clock/musical'
import { chooseLabelStep, BEAT_STEP_LADDER, TIME_STEP_LADDER_SEC } from '../nice-step'
import { useResolvedViewport } from './timeline-viewport'
import type { TimelineViewportValue } from '../types'

/**
 * Gridlines can sit closer than text labels (they're faint 1px rules), so the default target gap
 * is tighter than the rulers' — but it still coarsens with the same nice-number ladder, so a long
 * track / zoomed-out view keeps thinning its lines instead of staying dense.
 */
const DEFAULT_LINE_GAP_PX = 28

export interface TimelineGridProps extends React.ComponentProps<'div'> {
  viewport?: TimelineViewportValue | null
  /**
   * Draw beat-locked gridlines from this projection — bar lines render stronger than
   * beat lines, and lines re-space correctly across tempo changes (each line is placed
   * by converting its beat to seconds). If omitted, falls back to `gridSec`.
   */
  projection?: MusicalProjection | null
  /**
   * Beats per gridline when using a projection. Omit (the default) for SPACE-BASED spacing: the
   * step is chosen from a nice-number ladder (1, 2, 4, 8, 16 … beats) against the current zoom so
   * the grid keeps thinning as you zoom out instead of flooding. Pass a number to force a fixed step.
   */
  gridBeats?: number
  /** Fixed seconds-grid spacing when no projection is given. Omit for space-based spacing. */
  gridSec?: number
  /** Target minimum pixel gap between auto-spaced gridlines (default 28). Ignored if a fixed step is set. */
  lineGapPx?: number
}

/**
 * TimelineGrid — the vertical gridlines behind the lanes. Beat-aware when given a
 * {@link MusicalProjection} (bar lines accented), else an even seconds grid. Pure
 * decoration: absolutely positioned, `pointer-events-none`, token-colored so it reads
 * on any palette. Place it as the first child of a `position:relative` lane.
 */
export function TimelineGrid({
  viewport,
  projection,
  gridBeats,
  gridSec,
  lineGapPx = DEFAULT_LINE_GAP_PX,
  className,
  ...props
}: TimelineGridProps) {
  const vp = useResolvedViewport(viewport)

  // Build the gridlines once per inputs — not on every parent re-render (the timeline re-renders
  // often, and this calls projection math per line). Each line: bar lines (beat 0 in a bar) read
  // stronger. A fixed step (gridBeats/gridSec) is honored; otherwise the step is chosen from a
  // nice-number ladder against the current zoom so the grid coarsens instead of flooding.
  // Guard the loops: a non-positive / non-finite step would never advance.
  const lines = React.useMemo<Array<{ x: number; strong: boolean }>>(() => {
    const out: Array<{ x: number; strong: boolean }> = []
    if (projection) {
      const beatStep =
        gridBeats != null && gridBeats > 0 && Number.isFinite(gridBeats)
          ? gridBeats
          : chooseLabelStep(
              vp.pxPerSec * (projection.beatsToSeconds(1) - projection.beatsToSeconds(0)),
              BEAT_STEP_LADDER,
              lineGapPx,
            )
      const endBeat = projection.secondsToBeats(vp.durationSec)
      if (!Number.isFinite(endBeat)) return out
      for (let beat = 0; beat <= endBeat + 1e-6; beat += beatStep) {
        const sec = projection.beatsToSeconds(beat)
        const bb = projection.beatsToBarBeat(beat)
        out.push({ x: vp.secToPx(sec), strong: Math.abs(bb.beat) < 1e-6 })
      }
    } else {
      const secStep =
        gridSec != null && gridSec > 0 && Number.isFinite(gridSec)
          ? gridSec
          : chooseLabelStep(vp.pxPerSec, TIME_STEP_LADDER_SEC, lineGapPx)
      for (let sec = 0; sec <= vp.durationSec + 1e-6; sec += secStep) {
        out.push({ x: vp.secToPx(sec), strong: false })
      }
    }
    return out
  }, [projection, gridBeats, gridSec, lineGapPx, vp])

  return (
    <div
      data-slot="timeline-grid"
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 z-0', className)}
      {...props}
    >
      {lines.map((l, i) => (
        <span
          key={i}
          // A faint backdrop: bar lines barely read, beat lines almost invisible, so the clips and
          // waveform are the subject — not the grid. Tune via the `bg-border` alpha.
          className={cn('absolute top-0 bottom-0 w-px', l.strong ? 'bg-border/25' : 'bg-border/[0.06]')}
          style={{ left: l.x }}
        />
      ))}
    </div>
  )
}
