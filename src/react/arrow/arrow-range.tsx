"use client"

import * as React from "react"
import { cn } from "../utils"
import { type ArrowGateProps, isInteractive } from "./types"
import { LockOverlay, gateClasses } from "./arrow-overlay"
import { colorSlots, makeDoublePress, startWindowDrag, type StopDrag } from "./arrow-shared"
import {
  type RangeBounds,
  type RangeValue,
  drawRange,
  positionOf,
  rangeTag,
  sameRange,
  scaleRange,
  shiftRange,
  valueAt,
} from "./range-model"

export type { RangeValue } from "./range-model"
export { rangeTag } from "./range-model"

type Handle = "min" | "eq" | "max"
type DragKind = Handle | "shift" | "draw"

const DEFAULT_COLORS = [
  "var(--primary)",
  "color-mix(in oklab, var(--foreground) 16%, transparent)",
  "var(--foreground)",
  "color-mix(in oklab, var(--foreground) 22%, transparent)",
  "var(--primary)",
] as const

/** More ticks than this and the track draws none (it still snaps). */
const MAX_TICKS = 200

export type ArrowRangeProps = {
  className?: string
  /** Controlled mapping. The three points may sit in any order. */
  value?: RangeValue
  /** Initial mapping when uncontrolled; also what double-click resets a handle to. */
  defaultValue?: RangeValue
  /** Lower bound of the parameter. */
  min?: number
  /** Upper bound of the parameter. */
  max?: number
  /** Snap every point to this grid. */
  step?: number
  /** Draw a tick per step on the track. */
  steps?: boolean
  /**
   * 'auto' (the default) picks from the longer side of the box, like Max's
   * rslider. Vertical puts min at the bottom and max at the top.
   */
  orientation?: "auto" | "horizontal" | "vertical"
  /**
   * Semicolon-separated colors, any CSS color incl. `var(--token)`:
   * 0 active (arrows + bar) · 1 track · 2 equilibrium · 3 ticks · 4 the live tick.
   */
  colors?: string
  /** Live, on every change during a drag or key press. */
  onValueChange?: (value: RangeValue) => void
  /** Once, when the interaction ends and the mapping changed. */
  onValueCommit?: (value: RangeValue) => void
  /** Readout for each handle's aria-valuetext. */
  format?: (x: number) => string
  /**
   * 3 (the default): min, equilibrium and max, an axis mapping. 2: a plain low → high range, the two
   * arrows facing each other and no equilibrium (it is kept at the middle, so `value.eq` means nothing).
   */
  points?: 2 | 3
  /** A logarithmic track (min > 0): lengths, times, frequencies. */
  log?: boolean
  /**
   * Where the value the range drives stands now, drawn on the track as an accent tick (a monitor,
   * not a handle): the note a range plays, the velocity it gives. Null or absent: none.
   */
  live?: number | null
  /** A word over the live tick ("E4"). */
  liveText?: string
  "aria-label"?: string
} & ArrowGateProps &
  Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue">

/**
 * Axis mapping: min → equilibrium on one half of an axis's throw,
 * equilibrium → max on the other. Values may cross, so inverse and fold
 * mappings come for free. Drag the arrows or the line; press an empty part of
 * the track and drag to draw a new range; drag the bar to move it all
 * (Alt-drag to expand / shrink around equilibrium). Shift drags at 0.25×.
 */
export function ArrowRange({
  className,
  value,
  defaultValue,
  min = 0,
  max = 100,
  step,
  steps = false,
  orientation = "auto",
  colors,
  onValueChange,
  onValueCommit,
  format,
  points = 3,
  log = false,
  live = null,
  liveText,
  readOnly = false,
  disabled = false,
  locked = false,
  "aria-label": ariaLabel,
  ...rest
}: ArrowRangeProps) {
  const interactive = isInteractive({ readOnly, disabled, locked })
  const bounds: RangeBounds = { lo: min, hi: max, step, log }
  const fallback: RangeValue = defaultValue ?? { min, eq: (min + max) / 2, max }

  const isControlled = value !== undefined
  const [internal, setInternal] = React.useState<RangeValue>(fallback)
  const current = isControlled ? value : internal
  const latest = React.useRef(current)
  latest.current = current

  const [c0, c1, c2, c3, c4] = colorSlots(colors, DEFAULT_COLORS)

  // Resolve 'auto' against the box's own shape.
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const trackRef = React.useRef<HTMLDivElement | null>(null)
  const [autoVertical, setAutoVertical] = React.useState(false)
  React.useEffect(() => {
    if (orientation !== "auto" || !rootRef.current || typeof ResizeObserver === "undefined") return
    const el = rootRef.current
    const measure = () => {
      const r = el.getBoundingClientRect()
      setAutoVertical(r.height > r.width)
    }
    // Measure now rather than waiting for the observer's first callback, which
    // is deferred to the next frame (and paused entirely in a background tab).
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [orientation])
  const vertical = orientation === "vertical" || (orientation === "auto" && autoVertical)

  const twoPoint = points === 2
  const emit = (value: RangeValue) => {
    // Two points: the equilibrium stays at the middle, so moving the bar or drawing keeps it out of the way.
    const next = twoPoint ? { ...value, eq: (value.min + value.max) / 2 } : value
    if (sameRange(next, latest.current)) return
    latest.current = next
    if (!isControlled) setInternal(next)
    onValueChange?.(next)
  }

  const doublePress = React.useRef(makeDoublePress()).current
  const stopDrag = React.useRef<StopDrag | null>(null)
  React.useEffect(() => () => stopDrag.current?.(), [])
  // A gate turning on mid-drag ends the drag there, committing what was already live.
  React.useEffect(() => {
    if (!interactive) stopDrag.current?.({ end: true })
  }, [interactive])

  const tOf = (e: { clientX: number; clientY: number }, rect: DOMRect) =>
    vertical ? 1 - (e.clientY - rect.top) / rect.height : (e.clientX - rect.left) / rect.width

  const beginDrag = (e: React.PointerEvent, kind: DragKind) => {
    if (!interactive || e.button !== 0 || !trackRef.current) return
    // One drag at a time: a second finger can't take over (or drop) the first.
    if (stopDrag.current) return
    e.preventDefault()
    e.stopPropagation()
    if (kind !== "draw" && kind !== "shift" && doublePress(kind)) {
      const reset = { ...latest.current, [kind]: fallback[kind] }
      emit(reset)
      onValueCommit?.(reset)
      return
    }
    const rect = trackRef.current.getBoundingClientRect()
    const start = latest.current
    const t0 = tOf(e, rect)
    const scale = kind === "shift" && e.altKey
    let lastT = t0
    // Accumulated, gain-scaled travel since the press — a mid-drag Shift change
    // only rescales what comes after it.
    let travel = 0
    const handleStart = kind === "min" || kind === "eq" || kind === "max" ? positionOf(start[kind], bounds) : 0

    const move = (ev: { clientX: number; clientY: number; shiftKey: boolean }) => {
      const t = tOf(ev, rect)
      travel += (t - lastT) * (ev.shiftKey ? 0.25 : 1)
      lastT = t
      if (kind === "draw") emit(drawRange(t0, t, start, bounds))
      else if (kind === "shift") {
        emit(scale ? scaleRange(start, 1 + travel * 2, bounds) : shiftRange(start, travel * (max - min), bounds))
      } else emit({ ...latest.current, [kind]: valueAt(handleStart + travel, bounds) })
    }
    if (kind === "draw") move({ clientX: e.clientX, clientY: e.clientY, shiftKey: false })
    stopDrag.current = startWindowDrag(move, () => {
      stopDrag.current = null
      if (!sameRange(latest.current, start)) onValueCommit?.(latest.current)
    }, e.pointerId)
  }

  const onHandleKey = (e: React.KeyboardEvent, key: Handle) => {
    if (!interactive) return
    let inc = step && step > 0 ? step : (max - min) / 100
    if (e.shiftKey) inc *= 0.25
    const v = latest.current[key]
    let next: number | null = null
    if (e.key === "ArrowUp" || e.key === "ArrowRight") next = v + inc
    else if (e.key === "ArrowDown" || e.key === "ArrowLeft") next = v - inc
    else if (e.key === "Home") next = min
    else if (e.key === "End") next = max
    if (next === null) return
    e.preventDefault()
    const updated = { ...latest.current, [key]: valueAt(positionOf(next, bounds), bounds) }
    const changed = !sameRange(updated, latest.current)
    emit(updated)
    if (changed) onValueCommit?.(updated)
  }

  const pct = (v: number) => positionOf(v, bounds) * 100
  const low = Math.min(current.min, current.eq, current.max)
  const high = Math.max(current.min, current.eq, current.max)

  // Leg between two values, 2px thick across the track.
  const leg = (a: number, b: number, opacity: number): React.CSSProperties =>
    vertical
      ? { left: "50%", bottom: `${pct(Math.min(a, b))}%`, height: `${Math.abs(pct(b) - pct(a))}%`, width: 2, transform: "translateX(-50%)", background: c0, opacity }
      : { top: "50%", left: `${pct(Math.min(a, b))}%`, width: `${Math.abs(pct(b) - pct(a))}%`, height: 2, transform: "translateY(-50%)", background: c0, opacity }

  // A triangle whose tip sits on the value. dir +1 points toward higher
  // values (right / up), -1 toward lower ones; the arrows face equilibrium.
  const arrowStyle = (v: number, dir: 1 | -1): React.CSSProperties =>
    vertical
      ? { left: "50%", top: `${100 - pct(v)}%`, padding: "0 6px 12px", transform: dir > 0 ? "translate(-50%,0)" : "translate(-50%,-100%) scaleY(-1)", cursor: interactive ? "ns-resize" : undefined }
      : { top: "50%", left: `${pct(v)}%`, padding: "6px 0 6px 12px", transform: dir > 0 ? "translate(-100%,-50%)" : "translate(0,-50%) scaleX(-1)", cursor: interactive ? "ew-resize" : undefined }

  const handleProps = (key: Handle, label: string) => ({
    role: "slider" as const,
    tabIndex: interactive ? 0 : -1,
    "aria-label": label,
    "aria-valuemin": min,
    "aria-valuemax": max,
    "aria-valuenow": current[key],
    "aria-valuetext": format ? format(current[key]) : undefined,
    "aria-readonly": readOnly || undefined,
    "aria-disabled": disabled || locked || undefined,
    "data-handle": key,
    onPointerDown: (e: React.PointerEvent) => beginDrag(e, key),
    onKeyDown: (e: React.KeyboardEvent) => onHandleKey(e, key),
  })

  const triangle = vertical ? (
    <svg width="12" height="10" viewBox="0 0 12 10" style={{ display: "block" }} aria-hidden="true">
      <path d="M0 10L6 0L12 10Z" fill="currentColor" />
    </svg>
  ) : (
    <svg width="10" height="12" viewBox="0 0 10 12" style={{ display: "block" }} aria-hidden="true">
      <path d="M0 0L10 6L0 12Z" fill="currentColor" />
    </svg>
  )

  const ticks: number[] = []
  if (steps && step && step > 0 && (max - min) / step <= MAX_TICKS) {
    for (let v = min; v <= max + step / 1000; v += step) ticks.push(v)
  }

  const tag = rangeTag(current)

  return (
    <div
      data-slot="arrow-range"
      data-orientation={vertical ? "vertical" : "horizontal"}
      data-tag={tag ?? undefined}
      data-locked={locked || undefined}
      data-readonly={readOnly || undefined}
      ref={rootRef}
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "relative select-none touch-none",
        vertical ? "h-[150px] w-6 py-2.5" : "h-6 w-full px-2.5",
        gateClasses({ readOnly, disabled, locked }),
        className,
      )}
      {...rest}
    >
      <div
        ref={trackRef}
        data-slot="arrow-range-track"
        className="relative h-full w-full"
        style={{ cursor: interactive ? "crosshair" : undefined }}
        onPointerDown={e => beginDrag(e, "draw")}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={vertical
            ? { left: "50%", top: 0, bottom: 0, width: 1, transform: "translateX(-50%)", background: c1 }
            : { top: "50%", left: 0, right: 0, height: 1, transform: "translateY(-50%)", background: c1 }}
        />
        {ticks.map(v => (
          <span
            key={v}
            aria-hidden="true"
            className="pointer-events-none absolute"
            style={vertical
              ? { left: "50%", bottom: `${pct(v)}%`, width: 3, height: 1, transform: "translate(-50%,50%)", background: c3 }
              : { top: "50%", left: `${pct(v)}%`, width: 1, height: 3, transform: "translate(-50%,-50%)", background: c3 }}
          />
        ))}
        <span
          data-slot="arrow-range-bar"
          aria-hidden="true"
          className="absolute"
          style={{
            ...(vertical
              ? { left: "50%", width: 12, bottom: `${pct(low)}%`, height: `${pct(high) - pct(low)}%`, transform: "translateX(-50%)" }
              : { top: "50%", height: 12, left: `${pct(low)}%`, width: `${pct(high) - pct(low)}%`, transform: "translateY(-50%)" }),
            cursor: interactive ? "grab" : undefined,
          }}
          onPointerDown={e => beginDrag(e, "shift")}
        />
        {twoPoint ? (
          <span aria-hidden="true" className="pointer-events-none absolute" style={leg(current.min, current.max, 1)} />
        ) : (
          <>
            <span aria-hidden="true" className="pointer-events-none absolute" style={leg(current.min, current.eq, 0.55)} />
            <span aria-hidden="true" className="pointer-events-none absolute" style={leg(current.eq, current.max, 1)} />
          </>
        )}
        {!twoPoint && <span
          {...handleProps("eq", "equilibrium")}
          className="absolute z-[1] flex items-center justify-center outline-none focus-visible:ring-1 focus-visible:ring-highlight"
          style={vertical
            ? { left: 0, right: 0, top: `${100 - pct(current.eq)}%`, height: 12, transform: "translateY(-50%)", cursor: interactive ? "ns-resize" : undefined }
            : { top: 0, bottom: 0, left: `${pct(current.eq)}%`, width: 12, transform: "translateX(-50%)", cursor: interactive ? "ew-resize" : undefined }}
        >
          <span style={vertical ? { width: "100%", height: 2, background: c2 } : { width: 2, height: "100%", background: c2 }} />
        </span>}
        <span
          {...handleProps("min", twoPoint ? "low" : "minimum")}
          className="absolute z-[2] flex outline-none focus-visible:ring-1 focus-visible:ring-highlight"
          style={{ ...arrowStyle(current.min, (twoPoint ? current.max : current.eq) >= current.min ? 1 : -1), color: c0 }}
        >
          {triangle}
        </span>
        <span
          {...handleProps("max", twoPoint ? "high" : "maximum")}
          className="absolute z-[2] flex outline-none focus-visible:ring-1 focus-visible:ring-highlight"
          style={{ ...arrowStyle(current.max, (twoPoint ? current.min : current.eq) <= current.max ? -1 : 1), color: c0 }}
        >
          {triangle}
        </span>
        {live !== null && Number.isFinite(live) && (
          <span
            data-slot="arrow-range-live"
            aria-hidden="true"
            className="pointer-events-none absolute z-[3] flex flex-col items-center"
            style={vertical
              ? { top: `${100 - pct(live)}%`, left: "50%", transform: "translate(-50%,-50%)" }
              : { left: `${pct(live)}%`, top: "50%", transform: "translate(-50%,-100%)" }}
          >
            {liveText && !vertical && <span className="mb-px text-[9px] leading-[9px] font-bold whitespace-nowrap" style={{ color: c4 }}>{liveText}</span>}
            <span style={{ width: 2, height: 9, background: c4, transform: vertical ? "rotate(90deg)" : "translateY(50%)" }} />
          </span>
        )}
      </div>
      <LockOverlay locked={locked} disabled={disabled} />
    </div>
  )
}
