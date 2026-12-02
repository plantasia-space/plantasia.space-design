"use client"

import * as React from "react"

import { cn } from "./utils"
import { useControllable } from "./use-controllable"

/**
 * SideDock — the platform's one side panel on the right edge, `BottomDock`'s sibling for the side:
 * an assistant, an inspector, a list of what is playing, local files. Not an overlay by design: the
 * host gives it its room (from `onSizeChange`), so the stage beside it shrinks rather than hides
 * under it. No border, as the platform's panels have none.
 *
 * - A **resize handle** on its left edge: drag it, or focus it and use ←/→ (Shift = bigger steps),
 *   Home/End for min/max. `resizable={false}` makes a fixed rail.
 * - **Open / closed**, controlled or not. Closed, it slides out past the edge and stays mounted;
 *   its handle stays on the edge, so it can be dragged back out (`closeBelow` set) — no button needed.
 * - **Drag to close** (`closeBelow`): let go narrower than that and it closes; its width is kept for
 *   the next open (at least `reopenSize`), so it never reopens as a sliver.
 * - Its width is controlled or uncontrolled; the person's width is never overwritten by a narrow
 *   room, it is shown clamped and reported as such (`onShownSizeChange`), so a host insetting its
 *   stage reserves what is shown. Its own content can read it as `--side-dock-size`. The slide's length is `--side-dock-slide` (default 200ms), set by the host.
 */

type Surface = "solid" | "frosted" | "glass" | "clear"

const SURFACE_CLASS: Record<Surface, string> = {
  solid: "bg-card",
  frosted: "surface-frosted",
  glass: "surface-glass",
  clear: "surface-clear",
}

export interface SideDockProps extends React.ComponentProps<"aside"> {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Width in px. */
  size?: number
  defaultSize?: number
  /** Fires continuously while resizing, and when a stored width is clamped to the room. */
  onSizeChange?: (size: number) => void
  /** Fires once when a drag or key resize settles — the moment to persist the size. */
  onResizeEnd?: (size: number) => void
  /** Fires when a drag takes hold of the edge: from then on the width is the person's. */
  onResizeStart?: () => void
  /** The width it shows (px; 0 closed): a stored width wider than the room is shown clamped. For a host insetting its stage. */
  onShownSizeChange?: (size: number) => void
  /** Narrowest width in px. */
  minSize?: number
  /** Widest width in px. The fraction below still applies when it is smaller. */
  maxSize?: number
  /** Widest width as a fraction of the dock's parent width (ignored when unmeasurable), so the stage keeps its share. */
  maxFraction?: number
  /** False: a fixed rail, no handle. */
  resizable?: boolean
  /** Let go of a drag narrower than this (px) and the dock closes; closed, its handle on the edge pulls it back out. */
  closeBelow?: number
  /** The least width it reopens at after a drag closed it. */
  reopenSize?: number
  /** Accessible name of the resize handle. */
  resizeLabel?: string
  surface?: Surface
}

const KEY_STEP = 16
const KEY_STEP_LARGE = 64

export function SideDock({
  children,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  size: sizeProp,
  defaultSize = 360,
  onSizeChange,
  onResizeEnd,
  onResizeStart,
  onShownSizeChange,
  minSize = 280,
  maxSize: maxSizeProp = Infinity,
  maxFraction = 0.5,
  resizable = true,
  closeBelow,
  reopenSize,
  resizeLabel = "Resize panel",
  surface = "solid",
  className,
  style,
  ref,
  ...props
}: SideDockProps) {
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange)
  const [size, setSize] = useControllable(sizeProp, defaultSize, onSizeChange)
  const rootRef = React.useRef<HTMLElement | null>(null)
  // The consumer's ref and ours both need the root (ours measures the parent for the max size).
  const setRoot = React.useCallback(
    (el: HTMLElement | null) => {
      rootRef.current = el
      if (typeof ref === "function") {
        // A ref that returns its own cleanup gets it run, as React would without us in between.
        const cleanup = ref(el)
        if (typeof cleanup === "function") {
          return () => {
            rootRef.current = null
            cleanup()
          }
        }
      } else if (ref) (ref as React.MutableRefObject<HTMLElement | null>).current = el
      return undefined
    },
    [ref]
  )
  // The drag in flight: the pointer that started it (only that one moves it), where it began, and
  // the width under it now — below `minSize` (down to 0) only while it may close.
  const drag = React.useRef<{ pointerId: number; startX: number; startSize: number; restore: number; last: number; handle: HTMLElement } | null>(null)
  const [dragSize, setDragSize] = React.useState<number | null>(null)
  // A drag that closed the dock: its width is given back while the slide is still off, or the dock
  // would grow back and play its closing slide a second time. The slide returns a frame later.
  const [settling, setSettling] = React.useState(false)
  React.useEffect(() => {
    if (!settling) return undefined
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setSettling(false))
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [settling])

  // The parent's width, measured before the first paint and again when it changes (window resize,
  // rotation): the max follows it, and nothing reads layout while dragging.
  const [parentWidth, setParentWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const parent = rootRef.current?.parentElement
    if (!parent) return undefined
    setParentWidth(parent.clientWidth)
    if (typeof ResizeObserver === "undefined") return undefined
    const ro = new ResizeObserver(() => setParentWidth(parent.clientWidth))
    ro.observe(parent)
    return () => ro.disconnect()
  }, [])

  // Never below minSize: on a screen too narrow for both, the smallest panel the content needs wins.
  const maxSize = React.useCallback(() => {
    const byFraction = parentWidth > 0 ? Math.round(parentWidth * maxFraction) : Infinity
    return Math.max(minSize, Math.min(maxSizeProp, byFraction))
  }, [minSize, maxSizeProp, maxFraction, parentWidth])

  const clamp = React.useCallback(
    (px: number) => Math.round(Math.min(maxSize(), Math.max(minSize, px))),
    [minSize, maxSize]
  )

  const shownSize = clamp(size)
  const shownRef = React.useRef(onShownSizeChange)
  shownRef.current = onShownSizeChange
  // A key resize settles when the key comes up (a held arrow repeats), and is reported then.
  const keyed = React.useRef<number | null>(null)

  const canClose = closeBelow !== undefined
  // An open dock is never drawn narrower than its minimum: dragged past it, it holds there (the grip
  // says when letting go closes it). Pulled out from the edge, it shows as far as it is pulled.
  const liveSize = dragSize === null ? shownSize : open ? Math.max(minSize, dragSize) : dragSize
  // Pulled out from the edge, it shows under the hand before it is open: it opens on release.
  const showing = open || dragSize !== null
  // What it shows, before paint: a host insets its stage by it in the same frame.
  const shown = showing ? liveSize : 0
  React.useLayoutEffect(() => {
    shownRef.current?.(shown)
  }, [shown])

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || drag.current) return
    // Closed, only a dock that may close can be pulled back out from the edge.
    if (!open && !canClose) return
    event.preventDefault()
    // A pointer that cannot be captured (gone already) still drags, from the handle's own events.
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId)
    } catch {}
    // From the edge, a closed dock starts at nothing; its width is what a drag that lets go too
    // narrow gives back, never less than `reopenSize`.
    const start = open ? shownSize : 0
    drag.current = { pointerId: event.pointerId, startX: event.clientX, startSize: start, restore: Math.max(shownSize, reopenSize ?? 0), last: start, handle: event.currentTarget }
    setDragSize(start)
    onResizeStart?.()
    // The drag ends wherever the pointer is let go, or when the browser takes it, even where the
    // handle never hears of it (capture refused or lost): a drag left open would leave the handle
    // dead and the slide off for the rest of the session.
    window.addEventListener("pointerup", onWindowEnd)
    window.addEventListener("pointercancel", onWindowEnd)
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || event.pointerId !== d.pointerId) return
    // Dragging left (smaller clientX) widens the dock; it may run to nothing only if it may close.
    const raw = d.startSize + (d.startX - event.clientX)
    const next = Math.round(Math.min(maxSize(), Math.max(canClose ? 0 : minSize, raw)))
    // Kept on the drag itself, not read back off state on release: a release can land before the
    // last move has rendered.
    d.last = next
    setDragSize(next)
    if (open && next >= minSize) setSize(next)
  }

  // The latest finish, for the window listeners added at pointerdown (they outlive the render).
  const finishRef = React.useRef<(pointerId: number, cancelled: boolean) => void>(() => {})
  finishRef.current = (pointerId, cancelled) => {
    const d = drag.current
    if (!d || pointerId !== d.pointerId) return
    drag.current = null
    window.removeEventListener("pointerup", onWindowEnd)
    window.removeEventListener("pointercancel", onWindowEnd)
    try {
      d.handle.releasePointerCapture?.(pointerId)
    } catch {}
    setDragSize(null)
    // A cancelled gesture (the browser took the pointer) was never let go of: nothing closes or opens,
    // the width stays where it got to (within range), and nothing is reported.
    if (cancelled) {
      if (open && d.last >= minSize) setSize(clamp(d.last))
      return
    }
    // Let go too narrow: that was the closing (or, pulled from the edge, no opening). The width
    // under it is given back for the next open, settled.
    if (canClose && d.last < (closeBelow as number)) {
      if (open) {
        setSettling(true)
        setSize(d.restore)
        setOpen(false)
        if (d.restore !== size) onResizeEnd?.(d.restore)
      }
      return
    }
    const settled = clamp(d.last)
    if (settled !== size) setSize(settled)
    if (!open) setOpen(true)
    if (settled !== d.startSize) onResizeEnd?.(settled)
  }
  const onWindowEnd = React.useCallback((event: PointerEvent) => finishRef.current(event.pointerId, event.type === "pointercancel"), [])
  React.useEffect(
    () => () => {
      window.removeEventListener("pointerup", onWindowEnd)
      window.removeEventListener("pointercancel", onWindowEnd)
    },
    [onWindowEnd]
  )

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    finishRef.current(event.pointerId, event.type === "pointercancel" || event.type === "lostpointercapture")
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!open) return
    const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP
    let next: number
    switch (event.key) {
      case "ArrowLeft":
        next = shownSize + step
        break
      case "ArrowRight":
        next = shownSize - step
        break
      case "Home":
        next = minSize
        break
      case "End":
        next = maxSize()
        break
      default:
        return
    }
    event.preventDefault()
    const clamped = clamp(next)
    if (clamped !== shownSize) {
      setSize(clamped)
      keyed.current = clamped
    }
  }

  function onKeyUp() {
    if (keyed.current === null) return
    onResizeEnd?.(keyed.current)
    keyed.current = null
  }

  const max = maxSize()
  const dragging = dragSize !== null || settling
  // Let go now and the dock closes: the grip says so before it happens.
  const closing = canClose && dragSize !== null && dragSize < (closeBelow as number)

  return (
    <aside
      ref={setRoot}
      data-slot="side-dock"
      data-state={showing ? "open" : "closed"}
      data-resizing={dragging || undefined}
      className={cn(
        "group/dock text-card-foreground relative flex shrink-0 flex-col",
        // The slide in and out; never under a hand dragging the edge, which must follow it exactly.
        "transition-transform ease-in-out duration-[var(--side-dock-slide,200ms)] data-[resizing]:transition-none",
        "data-[state=closed]:translate-x-full",
        SURFACE_CLASS[surface],
        className
      )}
      style={{ ...style, width: liveSize, ["--side-dock-size" as string]: `${liveSize}px` }}
      {...props}
    >
      {resizable && (
        <div
          data-slot="side-dock-handle"
          role="separator"
          aria-orientation="vertical"
          aria-label={resizeLabel}
          aria-valuenow={open ? shownSize : 0}
          aria-valuemin={minSize}
          aria-valuemax={Number.isFinite(max) ? max : undefined}
          tabIndex={open ? 0 : -1}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          onBlur={onKeyUp}
          className={cn(
            "group/handle absolute inset-y-0 -left-1.5 z-10 flex w-3 cursor-col-resize touch-none items-center justify-center outline-none",
            // Closed: the handle is what is left on the edge, and only where it may pull the dock back out.
            !open && !canClose && "hidden",
            // Touch: a 44 px target around the grip, narrow in height so the panel's own controls stay tappable.
            "pointer-coarse:inset-y-auto pointer-coarse:top-1/2 pointer-coarse:-left-8 pointer-coarse:h-[88px] pointer-coarse:w-11 pointer-coarse:-translate-y-1/2 pointer-coarse:justify-end pointer-coarse:pr-[30px]"
          )}
        >
          <span
            aria-hidden
            data-slot="side-dock-grip"
            className={cn(
              // Shown while open, as BottomDock's grip is: the edge reads as one that moves. Closed, the
              // edge shows it only under the hand that may pull the dock back out.
              "h-10 w-1 rounded-full transition-colors",
              !open && dragSize === null && "opacity-0 group-hover/handle:opacity-100",
              // One colour at a time, in this order: a drag that will close the dock warns as
              // BottomDock's does; a drag; the keyboard's focus; the hand over it; at rest.
              closing
                ? "bg-foreground/70"
                : dragSize !== null
                  ? "bg-foreground/40"
                  : "bg-border group-hover/handle:bg-foreground/40 group-focus-visible/handle:bg-highlight"
            )}
          />
        </div>
      )}
      {/* The content scrolls inside; the handle stays outside the scroller, never clipped. */}
      {/* Closed, it is out of view: nothing in it can be reached, but it keeps its state. */}
      <div data-slot="side-dock-body" inert={!open || undefined} className="flex min-h-0 flex-1 flex-col overflow-auto">
        {children}
      </div>
    </aside>
  )
}
