"use client"

import * as React from 'react'

import { cn } from '../../utils'
import type { MusicalProjection } from 'entangled-worlds-orbiters-shared/clock/musical'
import { chooseLabelStep, DEFAULT_LABEL_GAP_PX, BEAT_STEP_LADDER } from '../nice-step'
import { useResolvedViewport } from './timeline-viewport'
import type { TimelineViewportValue } from '../types'

export interface MusicalRulerProps extends React.ComponentProps<'div'> {
  viewport?: TimelineViewportValue | null
  /**
   * Beat-locked musical projection: drives the `bar.beat` labels and where they sit
   * (each label is placed by converting its beat → seconds → px, so it re-spaces with
   * zoom and tempo). Nothing renders without a projection.
   */
  projection?: MusicalProjection | null
  /**
   * Beats per label. Omit (the default) for SPACE-BASED spacing: the step is chosen from a
   * nice-number ladder (1, 2, 4, 8, 16, 32 … beats) against the current zoom so labels coarsen to
   * multi-bar spacing when zoomed out instead of flooding. Pass a number to force a fixed step.
   */
  gridBeats?: number
  /** Target minimum pixel gap between auto-spaced labels (default 72). Ignored if `gridBeats` is set. */
  labelGapPx?: number
}

/**
 * MusicalRuler — the bar.beat label track that sits ABOVE the time (clock) ruler, the
 * Ableton-style "musical grid on top" row. Pure presentation: it reads the same
 * {@link MusicalProjection} as {@link TimelineGrid} and labels each beat with `bar.beat`,
 * the downbeat showing the bar number alone (e.g. `14`, then `14.2 14.3 14.4`, then `15`).
 * No interaction — pair it with a TimelineRuler (time) and dedicated seek / loop rows below.
 */
export function MusicalRuler({
  viewport,
  projection,
  gridBeats,
  labelGapPx = DEFAULT_LABEL_GAP_PX,
  className,
  ...props
}: MusicalRulerProps) {
  const vp = useResolvedViewport(viewport)

  // Build the labels once per inputs (the timeline re-renders often and this calls projection
  // math per label). Each label: downbeat (beat 0 in a bar) reads stronger and shows the bar
  // number alone; off-beats show `bar.beat`. Guard the loop: a non-positive / non-finite step
  // would never advance.
  const labels = React.useMemo<Array<{ x: number; text: string; strong: boolean }>>(() => {
    if (!projection) return []
    // Fixed step when `gridBeats` is set; otherwise pick a nice beat-step from the current zoom
    // (px per beat = px/sec × seconds/beat) so labels coarsen to multi-bar spacing when zoomed out.
    let beatStep: number
    if (gridBeats != null && gridBeats > 0 && Number.isFinite(gridBeats)) {
      beatStep = gridBeats
    } else {
      const secPerBeat = projection.beatsToSeconds(1) - projection.beatsToSeconds(0)
      const pxPerBeat = vp.pxPerSec * secPerBeat
      beatStep = chooseLabelStep(pxPerBeat, BEAT_STEP_LADDER, labelGapPx)
    }
    const out: Array<{ x: number; text: string; strong: boolean }> = []
    const endBeat = projection.secondsToBeats(vp.durationSec)
    if (!Number.isFinite(endBeat)) return [] // a non-finite projection would never terminate the walk
    for (let beat = 0; beat <= endBeat + 1e-6; beat += beatStep) {
      const sec = projection.beatsToSeconds(beat)
      const bb = projection.beatsToBarBeat(beat)
      const strong = Math.abs(bb.beat) < 1e-6
      const text = strong ? `${Math.floor(bb.bar) + 1}` : `${Math.floor(bb.bar) + 1}.${Math.floor(bb.beat) + 1}`
      out.push({ x: vp.secToPx(sec), text, strong })
    }
    return out
  }, [projection, gridBeats, labelGapPx, vp])

  return (
    <div
      data-slot="musical-ruler"
      aria-hidden
      className={cn('relative h-4 select-none font-mono text-[9px] text-muted-foreground', className)}
      {...props}
    >
      {labels.map((l, i) => (
        <div key={i} className="absolute bottom-0 top-0 flex flex-col justify-end" style={{ left: l.x }}>
          <span className={cn('absolute bottom-0 left-1 whitespace-nowrap', l.strong && 'text-foreground')}>{l.text}</span>
          <span className={cn('absolute bottom-0 left-0 h-1 w-px', l.strong ? 'bg-border/40' : 'bg-border/20')} />
        </div>
      ))}
    </div>
  )
}
