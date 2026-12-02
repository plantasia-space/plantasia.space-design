"use client"

import * as React from "react"
import { cn } from "../utils"
import { type ArrowGateProps, isInteractive } from "./types"
import { LockOverlay, gateClasses } from "./arrow-overlay"
import { composeHandlers, clamp, colorSlots, startWindowDrag, type StopDrag } from "./arrow-shared"
import { type BarScale, barIndex, barValue, bipolarOrigin, paintBars, sameValues } from "./multislider-model"

const DEFAULT_COLORS = [
  "var(--primary)",
  "color-mix(in oklab, var(--foreground) 5%, transparent)",
  "var(--primary)",
  "var(--foreground)",
] as const

export type MultisliderProps = {
  className?: string
  /** One value per bar; its length is the number of bars. Controlled. */
  value?: number[]
  /** Initial values when uncontrolled; also what Alt-click resets a bar to. */
  defaultValue?: number[]
  min?: number
  max?: number
  /** Snap every bar to this grid. */
  step?: number
  /** 'bipolar' fills from the middle of the range, up or down. */
  style?: "bar" | "bipolar"
  /** Bars side by side (default) or stacked rows whose values grow to the right. */
  orientation?: "horizontal" | "vertical"
  /** Index of the current step, drawn with the playhead colour so a sequencer can show where it is. */
  playhead?: number | null
  /**
   * The bars that play: `length` of them from `start`, wrapping past the last. The others are dimmed,
   * still drawn and editable (a sequencer lane's own loop).
   */
  loop?: { start: number; length: number } | null
  /** Show "bar N · value" while drawing. */
  showReadout?: boolean
  /** Formats values for the readout and aria-valuetext. */
  format?: (x: number) => string
  /**
   * Semicolon-separated colors, any CSS color incl. `var(--token)`:
   * 0 active fill · 1 track · 2 cap · 3 playhead cap.
   */
  colors?: string
  /** Live while drawing, with the bar just touched. */
  onValueChange?: (values: number[], index: number) => void
  /** Once on release (or per key press), when anything changed. */
  onValueCommit?: (values: number[], index: number) => void
  "aria-label"?: string
} & ArrowGateProps &
  Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue" | "style">

/**
 * A row of values you draw: velocities, pitch offsets, probabilities, gates
 * per step. Press and sweep across the bars — every bar under the pointer takes
 * the value at its height, and fast moves fill the bars in between. Shift-click
 * draws a straight line from the last bar you touched; Alt-click resets a bar.
 * With focus, ←/→ pick a bar and ↑/↓ change it.
 */
export function Multislider({
  className,
  value,
  defaultValue,
  min = 0,
  max = 1,
  step,
  style = "bar",
  orientation = "horizontal",
  playhead = null,
  loop = null,
  showReadout = true,
  format,
  colors,
  onValueChange,
  onValueCommit,
  readOnly = false,
  disabled = false,
  locked = false,
  "aria-label": ariaLabel,
  onPointerDown: onPointerDownProp,
  onKeyDown: onKeyDownProp,
  ...rest
}: MultisliderProps) {
  const interactive = isInteractive({ readOnly, disabled, locked })
  const scale: BarScale = { min, max, step }
  const vertical = orientation === "vertical"
  const bipolar = style === "bipolar"
  const origin = bipolar ? bipolarOrigin(scale) : min

  const isControlled = value !== undefined
  const [internal, setInternal] = React.useState<number[]>(() => defaultValue?.slice() ?? [])
  const current = isControlled ? value : internal
  const latest = React.useRef(current)
  latest.current = current

  const [c0, c1, c2, c3] = colorSlots(colors, DEFAULT_COLORS)
  const fmt = format ?? ((x: number) => String(Math.round(x * 100) / 100))

  const [readout, setReadout] = React.useState<string | null>(null)
  const [focusIndex, setFocusIndex] = React.useState(0)
  // Last bar touched (across gestures), for Shift-click lines.
  const lastTouched = React.useRef<{ i: number; v: number } | null>(null)
  const stopDrag = React.useRef<StopDrag | null>(null)
  React.useEffect(() => () => stopDrag.current?.(), [])
  // A gate turning on mid-drag ends the drag there, committing what was already live.
  React.useEffect(() => {
    if (!interactive) stopDrag.current?.({ end: true })
  }, [interactive])

  const emit = (next: number[], index: number) => {
    if (sameValues(next, latest.current)) return
    latest.current = next
    if (!isControlled) setInternal(next)
    onValueChange?.(next, index)
  }

  const resetValue = (i: number) => clamp(defaultValue?.[i] ?? origin, min, max)

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || e.button !== 0) return
    // One drag at a time: a second finger can't take over (or drop) the first.
    if (stopDrag.current) return
    const count = latest.current.length
    if (!count) return
    e.preventDefault()
    e.currentTarget.focus()
    const rect = e.currentTarget.getBoundingClientRect()
    const at = (ev: { clientX: number; clientY: number }) => {
      const along = vertical ? (ev.clientY - rect.top) / rect.height : (ev.clientX - rect.left) / rect.width
      const height = vertical ? (ev.clientX - rect.left) / rect.width : 1 - (ev.clientY - rect.top) / rect.height
      return { i: barIndex(along, count), v: barValue(height, scale) }
    }
    const start = latest.current
    const p = at(e)
    setFocusIndex(p.i)

    if (e.altKey) {
      const next = start.slice()
      next[p.i] = resetValue(p.i)
      emit(next, p.i)
      lastTouched.current = { i: p.i, v: next[p.i] }
      if (!sameValues(next, start)) onValueCommit?.(next, p.i)
      return
    }

    const from = e.shiftKey && lastTouched.current ? lastTouched.current : p
    let prev = p
    emit(paintBars(start, from.i, from.v, p.i, p.v, scale), p.i)
    lastTouched.current = p
    if (showReadout) setReadout(`bar ${p.i + 1} · ${fmt(p.v)}`)

    stopDrag.current = startWindowDrag(
      ev => {
        const q = at(ev)
        emit(paintBars(latest.current, prev.i, prev.v, q.i, q.v, scale), q.i)
        prev = q
        lastTouched.current = q
        setFocusIndex(q.i)
        if (showReadout) setReadout(`bar ${q.i + 1} · ${fmt(q.v)}`)
      },
      () => {
        stopDrag.current = null
        setReadout(null)
        if (!sameValues(latest.current, start)) onValueCommit?.(latest.current, prev.i)
      }, e.pointerId,
    )
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!interactive || !current.length) return
    const i = clamp(focusIndex, 0, current.length - 1)
    const back = vertical ? "ArrowUp" : "ArrowLeft"
    const fwd = vertical ? "ArrowDown" : "ArrowRight"
    const up = vertical ? "ArrowRight" : "ArrowUp"
    const down = vertical ? "ArrowLeft" : "ArrowDown"
    if (e.key === back || e.key === fwd) {
      e.preventDefault()
      setFocusIndex(clamp(i + (e.key === fwd ? 1 : -1), 0, current.length - 1))
      return
    }
    if (e.key !== up && e.key !== down) return
    e.preventDefault()
    let inc = step && step > 0 ? step : (max - min) / 100
    if (e.shiftKey) inc *= 0.25
    const v = barValue(((current[i] + (e.key === up ? inc : -inc)) - min) / (max - min), scale)
    const next = paintBars(current, i, v, i, v, scale)
    if (sameValues(next, current)) return
    emit(next, i)
    onValueCommit?.(next, i)
  }

  const pct = (v: number) => (max === min ? 0 : ((clamp(v, min, max) - min) / (max - min)) * 100)
  const originPct = pct(origin)
  const focused = clamp(focusIndex, 0, Math.max(0, current.length - 1))

  return (
    <div
      data-slot="multislider"
      data-orientation={orientation}
      data-style={style}
      data-locked={locked || undefined}
      data-readonly={readOnly || undefined}
      role="slider"
      tabIndex={interactive ? 0 : -1}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={current[focused]}
      aria-valuetext={current.length ? `bar ${focused + 1}: ${fmt(current[focused])}` : undefined}
      aria-readonly={readOnly || undefined}
      aria-disabled={disabled || locked || undefined}
      className={cn(
        "relative flex gap-0.5 select-none touch-none outline-none focus-visible:ring-1 focus-visible:ring-highlight",
        vertical ? "h-40 w-full flex-col border-l border-border" : "h-[120px] w-full border-b border-border",
        gateClasses({ readOnly, disabled, locked }),
        className,
      )}
      style={{ cursor: interactive ? "crosshair" : undefined }}
      {...rest}
      onPointerDown={composeHandlers(onPointerDownProp, onPointerDown)}
      onKeyDown={composeHandlers(onKeyDownProp, onKeyDown)}
    >
      {bipolar && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={vertical
            ? { top: 0, bottom: 0, left: `${originPct}%`, width: 1, background: "color-mix(in oklab, var(--foreground) 14%, transparent)" }
            : { left: 0, right: 0, bottom: `${originPct}%`, height: 1, background: "color-mix(in oklab, var(--foreground) 14%, transparent)" }}
        />
      )}
      {current.map((v, i) => {
        const p = pct(v)
        const a = Math.min(p, bipolar ? originPct : 0)
        const b = Math.max(p, bipolar ? originPct : 0)
        const isPlayhead = playhead === i
        const outside = !!loop && (((i - loop.start) % current.length) + current.length) % current.length >= loop.length
        return (
          <span
            key={i}
            data-slot="multislider-bar"
            data-playhead={isPlayhead || undefined}
            data-outside={outside || undefined}
            className="pointer-events-none relative min-h-0 min-w-0 flex-1"
            style={{ background: c1, ...(outside ? { opacity: 0.3 } : {}) }}
          >
            <span
              className="absolute"
              style={vertical
                ? { top: 0, bottom: 0, left: `${a}%`, width: `${b - a}%`, background: c0, opacity: 0.55 }
                : { left: 0, right: 0, bottom: `${a}%`, height: `${b - a}%`, background: c0, opacity: 0.55 }}
            />
            <span
              className="absolute"
              style={vertical
                ? { top: 0, bottom: 0, left: `${p}%`, width: 2, transform: "translateX(-50%)", background: isPlayhead ? c3 : c2 }
                : { left: 0, right: 0, bottom: `${p}%`, height: 2, transform: "translateY(50%)", background: isPlayhead ? c3 : c2 }}
            />
          </span>
        )
      })}
      {readout && (
        <span
          data-slot="multislider-readout"
          className="pointer-events-none absolute right-1 top-1 z-10 bg-background/80 px-1 text-[11px] tabular-nums text-muted-foreground"
        >
          {readout}
        </span>
      )}
      <LockOverlay locked={locked} disabled={disabled} />
    </div>
  )
}
