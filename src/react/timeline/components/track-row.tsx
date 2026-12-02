"use client"

import * as React from 'react'
import { GripVertical } from 'lucide-react'

import { cn } from '../../utils'
import type { TrackReorderRowProps } from '../hooks/use-track-reorder'

/** Default gutter width (px) for the left identity column — share it across rows + ruler. */
export const TIMELINE_GUTTER = 200

/**
 * Coerce a CSS colour to the `#rrggbb` a native `<input type=color>` accepts: pass 6-digit hex
 * through, strip the alpha off 8-digit hex, expand 3-digit shorthand, and fall back to mid-grey for
 * anything else (tokens / named colours the picker can't display — the user's pick then replaces it).
 */
function toHexColor(c: string): string {
  const v = c.trim()
  if (/^#[0-9a-f]{6}$/i.test(v)) return v
  if (/^#[0-9a-f]{8}$/i.test(v)) return v.slice(0, 7)
  if (/^#[0-9a-f]{3}$/i.test(v)) return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`
  return '#888888'
}

export interface TrackRowProps extends React.ComponentProps<'div'> {
  /** Left identity column width in px (default {@link TIMELINE_GUTTER}). Keep equal across rows. */
  gutter?: number
  /** Row height in px (default 56). */
  height?: number
  /**
   * A thin colour rail down the left of the gutter — identifies the channel by colour. Any CSS
   * colour (incl. `var(--token)`). When {@link onRailColor} is set the rail becomes a colour-picker
   * swatch (native `<input type=color>`); otherwise it's a static stripe.
   */
  railColor?: string
  /** Make the rail an editable swatch — fires the chosen colour. The app persists it (intent only). */
  onRailColor?: (color: string) => void
  /** Identity content for the left gutter (icon + name + count). */
  header?: React.ReactNode
  /** Show the drag-handle affordance in the gutter (presentational unless `reorder` is wired). */
  dragHandle?: boolean
  /**
   * Drag-to-reorder wiring from {@link useTrackReorder} (`reorder.rowProps(index)`): makes the
   * grip handle grab this lane, lets it follow the pointer, and parts neighbours to make room.
   * Omit and the grip stays a presentational affordance.
   */
  reorder?: TrackReorderRowProps
  /**
   * Freeze this row to the top of the scroller at this px offset (Excel-style header row). Stacks the
   * fixed chrome rows (zoom / ruler / segment) so they stay visible while the lanes scroll vertically.
   * Omit for a normal scrolling lane.
   */
  stickyTop?: number
  /**
   * Freeze the identity gutter to the left of the scroller so the track name/colour stays visible while
   * the lanes scroll horizontally (Excel-style frozen column). Default true — the timeline gutter is a
   * reference column. Set false to opt a row out.
   */
  stickyGutter?: boolean
  /** Lane content (clips/blocks). Rendered in a `position:relative` lane box. */
  children?: React.ReactNode
}

/**
 * TrackRow — one lane row: a fixed-width identity gutter on the left and a
 * `position:relative` lane on the right that its clip children position into (via the
 * viewport's `secToPx`). Presentation only — the clips emit move/trim intent; reorder
 * intent comes from the `reorder` prop ({@link useTrackReorder}). Compose rows under a
 * {@link TrackGroup} or directly.
 */
export function TrackRow({
  gutter = TIMELINE_GUTTER,
  height = 56,
  railColor,
  onRailColor,
  header,
  dragHandle = true,
  reorder,
  stickyTop,
  stickyGutter = true,
  className,
  children,
  style,
  ...props
}: TrackRowProps) {
  const offsetY = reorder?.offsetY ?? 0
  const reordering = !!reorder?.dragging
  const isHeader = stickyTop != null
  // Freeze-panes stacking: clips 0 < marquee box 20 < frozen gutters 23 < frozen header rows 25 <
  // frozen corner 30 < a row being dragged 40 (so the grabbed row floats over the frozen chrome).
  const gutterZ = isHeader ? 30 : 23
  return (
    <div
      data-slot="track-row"
      data-reordering={reordering || undefined}
      className={cn(
        'flex border-b border-border',
        // The grabbed row floats above its neighbours (incl. the frozen chrome); parting rows ease in.
        reordering && 'relative z-40 bg-background shadow-lg',
        isHeader && 'bg-background',
        reorder?.settling && 'transition-transform duration-150',
        className,
      )}
      style={{
        height,
        ...(isHeader ? { position: 'sticky', top: stickyTop, zIndex: 25 } : null),
        ...(offsetY ? { transform: `translateY(${offsetY}px)` } : null),
        ...style,
      }}
      {...props}
    >
      <div
        className="flex flex-none bg-background"
        // The row's `border-b` sits on the row (below the frozen gutter's z-layer), so its 1px line is
        // NOT covered by the gutter's opaque background — anything painted behind the gutter (e.g. the
        // playhead scrolled under it) bleeds through that 1px seam as dots. Re-draw the divider as an
        // opaque box-shadow IN the gutter's own (higher) z-layer so the column reads as a solid,
        // unbroken panel over whatever passes behind it.
        style={{
          boxShadow: '0 1px 0 0 var(--border)',
          ...(stickyGutter ? { position: 'sticky', left: 0, zIndex: gutterZ } : null),
        }}
      >
        {railColor != null &&
          (onRailColor ? (
            <label
              data-slot="track-rail"
              className="relative w-1 flex-none cursor-pointer"
              style={{ backgroundColor: railColor }}
              title="Set track colour"
            >
              <input
                type="color"
                value={toHexColor(railColor)}
                onChange={(e) => onRailColor(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                aria-label="Set track colour"
              />
            </label>
          ) : (
            <span data-slot="track-rail" className="w-1 flex-none" style={{ backgroundColor: railColor }} aria-hidden />
          ))}
        <div
          className="flex flex-none items-center gap-2 border-r border-border px-3"
          style={{ width: gutter - (railColor != null ? 4 : 0) }}
        >
          {dragHandle &&
          (reorder ? (
            // A focusable wrapper carries the gesture + keyboard handlers (an SVG icon doesn't
            // reliably take focus/keys); the grip glyph inside is decorative.
            <span
              {...reorder.handleProps}
              className="flex-none cursor-grab touch-none rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-highlight active:cursor-grabbing"
            >
              <GripVertical className="size-3.5" aria-hidden />
            </span>
          ) : (
            <GripVertical className="size-3.5 flex-none cursor-grab text-muted-foreground" aria-hidden />
          ))}
          <div className="min-w-0 flex-1 text-xs">{header}</div>
        </div>
      </div>
      <div className="relative min-w-0 flex-1">{children}</div>
    </div>
  )
}
