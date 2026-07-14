"use client"

import * as React from 'react'

import { cn } from '../../utils'
import type { TimelineScale, TimelineViewportValue } from '../types'

/**
 * Default minimum width (px) for a positioned span, so a zero/near-zero duration
 * still renders a grabbable sliver. Override per-component via `rectFor`'s `minPx`
 * (e.g. AudioClip uses a wider floor to keep its waveform/fades legible).
 */
export const TIMELINE_MIN_SPAN_PX = 2

/**
 * Build the seconds⇄pixels conversions from a {@link TimelineScale}. Pure — no React,
 * no context. Use directly when you want to position a single piece without mounting a
 * provider (the strongest "import what you use"); or let {@link TimelineViewport}
 * distribute it to a subtree.
 */
export function makeTimelineViewport(scale: TimelineScale): TimelineViewportValue {
  const { pxPerSec, originSec, durationSec } = scale
  const secToPx = (sec: number) => (sec - originSec) * pxPerSec
  const durToPx = (durSec: number) => durSec * pxPerSec
  return {
    pxPerSec,
    originSec,
    durationSec,
    secToPx,
    pxToSec: (px: number) => originSec + px / pxPerSec,
    durToPx,
    rectFor: (startSec: number, endSec: number, minPx = TIMELINE_MIN_SPAN_PX) => ({
      left: secToPx(startSec),
      width: Math.max(minPx, durToPx(endSec - startSec)),
    }),
  }
}

const TimelineViewportContext = React.createContext<TimelineViewportValue | null>(null)

/**
 * Read the ambient viewport. Throws if no {@link TimelineViewport} is above — the
 * components that need a shared coordinate system (ruler, grid, playhead, clip,
 * segment, loop region) call this, so the error names the missing provider rather than
 * silently mis-positioning. Pieces that can stand alone accept an optional `viewport`
 * prop and fall back to context via {@link useTimelineViewport}.
 */
export function useTimelineViewport(): TimelineViewportValue {
  const ctx = React.useContext(TimelineViewportContext)
  if (!ctx) {
    throw new Error(
      '[timeline] useTimelineViewport must be used within <TimelineViewport>. ' +
        'Either wrap the subtree in <TimelineViewport scale={…}> or pass an explicit ' +
        '`viewport` prop built with makeTimelineViewport(scale).',
    )
  }
  return ctx
}

/**
 * Resolve a viewport from an explicit prop first, else the ambient context, else `null`
 * — never throws. For gestures that work in raw pixels and only *optionally* want the
 * seconds conversion (e.g. a marquee).
 */
export function useOptionalViewport(viewport?: TimelineViewportValue | null): TimelineViewportValue | null {
  const ctx = React.useContext(TimelineViewportContext)
  return viewport ?? ctx
}

/** Resolve a viewport from an explicit prop first, else the ambient context. */
export function useResolvedViewport(viewport?: TimelineViewportValue | null): TimelineViewportValue {
  const ctx = React.useContext(TimelineViewportContext)
  const resolved = viewport ?? ctx
  if (!resolved) {
    throw new Error(
      '[timeline] no viewport available: pass a `viewport` prop or render inside <TimelineViewport>.',
    )
  }
  return resolved
}

export interface TimelineViewportProps extends React.ComponentProps<'div'> {
  /** The current zoom/pan/duration. Memoize upstream to keep the conversions stable. */
  scale: TimelineScale
}

/**
 * TimelineViewport — provides the shared seconds⇄pixels mapping to its subtree and
 * renders the `position:relative` lane container that absolutely-positioned children
 * (playhead, clips, segment, loop region) anchor to. Purely a coordinate root; it adds
 * no chrome of its own beyond the relative box.
 */
export function TimelineViewport({ scale, className, children, ...props }: TimelineViewportProps) {
  const value = React.useMemo(
    () => makeTimelineViewport(scale),
    [scale.pxPerSec, scale.originSec, scale.durationSec], // eslint-disable-line react-hooks/exhaustive-deps
  )
  return (
    <TimelineViewportContext.Provider value={value}>
      <div data-slot="timeline-viewport" className={cn('relative', className)} {...props}>
        {children}
      </div>
    </TimelineViewportContext.Provider>
  )
}
