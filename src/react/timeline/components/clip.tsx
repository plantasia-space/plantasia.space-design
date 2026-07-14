"use client"

import * as React from 'react'

import { cn } from '../../utils'
import { useResolvedViewport } from './timeline-viewport'
import { useBlockGesture, type BlockGeometry } from '../hooks/use-block-gesture'
import type { ClipSpec, TimelineViewportValue } from '../types'

/** Proposed new geometry for a moved/trimmed clip — seconds, before the app snaps/clamps. */
export type ClipMoveIntent = BlockGeometry

export interface ClipProps extends Omit<React.ComponentProps<'div'>, 'id' | 'onSelect'> {
  clip: ClipSpec
  viewport?: TimelineViewportValue | null
  /** Fired on click with the clip id (shift = additive — caller decides). */
  onSelect?: (id: string, additive: boolean) => void
  /**
   * Drag the body to move. Fires the PROPOSED `{startSec,endSec}` (both edges shifted by
   * the drag) continuously; the app snaps/clamps/persists and re-renders. Presence of this
   * prop makes the body grabbable.
   */
  onMove?: (id: string, next: ClipMoveIntent) => void
  /**
   * Drag an edge handle to resize. Fires the proposed seconds for the dragged `edge`; the
   * app enforces min-length / collision. Presence of this prop shows the trim handles.
   */
  onTrim?: (id: string, edge: 'start' | 'end', sec: number) => void
  /**
   * Row height (px) of a lane. Provide with {@link onCrossTrack} to let a body drag also
   * track vertical movement and propose a track change; absent it the drag is X-only.
   */
  rowHeight?: number
  /**
   * Body drag END crossed ≥ half a {@link rowHeight} vertically → proposed `rowDelta`
   * (negative = up, positive = down). The horizontal {@link onMove} still fires throughout,
   * so a diagonal drag both retimes and changes track.
   */
  onCrossTrack?: (id: string, rowDelta: number) => void
  /**
   * Grid snap for the dragged start/edge — applied to the live preview AND the commit so the clip
   * snaps to the grid as it moves. Identity/omitted = no snap. The app owns the grid (ADR-003).
   */
  snapSec?: (sec: number) => number
  /**
   * Minimum clip length (seconds) a trim may not cross — keep this equal to the app's own commit-time
   * floor so the live trim preview doesn't shrink past it and snap back on release. Default 0.05.
   */
  minLenSec?: number
  /** Show corner brackets when `clip.selected` (default true). */
  brackets?: boolean
  /** Leading badge/icon (e.g. the source letter or a kind glyph). */
  badge?: React.ReactNode
}

/**
 * Clip — a positioned block on a lane: `clip.startSec`..`clip.endSec` mapped through
 * the shared viewport. Reflects `selected` (accent fill + corner brackets) and `hidden`
 * (dashed, dimmed). Emits intent only — `onSelect`, and (when wired) `onMove`/`onTrim`
 * with PROPOSED seconds; the snap/clamp/persist DECISIONS live app-side (ADR-003). Place
 * inside a `position:relative` lane (e.g. a {@link TrackRow} lane).
 */
export function Clip({ clip, viewport, onSelect, onMove, onTrim, rowHeight, onCrossTrack, snapSec, minLenSec, brackets = true, badge, className, style, children, ...props }: ClipProps) {
  const vp = useResolvedViewport(viewport)

  const gesture = useBlockGesture({
    id: clip.id,
    startSec: clip.startSec,
    endSec: clip.endSec,
    viewport: vp,
    onMove,
    onTrim,
    onSelect,
    rowHeight,
    onCrossTrack,
    snapSec,
    minLenSec,
  })

  // While dragging, render at the gesture's live preview (cursor-1:1, grid-snapped, no app
  // round-trip); otherwise at the committed props. The vertical offset (cross-track drag) is added
  // to the lane-centering translate so a diagonal drag both retimes and floats toward the new lane.
  const previewing = gesture.preview
  const { left, width } = vp.rectFor(
    previewing ? previewing.startSec : clip.startSec,
    previewing ? previewing.endSec : clip.endSec,
  )
  const offsetY = previewing ? previewing.offsetY : 0

  return (
    <div
      data-slot="timeline-clip"
      data-clip-id={clip.id}
      data-selected={!!clip.selected}
      data-hidden={!!clip.hidden}
      data-dragging={gesture.dragging || undefined}
      role="button"
      tabIndex={0}
      onPointerDown={gesture.bodyProps.onPointerDown}
      onClick={gesture.bodyProps.onClick}
      className={cn(
        'absolute top-1/2 flex items-center gap-1.5 overflow-hidden rounded-md border px-2 text-[11px] outline-none',
        'h-[calc(100%-14px)]',
        (onMove || onTrim) && 'touch-none',
        onMove && 'cursor-grab data-[dragging]:cursor-grabbing',
        clip.selected
          ? 'border-primary bg-primary/15 text-foreground'
          : 'border-border bg-muted/40 text-muted-foreground',
        clip.hidden && 'border-dashed opacity-45',
        'focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
      // Geometry is OWNED by the component (viewport-derived): the consumer's `style` is spread FIRST
      // so it can theme (colour, etc.) but can't clobber positioning. The inline transform replaces
      // Tailwind's `-translate-y-1/2` so the cross-track vertical offset folds into the same
      // lane-centering translate; raise above siblings while dragging.
      style={{
        ...style,
        left,
        width,
        transform: `translateY(calc(-50% + ${offsetY}px))`,
        zIndex: gesture.dragging ? 30 : (style?.zIndex as React.CSSProperties['zIndex']),
      }}
      {...props}
    >
      {badge}
      {clip.label && <span className="truncate">{clip.label}</span>}
      {children}
      {gesture.trimStartProps && (
        <>
          <span
            data-slot="timeline-clip-trim"
            data-edge="start"
            {...gesture.trimStartProps}
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-y-0 left-0 w-1.5 cursor-ew-resize rounded-l-md hover:bg-primary/40"
          />
          <span
            data-slot="timeline-clip-trim"
            data-edge="end"
            {...gesture.trimEndProps}
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize rounded-r-md hover:bg-primary/40"
          />
        </>
      )}
      {brackets && clip.selected && (
        <>
          <span className="pointer-events-none absolute left-0.5 top-0.5 size-1.5 border-l border-t border-primary" />
          <span className="pointer-events-none absolute right-0.5 top-0.5 size-1.5 border-r border-t border-primary" />
          <span className="pointer-events-none absolute bottom-0.5 left-0.5 size-1.5 border-b border-l border-primary" />
          <span className="pointer-events-none absolute bottom-0.5 right-0.5 size-1.5 border-b border-r border-primary" />
        </>
      )}
    </div>
  )
}
