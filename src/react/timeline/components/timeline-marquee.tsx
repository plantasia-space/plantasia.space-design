"use client"

import * as React from 'react'

import { cn } from '../../utils'
import { useTimelineDrag } from '../hooks/use-timeline-drag'

export interface TimelineMarqueeProps extends Omit<React.ComponentProps<'div'>, 'onSelect'> {
  /**
   * Live selection as the band is dragged: the ids whose items intersect the rubber-band.
   * `additive` is true when shift is held (the app unions vs. replaces). Emitted on each
   * move; the app commits the selection set (ADR-003). Note: an additive marquee is
   * add-only — drag without shift to replace and de-select.
   */
  onSelect?: (ids: string[], additive: boolean) => void
  /** A press-release with no drag on empty space — clears (the "click empty lane" gesture). */
  onClearSelect?: (additive: boolean) => void
  /**
   * A press-release with no drag on empty space — fired with the raw click event so the consumer can
   * map its `clientX` to a time and seek (the "tap the timeline body to set the playhead" gesture).
   * Fires alongside {@link onClearSelect} (clearing the selection and seeking are not exclusive), and
   * only when the press was NOT a band drag and did NOT land on a clip / control. The marquee is
   * viewport-free, so it hands back the event rather than a seconds value — the consumer owns the
   * pixel→seconds conversion (and any gutter offset).
   */
  onBackgroundClick?: (e: React.MouseEvent) => void
  /** CSS selector for selectable items inside the container (default `[data-clip-id]`). */
  itemSelector?: string
  /** Attribute on each item holding its id (default `data-clip-id`). */
  idAttr?: string
  /** Px the pointer must travel before a press becomes a marquee (vs. a clear-click). Default 3. */
  threshold?: number
  enabled?: boolean
}

interface BandRect {
  left: number
  top: number
  width: number
  height: number
}

interface ClientRect {
  left: number
  top: number
  right: number
  bottom: number
}

function intersects(a: DOMRect, b: ClientRect) {
  return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom)
}

/**
 * TimelineMarquee — a rubber-band selection layer. Wrap the lane content; dragging on empty
 * space (not on an item or other interactive control) draws a band and emits the ids of the
 * items it intersects (`[data-clip-id]` by default — {@link Clip}/{@link AudioClip} set it).
 * A press-release with no drag clears. Built on the kit's one gesture primitive
 * ({@link useTimelineDrag}, viewport-free here — it works in raw client px). GUI only: it
 * computes which ids fall in the band and emits them; the app owns the selection set.
 */
export function TimelineMarquee({ onSelect, onClearSelect, onBackgroundClick, itemSelector = '[data-clip-id]', idAttr = 'data-clip-id', threshold = 3, enabled = true, className, children, ...props }: TimelineMarqueeProps) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [band, setBand] = React.useState<BandRect | null>(null)

  // Captured at press; the item rects are snapshotted once (they don't move during a drag).
  const start = React.useRef({ x: 0, y: 0 })
  const additive = React.useRef(false)
  const items = React.useRef<Array<{ id: string; rect: DOMRect }>>([])
  // Suppress the clear-click that follows a band drag.
  const didDrag = React.useRef(false)

  const interactiveSelector = `${itemSelector},[data-no-marquee],button,[role="slider"],a`

  const drag = useTimelineDrag({
    threshold,
    enabled,
    onDrag: (_s, ev) => {
      const container = ref.current
      if (!container) return
      const rect: ClientRect = {
        left: Math.min(start.current.x, ev.clientX),
        top: Math.min(start.current.y, ev.clientY),
        right: Math.max(start.current.x, ev.clientX),
        bottom: Math.max(start.current.y, ev.clientY),
      }
      const cr = container.getBoundingClientRect()
      setBand({ left: rect.left - cr.left, top: rect.top - cr.top, width: rect.right - rect.left, height: rect.bottom - rect.top })
      const ids = items.current.filter((it) => intersects(it.rect, rect)).map((it) => it.id)
      onSelect?.(ids, additive.current)
    },
    onDragEnd: () => {
      didDrag.current = true
      setBand(null)
    },
  })

  const onPointerDown = (e: React.PointerEvent) => {
    if (!enabled || e.button !== 0) return
    didDrag.current = false // fresh gesture
    // Let items / buttons / handles win their own press.
    if ((e.target as HTMLElement).closest(interactiveSelector)) return
    start.current = { x: e.clientX, y: e.clientY }
    additive.current = e.shiftKey
    // Snapshot the selectable items' rects ONCE — they're static during a marquee drag.
    const container = ref.current
    items.current = container
      ? Array.from(container.querySelectorAll(itemSelector))
          .map((el) => ({ id: el.getAttribute(idAttr) ?? '', rect: el.getBoundingClientRect() }))
          .filter((it) => it.id)
      : []
    drag.onPointerDown(e)
  }

  const onClick = (e: React.MouseEvent) => {
    if (didDrag.current) {
      didDrag.current = false // a band drag just happened — don't also clear
      return
    }
    if ((e.target as HTMLElement).closest(interactiveSelector)) return // clicked an item, not empty space
    onClearSelect?.(e.shiftKey)
    onBackgroundClick?.(e) // empty-lane tap → consumer maps clientX→sec and seeks
  }

  return (
    <div
      ref={ref}
      data-slot="timeline-marquee"
      onPointerDown={enabled ? onPointerDown : undefined}
      onClick={onClick}
      // select-none: a rubber-band drag is a REGION select, not a text select — without this the drag
      // also browser-highlights the clip/track labels it sweeps over. Editable fields opt back in with
      // `select-text` (see EditableName). Mirrors the ruler/zoom-bar, which are already select-none.
      className={cn('relative select-none', className)}
      {...props}
    >
      {children}
      {band && (
        <div
          data-slot="timeline-marquee-band"
          className="pointer-events-none absolute z-20 rounded-sm border border-primary/70 bg-primary/10"
          style={{ left: band.left, top: band.top, width: band.width, height: band.height }}
        />
      )}
    </div>
  )
}
