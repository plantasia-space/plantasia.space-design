"use client"

import * as React from "react"
import { Slot } from "@radix-ui/react-slot"

import { cn } from "./utils"
import { useControllable } from "./use-controllable"

/**
 * BottomDock — a panel docked to the bottom of its container, for editor surfaces that keep a
 * stage above and tools below (a studio's module rack, a timeline). Unlike `Drawer` it is not an
 * overlay: it takes layout space, stays interactive with the page, and the user sizes it.
 *
 * - An always-visible **bar** (`bar` prop) — tabs, a title, a `BottomDockTrigger`.
 * - A **handle** above the bar: tap it (or focus it and press Enter) to open or close the dock;
 *   drag it to resize, or focus it and use ↑/↓ (Shift = bigger steps), Home/End for min/max.
 *   Dragging it well past the minimum (`closeThreshold`) closes the dock (it reopens at the size the
 *   drag left it at); dragging it up on a closed dock opens it.
 * - A **body** (children) that collapses away, leaving only the bar.
 *
 * Open state and size are each controlled or uncontrolled. The current body height is exposed on
 * the root as `--bottom-dock-size` (0px when collapsed), so a sibling stage can inset itself.
 */

type Surface = "solid" | "frosted" | "glass" | "clear"

const SURFACE_CLASS: Record<Surface, string> = {
  solid: "bg-card",
  frosted: "surface-frosted",
  glass: "surface-glass",
  clear: "surface-clear",
}

interface BottomDockContextValue {
  open: boolean
  setOpen: (open: boolean) => void
}

const BottomDockContext = React.createContext<BottomDockContextValue | null>(null)

/** Open state of the nearest `BottomDock`, for custom toggles. */
export function useBottomDock(): BottomDockContextValue {
  const ctx = React.useContext(BottomDockContext)
  if (!ctx) throw new Error("useBottomDock must be used inside <BottomDock>")
  return ctx
}

export interface BottomDockProps extends Omit<React.ComponentProps<"section">, "children"> {
  /** Strip at the top of the dock (tabs, title, trigger). */
  bar?: React.ReactNode
  /**
   * Keep the bar while closed (default). `false` = a closed dock folds down to its handle alone,
   * a thin strip at the bottom that opens it with a tap or a drag up.
   */
  barWhenClosed?: boolean
  /** Body content; hidden while collapsed. */
  children?: React.ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Body height in px. */
  size?: number
  defaultSize?: number
  /** Fires continuously while resizing. */
  onSizeChange?: (size: number) => void
  /** Fires once when a drag or key resize settles — the moment to persist the size. */
  onResizeEnd?: (size: number) => void
  /** Smallest body height in px. */
  minSize?: number
  /** Largest body height in px. The fraction below still applies when it is smaller. */
  maxSize?: number
  /**
   * Named resting heights (body px). A drag released near one settles on it, and the arrow keys
   * move from stop to stop (min and max are the ends); any height in range stays reachable by drag.
   */
  stops?: ReadonlyArray<number>
  /** Largest body height as a fraction of the dock's parent height (ignored when unmeasurable). */
  maxFraction?: number
  /**
   * How far (px) below `minSize` the handle has to be dragged to close the dock on release.
   * `false` = a drag only resizes.
   */
  closeThreshold?: number | false
  /** Accessible name of the resize handle. */
  resizeLabel?: string
  surface?: Surface
}

const KEY_STEP = 16
const KEY_STEP_LARGE = 64
/** How close (px) a released drag must be to a stop to settle on it. */
const STOP_PULL = 16
/** Movement (px) under which a press on the handle is a tap (open/close), not a drag. */
const TAP_SLOP = 4
/** A second tap within this many ms is the rest of a double-click, not a new toggle. */
const DOUBLE_TAP_MS = 350

export function BottomDock({
  bar,
  barWhenClosed = true,
  children,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  size: sizeProp,
  defaultSize = 320,
  onSizeChange,
  onResizeEnd,
  minSize = 160,
  maxSize: maxSizeProp = Infinity,
  stops,
  maxFraction = 0.72,
  closeThreshold = 96,
  resizeLabel = "Resize panel",
  surface = "solid",
  className,
  style,
  ref,
  ...props
}: BottomDockProps) {
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange)
  const [size, setSize] = useControllable(sizeProp, defaultSize, onSizeChange)
  const rootRef = React.useRef<HTMLElement | null>(null)
  // The consumer's ref and ours both need the root (ours measures the parent for the max size).
  const setRoot = React.useCallback(
    (el: HTMLElement | null) => {
      rootRef.current = el
      if (typeof ref === "function") ref(el)
      else if (ref) (ref as React.MutableRefObject<HTMLElement | null>).current = el
    },
    [ref]
  )
  const drag = React.useRef<{
    /** Where the size is measured from: the press, or the point where a drag opened the dock. */
    startY: number
    startSize: number
    last: number
    /** The size before the gesture, which a resize is compared against. */
    originSize: number
    /** Open, or opened by this gesture (the `open` prop lags a re-render behind). */
    opened: boolean
    moved: boolean
    closing: boolean
  } | null>(null)
  // Shown on the root while a release would close the dock, so the consumer can hint it.
  const [closing, setClosing] = React.useState(false)
  // When the last tap ended, so the second half of a double-click doesn't undo the first.
  const lastTap = React.useRef(0)

  // Re-render when the parent's height changes (viewport resize, rotation), so the max is
  // re-applied to the shown size without waiting for the next interaction.
  const [, setParentHeight] = React.useState(0)
  React.useEffect(() => {
    const parent = rootRef.current?.parentElement
    if (!parent || typeof ResizeObserver === "undefined") return undefined
    const ro = new ResizeObserver(() => setParentHeight(parent.clientHeight))
    ro.observe(parent)
    return () => ro.disconnect()
  }, [])

  // Never below minSize: on a screen too short for both, the smallest body the content needs wins.
  const maxSize = React.useCallback(() => {
    const parentHeight = rootRef.current?.parentElement?.clientHeight ?? 0
    const byFraction = parentHeight > 0 ? Math.round(parentHeight * maxFraction) : Infinity
    return Math.max(minSize, Math.min(maxSizeProp, byFraction))
  }, [minSize, maxSizeProp, maxFraction])

  const clamp = React.useCallback(
    (px: number) => Math.round(Math.min(maxSize(), Math.max(minSize, px))),
    [minSize, maxSize]
  )

  const shownSize = clamp(size)

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    drag.current = {
      startY: event.clientY,
      startSize: shownSize,
      last: shownSize,
      originSize: shownSize,
      opened: open,
      moved: false,
      closing: false,
    }
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d) return
    // Dragging up (smaller clientY) grows the dock.
    const delta = d.startY - event.clientY
    if (!d.moved) {
      if (Math.abs(delta) < TAP_SLOP) return
      d.moved = true
    }
    if (!d.opened) {
      // A closed dock opens on the way up, at its minimum, and grows from there with the finger.
      if (delta <= 0) return
      d.opened = true
      d.startY = event.clientY
      d.startSize = clamp(minSize)
      d.last = d.startSize
      setOpen(true)
      setSize(d.startSize)
      return
    }
    const raw = d.startSize + delta
    const willClose = closeThreshold !== false && raw <= minSize - closeThreshold
    if (willClose !== d.closing) {
      d.closing = willClose
      setClosing(willClose)
    }
    const next = clamp(raw)
    if (next !== d.last) {
      d.last = next
      setSize(next)
    }
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d) return
    drag.current = null
    event.currentTarget.releasePointerCapture?.(event.pointerId)
    if (d.closing) setClosing(false)
    const released = event.type !== "pointercancel"
    // A tap opens or closes the dock; it never resizes it. A double-click counts once.
    if (!d.moved) {
      if (!released) return
      const now = event.timeStamp
      if (now - lastTap.current < DOUBLE_TAP_MS) return
      lastTap.current = now
      setOpen(!open)
      return
    }
    // A drag that never opened the dock (down on a closed one) changes nothing.
    if (!d.opened) return
    // Past the threshold: a release closes; a cancel keeps what shows but reports no chosen size.
    if (d.closing) {
      if (released) setOpen(false)
      return
    }
    let settled = d.last
    // Only a real drag settles on a stop; a cancelled gesture keeps wherever it got to.
    const near = released
      ? reachableStops().find((stop) => Math.abs(stop - d.last) <= STOP_PULL)
      : undefined
    if (near !== undefined && near !== d.last) {
      settled = near
      setSize(near)
    }
    if (settled !== d.originSize) onResizeEnd?.(settled)
  }

  /** The stops inside the current range, plus its two ends, ascending. */
  function reachableStops(): number[] {
    if (!stops?.length) return []
    const inRange = stops.map(clamp)
    return [...new Set([clamp(minSize), ...inRange, clamp(Infinity)])].sort((a, b) => a - b)
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    let next: number | null = null
    const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP
    const ladder = event.shiftKey ? [] : reachableStops()
    switch (event.key) {
      case "ArrowUp":
        next = ladder.length ? (ladder.find((stop) => stop > shownSize) ?? shownSize) : shownSize + step
        break
      case "ArrowDown":
        next = ladder.length ? ([...ladder].reverse().find((stop) => stop < shownSize) ?? shownSize) : shownSize - step
        break
      case "Home":
        next = minSize
        break
      case "End":
        next = maxSize()
        break
      case "Enter":
        event.preventDefault()
        setOpen(!open)
        return
      default:
        return
    }
    event.preventDefault()
    if (!open) setOpen(true)
    const clamped = clamp(next)
    if (clamped !== shownSize) {
      setSize(clamped)
      onResizeEnd?.(clamped)
    }
  }

  const max = maxSize()
  const handleOnly = !open && !barWhenClosed
  const context = React.useMemo(() => ({ open, setOpen }), [open, setOpen])

  return (
    <BottomDockContext.Provider value={context}>
      <section
        ref={setRoot}
        data-slot="bottom-dock"
        data-state={open ? "open" : "closed"}
        data-closing={closing || undefined}
        data-handle-only={handleOnly || undefined}
        className={cn(
          "text-card-foreground relative flex shrink-0 flex-col border-t",
          SURFACE_CLASS[surface],
          handleOnly && "h-3",
          className
        )}
        style={{ ...style, ["--bottom-dock-size" as string]: open ? `${shownSize}px` : "0px" }}
        {...props}
      >
        <div
          data-slot="bottom-dock-handle"
          role="separator"
          aria-orientation="horizontal"
          aria-label={resizeLabel}
          aria-valuenow={open ? shownSize : 0}
          aria-valuemin={minSize}
          aria-valuemax={Number.isFinite(max) ? max : undefined}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={onKeyDown}
          className={cn(
            "group/handle absolute inset-x-0 -top-1.5 z-10 flex h-3 touch-none items-center justify-center outline-none",
            // Touch: a 44 px target around the grip, mostly above the edge so it doesn't cover the
            // bar's own controls; narrow, so the stage and the bar stay tappable either side.
            "pointer-coarse:inset-x-auto pointer-coarse:left-1/2 pointer-coarse:-top-8 pointer-coarse:h-11 pointer-coarse:w-[88px] pointer-coarse:-translate-x-1/2 pointer-coarse:items-start pointer-coarse:pt-[30px]",
            open ? "cursor-row-resize" : "cursor-pointer",
            // Folded to the handle: the grip sits inside the strip instead of on its top edge. On
            // touch the 44 px target rises from the strip's bottom, the grip inside the strip.
            handleOnly &&
              "top-0 h-full pointer-coarse:top-auto pointer-coarse:bottom-0 pointer-coarse:h-11 pointer-coarse:items-end pointer-coarse:pt-0 pointer-coarse:pb-1"
          )}
        >
          <span
            aria-hidden
            className={cn(
              "bg-border h-1 w-10 rounded-full transition-colors group-hover/handle:bg-foreground/40 group-focus-visible/handle:bg-highlight",
              closing && "bg-foreground/70 group-hover/handle:bg-foreground/70"
            )}
          />
        </div>
        {bar != null && !handleOnly && (
          <div data-slot="bottom-dock-bar" className="flex min-h-10 items-center gap-2 px-3">
            {bar}
          </div>
        )}
        <div
          data-slot="bottom-dock-body"
          hidden={!open}
          className="min-h-0 overflow-auto"
          style={{ height: shownSize }}
        >
          {children}
        </div>
      </section>
    </BottomDockContext.Provider>
  )
}

export interface BottomDockTriggerProps extends React.ComponentProps<"button"> {
  asChild?: boolean
}

/** Toggles the nearest `BottomDock` open/collapsed. Reflects state via `aria-expanded`. */
export function BottomDockTrigger({ asChild = false, onClick, className, ...props }: BottomDockTriggerProps) {
  const { open, setOpen } = useBottomDock()
  const Comp = asChild ? Slot : "button"
  return (
    <Comp
      data-slot="bottom-dock-trigger"
      data-state={open ? "open" : "closed"}
      aria-expanded={open}
      type={asChild ? undefined : "button"}
      onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
        onClick?.(event)
        if (!event.defaultPrevented) setOpen(!open)
      }}
      className={className}
      {...props}
    />
  )
}
