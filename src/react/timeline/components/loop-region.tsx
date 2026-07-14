"use client"

import * as React from 'react'

import { cn } from '../../utils'
import type { LoopSec } from 'entangled-worlds-orbiters-shared/clock'
import { useResolvedViewport } from './timeline-viewport'
import { useBlockGesture } from '../hooks/use-block-gesture'
import type { TimelineViewportValue } from '../types'

export interface LoopRegionProps extends Omit<React.ComponentProps<'div'>, 'onChange'> {
  loop: LoopSec
  viewport?: TimelineViewportValue | null
  /** Dim to ~50% when the loop is armed-but-inactive (matches the design's inactive state). */
  inactive?: boolean
  /** Show the In/Out edge handles (default true). */
  handles?: boolean
  /**
   * Finger-friendliness: the visible edge bar stays thin, but the grab/hit zone is full-height and
   * widens on coarse (touch) pointers so the loop is comfortably resizable on a phone. Set false to
   * keep the hit area tight to the bar (rarely needed). Default true.
   */
  touchHandles?: boolean
  /**
   * Drag the band to move, or an edge handle to resize — fires the PROPOSED loop range;
   * the app commits it to the clock (`setLoopSec`) after its own snap/clamp (ADR-003).
   * Presence of this prop makes the band + handles grabbable.
   */
  onChange?: (loop: LoopSec) => void
  /** Double-click the band to clear the loop (app calls `setLoopSec(null)`). */
  onClear?: () => void
  /**
   * Click the band WITHOUT dragging → a plain tap action (a completed drag is suppressed, so a
   * move/resize never fires this). Use it to toggle the loop on/off from the band, for example.
   */
  onSelect?: () => void
}

/**
 * LoopRegion — the accent loop band from `loop.startSec`..`loop.endSec`, with optional
 * In/Out edge handles, positioned through the shared viewport. Accent-colored so it
 * reads on any palette; dims when `inactive` (armed but off), per the design. Emits intent
 * only — `onChange` (move/resize) reports a proposed range, `onClear` requests removal; the
 * clock commit lives app-side. Place in a `position:relative` lane.
 */
export function LoopRegion({ loop, viewport, inactive = false, handles = true, touchHandles = true, onChange, onClear, onSelect, className, style, ...props }: LoopRegionProps) {
  const vp = useResolvedViewport(viewport)
  const { left, width } = vp.rectFor(loop.startSec, loop.endSec)

  const gesture = useBlockGesture({
    id: 'loop',
    startSec: loop.startSec,
    endSec: loop.endSec,
    viewport: vp,
    // Loop range is cheap to update, so commit LIVE as the band/handles drag — matching the ruler
    // draw at the top. Without this the loop only jumped on release.
    live: true,
    onMove: onChange ? (_id, g) => onChange({ startSec: g.startSec, endSec: g.endSec }) : undefined,
    onTrim: onChange
      ? (_id, edge, sec) =>
          onChange(
            edge === 'start'
              ? { startSec: sec, endSec: loop.endSec }
              : { startSec: loop.startSec, endSec: sec },
          )
      : undefined,
    // Click without drag → the app's tap action (e.g. toggle the loop). A completed drag suppresses it.
    onSelect: onSelect ? () => onSelect() : undefined,
  })

  const grabbable = onChange || onSelect

  return (
    <div
      data-slot="loop-region"
      data-inactive={inactive}
      data-dragging={gesture.dragging || undefined}
      onPointerDown={grabbable ? gesture.bodyProps.onPointerDown : undefined}
      onClick={grabbable ? gesture.bodyProps.onClick : undefined}
      onDoubleClick={onClear}
      className={cn(
        'absolute top-0 bottom-0 z-10 border-x border-primary/60 bg-primary/10',
        // Stay grabbable even when composed inside a pointer-events:none overlay
        // (a common timeline pattern — grid/dim/playhead don't catch the pointer).
        (grabbable || onClear) && 'pointer-events-auto cursor-grab data-[dragging]:cursor-grabbing',
        inactive && 'opacity-50',
        className,
      )}
      style={{ left, width, ...style }}
      {...props}
    >
      {handles && (
        <>
          {/* Each handle = a full-height, finger-sized GRAB zone (wider on touch via `pointer-coarse`)
              with a thin visible bar centered inside — the hit area grows, the look doesn't. */}
          <span
            data-slot="loop-region-handle"
            data-edge="start"
            {...(gesture.trimStartProps ?? {})}
            className={cn(
              'absolute top-0 bottom-0 flex items-center justify-center',
              touchHandles
                ? '-left-2 w-4 touch-none pointer-coarse:-left-3.5 pointer-coarse:w-7'
                : '-left-px w-1.5',
              onChange && 'cursor-ew-resize',
            )}
          >
            <span aria-hidden className="h-5 w-1.5 rounded-sm bg-primary" />
          </span>
          <span
            data-slot="loop-region-handle"
            data-edge="end"
            {...(gesture.trimEndProps ?? {})}
            className={cn(
              'absolute top-0 bottom-0 flex items-center justify-center',
              touchHandles
                ? '-right-2 w-4 touch-none pointer-coarse:-right-3.5 pointer-coarse:w-7'
                : '-right-px w-1.5',
              onChange && 'cursor-ew-resize',
            )}
          >
            <span aria-hidden className="h-5 w-1.5 rounded-sm bg-primary" />
          </span>
        </>
      )}
    </div>
  )
}
