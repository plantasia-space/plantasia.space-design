"use client"

import * as React from "react"

import { cn } from "./utils"

/**
 * PinchZoom — zoom into what it holds (a picture, a figure) where it lies, with no controls of its
 * own: a two-finger pinch, the wheel (a trackpad's pinch arrives as one) or a double tap zooms;
 * zoomed, a drag moves it, and a double tap goes back. What it holds never leaves its frame by more
 * than its zoomed half.
 *
 * It only draws the zoom. A host that also reads drags on the same surface (a carousel's swipe)
 * listens to `onZoomedChange` and lets go of its own drag while zoomed.
 *
 * `resetKey` goes back to no zoom when it changes (another picture took the place).
 */
export type PinchZoomProps = Omit<React.ComponentProps<"div">, "onChange"> & {
  /** How far it zooms. Default 4. */
  maxScale?: number
  /** The zoom a double tap goes to. Default 2.5. */
  tapScale?: number
  /** No gesture zooms while true, and any zoom is dropped. */
  disabled?: boolean
  /** Told when it becomes zoomed, and when it is back to its own size. */
  onZoomedChange?: (zoomed: boolean) => void
  /** Back to no zoom when this changes. */
  resetKey?: React.Key
}

type Zoom = { scale: number; x: number; y: number }
const NO_ZOOM: Zoom = { scale: 1, x: 0, y: 0 }

function PinchZoom({
  maxScale = 4,
  tapScale = 2.5,
  disabled = false,
  onZoomedChange,
  resetKey,
  className,
  style,
  children,
  onPointerDown,
  onPointerMove,
  onDoubleClick,
  ...props
}: PinchZoomProps) {
  const ref = React.useRef<HTMLDivElement | null>(null)
  const [zoom, setZoom] = React.useState<Zoom>(NO_ZOOM)
  const zoomed = zoom.scale > 1

  const hold = React.useCallback(
    (next: Zoom): Zoom => {
      const scale = Math.min(maxScale, Math.max(1, next.scale))
      const el = ref.current
      if (scale === 1 || !el) return NO_ZOOM
      const reachX = (el.offsetWidth * (scale - 1)) / 2
      const reachY = (el.offsetHeight * (scale - 1)) / 2
      return {
        scale,
        x: Math.min(reachX, Math.max(-reachX, next.x)),
        y: Math.min(reachY, Math.max(-reachY, next.y)),
      }
    },
    [maxScale]
  )

  React.useEffect(() => setZoom(NO_ZOOM), [resetKey, disabled])

  const told = React.useRef(false)
  React.useEffect(() => {
    if (told.current === zoomed) return
    told.current = zoomed
    onZoomedChange?.(zoomed)
  }, [zoomed, onZoomedChange])

  // The wheel is not passive, so the page behind never scrolls while it zooms.
  React.useEffect(() => {
    const el = ref.current
    if (!el || disabled) return undefined
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      setZoom((z) => hold({ ...z, scale: z.scale * Math.exp(-event.deltaY / 300) }))
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
  }, [hold, disabled])

  const pointers = React.useRef(new Map<number, { x: number; y: number }>())
  const pinch = React.useRef<{ span: number; scale: number } | null>(null)
  // A finger lifted anywhere is lifted: forgotten wherever it ends, so the next touch is never read
  // as a pinch with it.
  React.useEffect(() => {
    const forget = (event: PointerEvent) => {
      pointers.current.delete(event.pointerId)
      if (pointers.current.size < 2) pinch.current = null
    }
    window.addEventListener("pointerup", forget)
    window.addEventListener("pointercancel", forget)
    return () => {
      window.removeEventListener("pointerup", forget)
      window.removeEventListener("pointercancel", forget)
    }
  }, [])
  const span = () => {
    const [a, b] = [...pointers.current.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }

  return (
    <div
      {...props}
      ref={ref}
      data-slot="pinch-zoom"
      data-zoomed={zoomed || undefined}
      className={cn("touch-none select-none", className)}
      style={{
        ...style,
        ...(zoomed
          ? { transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})`, cursor: "grab" }
          : null),
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event)
        if (disabled) return
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
        if (pointers.current.size === 2) pinch.current = { span: span(), scale: zoom.scale }
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event)
        const before = pointers.current.get(event.pointerId)
        if (!before || disabled) return
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
        if (pointers.current.size === 2 && pinch.current?.span) {
          const { span: from, scale } = pinch.current
          setZoom((z) => hold({ ...z, scale: scale * (span() / from) }))
        } else if (pointers.current.size === 1 && zoomed) {
          const dx = event.clientX - before.x
          const dy = event.clientY - before.y
          setZoom((z) => hold({ ...z, x: z.x + dx, y: z.y + dy }))
        }
      }}
      onDoubleClick={(event) => {
        onDoubleClick?.(event)
        if (disabled) return
        setZoom((z) => (z.scale > 1 ? NO_ZOOM : hold({ ...z, scale: tapScale })))
      }}
    >
      {children}
    </div>
  )
}

export { PinchZoom }
