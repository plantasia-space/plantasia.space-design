"use client"

import * as React from 'react'
import { Spline } from 'lucide-react'

import { cn } from '../../utils'
import type { Keyframe } from 'entangled-worlds-orbiters-shared/clock/curves'
import { TrackRow } from '../components/track-row'
import { useResolvedViewport } from '../components/timeline-viewport'
import { LaneToggleButton, type LaneToggle } from '../components/lane-toggle'
import type { TrackReorderRowProps } from '../hooks/use-track-reorder'
import type { TimelineViewportValue, TrackKind } from '../types'

// (CurveSpec is re-exported from the tracks barrel.)
/** One curve in a (possibly multi-channel) automation lane. */
export interface CurveSpec {
  /** Discrete keyframes (`t` in seconds, `value`) — a recorded/anime curve. */
  keyframes?: Keyframe[]
  /** Continuous sampler `(sec) => value` (e.g. a clock `CurveTrack.sample`). */
  sample?: (sec: number) => number
  /** Value-axis range for this curve's vertical normalization. Defaults to its own min/max. */
  valueRange?: [number, number]
  /** Stroke class for this curve (default accent). Give each channel its own colour. */
  strokeClassName?: string
}

export interface CurveTrackProps {
  name: string
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  /** Kind tag → `data-track-kind` (apps skin per kind via CSS). Default `'capture'`. */
  kind?: TrackKind
  viewport?: TimelineViewportValue | null
  gutter?: number
  height?: number
  dragHandle?: boolean
  /** Drag-to-reorder wiring from {@link useTrackReorder} (`reorder.rowProps(index)`). */
  reorder?: TrackReorderRowProps
  /** Gutter toggle (e.g. a bypass/power for automation) — the lane dims when `!toggle.active`. */
  toggle?: LaneToggle
  /** Multiple stacked channels (the Capture lane). Takes precedence over the single-curve props. */
  curves?: CurveSpec[]
  /** Single-curve shorthand: discrete keyframes. */
  keyframes?: Keyframe[]
  /** Single-curve shorthand: continuous sampler. */
  sample?: (sec: number) => number
  /** Points to plot when sampling (default 120). */
  sampleCount?: number
  /** Single-curve value range. */
  valueRange?: [number, number]
  className?: string
  /** Single-curve stroke class. */
  strokeClassName?: string
}

function buildPoints(curve: CurveSpec, durationSec: number, sampleCount: number): Array<{ sec: number; value: number }> {
  if (curve.keyframes && curve.keyframes.length) return curve.keyframes.map((k) => ({ sec: k.t, value: k.value }))
  if (curve.sample) {
    const n = Math.max(2, Math.floor(sampleCount))
    const out: Array<{ sec: number; value: number }> = []
    for (let i = 0; i <= n; i++) {
      const sec = (durationSec * i) / n
      out.push({ sec, value: curve.sample(sec) })
    }
    return out
  }
  return []
}

function rangeOf(points: Array<{ value: number }>, override?: [number, number]): [number, number] {
  if (override) return override
  if (!points.length) return [0, 1]
  let lo = Infinity
  let hi = -Infinity
  for (const p of points) {
    if (p.value < lo) lo = p.value
    if (p.value > hi) hi = p.value
  }
  return lo === hi ? [lo - 1, hi + 1] : [lo, hi]
}

/**
 * CurveTrack — an automation lane: plots one or more value-over-time curves (recorded keyframes or a
 * continuous sampler) as polylines in the shared timeline coordinate system. Pass `curves` for a
 * multi-channel capture lane, or the single-curve shorthand props. Individually importable — importing
 * it never pulls the clip track types. The values come from the app / the clock's curve sampler; this
 * only draws them. Presentation only.
 */
export function CurveTrack({
  name,
  subtitle,
  icon,
  kind = 'capture',
  viewport,
  gutter,
  height = 50,
  dragHandle,
  reorder,
  toggle,
  curves,
  keyframes,
  sample,
  sampleCount = 120,
  valueRange,
  className,
  strokeClassName,
}: CurveTrackProps) {
  const vp = useResolvedViewport(viewport)

  const channels: CurveSpec[] = React.useMemo(
    () => (curves && curves.length ? curves : [{ keyframes, sample, valueRange, strokeClassName }]),
    [curves, keyframes, sample, valueRange, strokeClassName],
  )

  // Build the polylines once per inputs — not on every parent re-render (the timeline re-renders
  // often, and this samples each curve + maps every point).
  const polylines = React.useMemo(() => {
    const pad = 6
    return channels.map((curve) => {
      const points = buildPoints(curve, vp.durationSec, sampleCount)
      const [min, max] = rangeOf(points, curve.valueRange)
      const span = max - min || 1
      const valueToY = (v: number) => pad + (1 - (v - min) / span) * (height - 2 * pad)
      return {
        points: points.map((p) => `${vp.secToPx(p.sec)},${valueToY(p.value)}`).join(' '),
        strokeClassName: curve.strokeClassName,
      }
    })
  }, [channels, vp, height, sampleCount])

  const laneOff = toggle ? !toggle.active : false
  const header = (
    <div className="flex items-center gap-2">
      {toggle && <LaneToggleButton toggle={toggle} />}
      {icon ?? <Spline className="size-4 flex-none text-primary" />}
      <div className="min-w-0 leading-tight">
        <div className="truncate">{name}</div>
        {subtitle != null && (
          <div className="truncate font-mono text-[8px] text-muted-foreground">{subtitle}</div>
        )}
      </div>
    </div>
  )

  return (
    <TrackRow data-track-kind={kind} data-lane-off={laneOff || undefined} header={header} gutter={gutter} height={height} dragHandle={dragHandle} reorder={reorder} className={cn(className)}>
      <div className={cn('absolute inset-0 overflow-hidden', laneOff && 'opacity-40')}>
        {/* No viewBox → SVG user units are px, so polyline points map 1:1 to lane pixels. */}
        <svg width="100%" height={height} className="block" aria-hidden>
          {polylines.map((pl, i) =>
            pl.points ? (
              <polyline
                key={i}
                points={pl.points}
                fill="none"
                className={cn('stroke-primary', pl.strokeClassName)}
                strokeWidth={1.3}
                vectorEffect="non-scaling-stroke"
              />
            ) : null,
          )}
        </svg>
      </div>
    </TrackRow>
  )
}
