"use client"

import * as React from "react"

import { cn } from "./utils"

/**
 * ResizeHandle — the grip on a section's top edge that sizes it, BottomDock's handle on its own, for a
 * host whose section already has its place in a layout (an editor's area over a page, a pane in a
 * stack). It owns no size: it reports the one the gesture asks for, between `min` and `max`, and the
 * host applies it (a height, a CSS variable).
 *
 * - Drag it: up grows the section, down shrinks it.
 * - Focus it: ↑/↓ by 16 px (Shift: 64), Home/End for the smallest and the largest.
 * - A touch gets a 44 px target round the grip, mostly above the edge.
 *
 * Place it on the section's top edge (the section `position: relative`); it centres itself on it.
 */
export interface ResizeHandleProps extends Omit<React.ComponentProps<"div">, "onChange"> {
  /** The section's size now, px. */
  size: number
  /** Fires continuously while resizing, with the size the gesture asks for (already within min … max). */
  onSizeChange: (size: number) => void
  /** Fires once when a drag or key resize settles: the moment to keep the size. */
  onResizeEnd?: (size: number) => void
  min?: number
  max?: number
  /** Accessible name of the handle. */
  label?: string
}

const KEY_STEP = 16
const KEY_STEP_LARGE = 64
/** Movement (px) under which a press is no drag. */
const DRAG_SLOP = 4

export function ResizeHandle({ size, onSizeChange, onResizeEnd, min = 0, max = Infinity, label = "Resize", className, ...props }: ResizeHandleProps) {
  const clamp = (px: number) => Math.round(Math.min(max, Math.max(min, px)))
  const drag = React.useRef<{ startY: number; startSize: number; last: number; moved: boolean } | null>(null)
  // A drag ends: on its release, and on a cancel too (the size it reached is shown, so it is the one kept).
  const end = (event: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    event.currentTarget.releasePointerCapture?.(event.pointerId)
    if (d?.moved && d.last !== d.startSize) onResizeEnd?.(d.last)
  }

  return (
    <div
      {...props}
      data-slot="resize-handle"
      role="separator"
      aria-orientation="horizontal"
      aria-label={label}
      aria-valuenow={Math.round(size)}
      aria-valuemin={min}
      aria-valuemax={Number.isFinite(max) ? max : undefined}
      tabIndex={0}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.setPointerCapture?.(event.pointerId)
        // From the size as shown (within min … max, whole px): a drag back to it reports no change.
        const from = clamp(size)
        drag.current = { startY: event.clientY, startSize: from, last: from, moved: false }
      }}
      onPointerMove={(event) => {
        const d = drag.current
        if (!d) return
        // Dragging up (a smaller clientY) grows the section.
        const delta = d.startY - event.clientY
        if (!d.moved) {
          if (Math.abs(delta) < DRAG_SLOP) return
          d.moved = true
        }
        const next = clamp(d.startSize + delta)
        if (next !== d.last) {
          d.last = next
          onSizeChange(next)
        }
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={(event) => {
        const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP
        const next = event.key === "ArrowUp" ? size + step
          : event.key === "ArrowDown" ? size - step
            : event.key === "Home" ? min
              : event.key === "End" ? max
                : null
        if (next === null || !Number.isFinite(next)) return
        event.preventDefault()
        const settled = clamp(next)
        if (settled === Math.round(size)) return
        onSizeChange(settled)
        onResizeEnd?.(settled)
      }}
      className={cn(
        "group/handle absolute inset-x-0 -top-1.5 z-10 flex h-3 cursor-row-resize touch-none items-center justify-center outline-none",
        "pointer-coarse:inset-x-auto pointer-coarse:left-1/2 pointer-coarse:-top-8 pointer-coarse:h-11 pointer-coarse:w-[88px] pointer-coarse:-translate-x-1/2 pointer-coarse:items-start pointer-coarse:pt-[30px]",
        className
      )}
    >
      <span aria-hidden className="bg-border h-1 w-10 rounded-full transition-colors group-hover/handle:bg-foreground/40 group-focus-visible/handle:bg-highlight" />
    </div>
  )
}
