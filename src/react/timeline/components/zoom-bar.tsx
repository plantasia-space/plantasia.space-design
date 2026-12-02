"use client"

import * as React from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'

import { cn } from '../../utils'
import { formatClock } from '../format'

export interface ZoomBarProps extends Omit<React.ComponentProps<'div'>, 'onChange'> {
  /** The currently visible window duration, in seconds (the "view"). */
  viewSec: number
  /** Total timeline duration, in seconds. */
  totalSec: number
  /** Smallest allowed view (max zoom-in), seconds (default 0.5) — for the fill + aria range. */
  minViewSec?: number
  /**
   * Zoom intent: multiply the view duration by `factor` about `anchorFrac` (0..1 across the bar).
   * `factor > 1` zooms OUT (longer view), `< 1` zooms IN. The consumer applies + clamps it. (ADR-003.)
   */
  onZoom: (factor: number, anchorFrac: number) => void
  /** Fit the whole timeline — double-clicking the bar, and (optionally) a host affordance. */
  onFit?: () => void
  /** Step factor for the −/+ phantom buttons (default 1.5, matching the vanilla studio). */
  stepFactor?: number
  /** Caption formatter for the view duration (default `MM:SS`). */
  formatSec?: (sec: number) => string
  /** Leading caption word (default "Zoom"). */
  label?: string
}

/**
 * ZoomBar — the studio zoom control as a full-width DRAG BAR (not a slider): a pill whose left→right
 * fill shows how far zoomed-in you are, a centred "Zoom · MM:SS view" caption, and phantom zoom-out /
 * zoom-in buttons at the right. **Drag the bar vertically** to zoom (down = out, up = in) about the
 * cursor; double-click to fit. View-model based (it's handed the visible + total seconds and reports a
 * zoom factor), so it drops onto any timeline regardless of how the host stores zoom. Pure presentation,
 * themed via tokens — shared by the EW studio + orbiter faces. Place in a row with a "Zoom" gutter label.
 */
export function ZoomBar({
  viewSec,
  totalSec,
  minViewSec = 0.5,
  onZoom,
  onFit,
  stepFactor = 1.5,
  formatSec = formatClock,
  label = 'Zoom',
  className,
  ...props
}: ZoomBarProps) {
  const barRef = React.useRef<HTMLDivElement>(null)
  const dragY = React.useRef<number | null>(null)

  const total = Math.max(minViewSec, totalSec)
  const view = Math.max(minViewSec, Math.min(viewSec, total))
  const fitted = view >= total - 1e-3
  const zoomedInFrac = Math.max(0, Math.min(1, 1 - view / total))

  const anchorFracAt = (clientX: number) => {
    const el = barRef.current
    if (!el) return 0.5
    const r = el.getBoundingClientRect()
    return Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)))
  }

  // Pointer capture so a vertical drag follows the cursor anywhere and always ends on release.
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    dragY.current = e.clientY
    e.currentTarget.setPointerCapture(e.pointerId)
    e.preventDefault()
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (dragY.current == null) return
    const dy = e.clientY - dragY.current
    dragY.current = e.clientY
    // Drag DOWN (dy>0) → factor>1 → zoom out; UP → zoom in. Exponential keeps the feel even.
    onZoom(Math.exp(dy * 0.012), anchorFracAt(e.clientX))
  }
  const endDrag = (e: React.PointerEvent) => {
    if (dragY.current == null) return
    dragY.current = null
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* already released */ }
  }

  const ghost =
    'flex size-6 flex-none items-center justify-center rounded text-muted-foreground outline-none transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-highlight'

  return (
    <div data-slot="zoom-bar" className={cn('flex h-full min-w-0 items-center gap-1', className)} {...props}>
      <div
        ref={barRef}
        role="slider"
        aria-label="Zoom"
        aria-orientation="vertical"
        aria-valuemin={minViewSec}
        aria-valuemax={total}
        aria-valuenow={Number.isFinite(view) ? view : undefined}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={onFit}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') { onZoom(1 / stepFactor, 0.5); e.preventDefault() }
          else if (e.key === 'ArrowDown') { onZoom(stepFactor, 0.5); e.preventDefault() }
        }}
        className="relative h-3.5 min-w-0 flex-1 cursor-ns-resize touch-none select-none overflow-hidden rounded-full bg-muted outline-none focus-visible:ring-2 focus-visible:ring-highlight"
        title="Drag up / down to zoom · double-click to fit"
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 bg-primary/20" style={{ width: `${zoomedInFrac * 100}%` }} />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1.5 font-mono text-[9px] tracking-wide text-muted-foreground">
          {fitted ? `${label} · drag ↕ · fit` : `${label} · ${formatSec(view)} view`}
        </div>
      </div>
      <button type="button" aria-label="Zoom out" className={ghost} onClick={() => onZoom(stepFactor, 0.5)}>
        <ZoomOut className="size-3.5" />
      </button>
      <button type="button" aria-label="Zoom in" className={ghost} onClick={() => onZoom(1 / stepFactor, 0.5)}>
        <ZoomIn className="size-3.5" />
      </button>
    </div>
  )
}
