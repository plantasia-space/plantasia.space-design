"use client"

import * as React from "react"
import { cn } from "../utils"
import { type ArrowGateProps, isInteractive } from "../arrow/types"
import { LockOverlay, gateClasses } from "../arrow/arrow-overlay"
import { ValueParam } from "../arrow/arrow-value-param"
import { clamp, colorSlots, makeDoublePress, startWindowDrag, type StopDrag } from "../arrow/arrow-shared"
import {
  CURVE_KEY,
  type EnvelopeHandle,
  type EnvelopeScale,
  type EnvelopeSegment,
  type EnvelopeValue,
  dragCurve,
  dragEnvelope,
  envelopeDot,
  envelopePath,
  envelopePoints,
  envelopeSegments,
  formatCurve,
  formatEnvelopeTime,
  segmentCurve,
} from "./envelope-model"

export type { EnvelopeSegment, EnvelopeValue } from "./envelope-model"
export { curveShape, formatCurve, formatEnvelopeTime } from "./envelope-model"

const DEFAULT_COLORS = [
  "var(--primary)",
  "var(--primary)",
  "color-mix(in oklab, var(--foreground) 8%, transparent)",
] as const

const DEFAULT_VALUE: EnvelopeValue = { attack: 10, decay: 300, sustain: 0.7, release: 500 }
// Drawing space for the SVG; it stretches to the box with non-scaling strokes.
const VB = 1000

const sameEnv = (a: EnvelopeValue, b: EnvelopeValue) =>
  a.attack === b.attack && a.decay === b.decay && a.sustain === b.sustain && a.release === b.release &&
  a.attackCurve === b.attackCurve && a.decayCurve === b.decayCurve && a.releaseCurve === b.releaseCurve

// Curve handles hide only where bending shows nothing: a zero-time segment, or a
// flat one (decay into 100% sustain). Short-but-real segments — a 10 ms attack —
// stay bendable; the stage points render above them where they overlap.
const MIN_TIME = 0.002
const MIN_RISE = 0.02

export type EnvelopeProps = {
  className?: string
  /** Controlled value — times in ms, sustain 0…1. */
  value?: EnvelopeValue
  /** Initial value when uncontrolled; also what double-click resets a stage to. */
  defaultValue?: EnvelopeValue
  /** Time scale of the attack stage, ms. */
  maxAttack?: number
  /** Time scale of the decay stage, ms. */
  maxDecay?: number
  /** Time scale of the release stage, ms. */
  maxRelease?: number
  /**
   * Default bend for segments whose value has no curve of its own: 'exp' bows
   * attack up and decay / release down. Per-segment curves in the value
   * (attackCurve / decayCurve / releaseCurve) always win.
   */
  curve?: "linear" | "exp"
  /**
   * Show a round handle on attack, decay and release to bend each one on its
   * own (drag ↕, double-click straightens). On by default.
   */
  curveHandles?: boolean
  /**
   * Show Attack / Decay / Sustain / Release number boxes under the graph —
   * ValueParam boxes: drag, wheel or arrow keys, and tap to type on the shared
   * on-screen keypad (needs a NumericKeyboardProvider in the app). On by default.
   */
  numberBoxes?: boolean
  /** Note held. While set (and through the release after it) a dot follows the envelope. */
  gate?: boolean
  /**
   * Semicolon-separated colors, any CSS color incl. `var(--token)`:
   * 0 active (line + points + dot) · 1 fill (drawn at 14%) · 2 sustain guides.
   */
  colors?: string
  onValueChange?: (value: EnvelopeValue) => void
  onValueCommit?: (value: EnvelopeValue) => void
  "aria-label"?: string
} & ArrowGateProps &
  Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue">

/**
 * The shape of a note over time. Drag the three points: the peak sets attack,
 * the corner sets decay (left / right) and sustain (up / down), the last point
 * sets release. The round handle in the middle of attack, decay and release
 * bends that segment alone — up to bow it up, down to bow it down.
 * Double-click a point resets its stage (or straightens a curve); Shift drags at 0.25×.
 * Number boxes underneath take exact values. `className` sizes the whole
 * control; the graph fills what the boxes leave.
 */
export function Envelope({
  className,
  value,
  defaultValue,
  maxAttack = 2000,
  maxDecay = 2000,
  maxRelease = 4000,
  curve = "linear",
  curveHandles = true,
  numberBoxes = true,
  gate = false,
  colors,
  onValueChange,
  onValueCommit,
  readOnly = false,
  disabled = false,
  locked = false,
  "aria-label": ariaLabel,
  ...rest
}: EnvelopeProps) {
  const interactive = isInteractive({ readOnly, disabled, locked })
  const scale: EnvelopeScale = { maxAttack, maxDecay, maxRelease }
  const reset = defaultValue ?? DEFAULT_VALUE

  const isControlled = value !== undefined
  const [internal, setInternal] = React.useState<EnvelopeValue>(reset)
  const current = isControlled ? value : internal
  const latest = React.useRef(current)
  latest.current = current

  const [c0, c1, c2] = colorSlots(colors, DEFAULT_COLORS)
  const boxRef = React.useRef<HTMLDivElement | null>(null)
  const doublePress = React.useRef(makeDoublePress()).current
  const boxStart = React.useRef<EnvelopeValue | null>(null)
  const stopDrag = React.useRef<StopDrag | null>(null)
  React.useEffect(() => () => stopDrag.current?.(), [])
  // A gate turning on mid-drag ends the drag there, committing what was already live.
  React.useEffect(() => {
    if (!interactive) stopDrag.current?.({ end: true })
  }, [interactive])

  const emit = (next: EnvelopeValue) => {
    if (sameEnv(next, latest.current)) return
    latest.current = next
    if (!isControlled) setInternal(next)
    onValueChange?.(next)
  }

  const resetStage = (h: EnvelopeHandle): EnvelopeValue =>
    h === "attack" ? { ...latest.current, attack: reset.attack }
      : h === "decay" ? { ...latest.current, decay: reset.decay, sustain: reset.sustain }
      : { ...latest.current, release: reset.release }

  const beginDrag = (e: React.PointerEvent, h: EnvelopeHandle) => {
    if (!interactive || e.button !== 0 || !boxRef.current) return
    // One drag at a time: a second finger can't take over (or drop) the first.
    if (stopDrag.current) return
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).focus()
    if (doublePress(h)) {
      const next = resetStage(h)
      const changed = !sameEnv(next, latest.current)
      emit(next)
      if (changed) onValueCommit?.(next)
      return
    }
    const rect = boxRef.current.getBoundingClientRect()
    const start = latest.current
    let last = { x: e.clientX, y: e.clientY }
    let dx = 0
    let dy = 0
    stopDrag.current = startWindowDrag(
      ev => {
        const gain = ev.shiftKey ? 0.25 : 1
        dx += ((ev.clientX - last.x) / rect.width) * gain
        dy += ((ev.clientY - last.y) / rect.height) * gain
        last = { x: ev.clientX, y: ev.clientY }
        emit(dragEnvelope(start, h, dx, dy, scale))
      },
      () => {
        stopDrag.current = null
        if (!sameEnv(latest.current, start)) onValueCommit?.(latest.current)
      }, e.pointerId,
    )
  }

  const onHandleKey = (e: React.KeyboardEvent, h: EnvelopeHandle) => {
    if (!interactive) return
    const f = e.shiftKey ? 0.25 : 1
    // One key press = 1% of that stage's share of the width / of the level.
    const x = { ArrowRight: 0.01, ArrowLeft: -0.01 }[e.key as "ArrowRight"] ?? 0
    const y = h === "decay" ? ({ ArrowUp: -0.01, ArrowDown: 0.01 }[e.key as "ArrowUp"] ?? 0) : 0
    if (!x && !y) return
    e.preventDefault()
    const share = h === "attack" ? 0.25 : h === "decay" ? 0.25 : 0.3
    const next = dragEnvelope(latest.current, h, x * share * f, y * f, scale)
    const changed = !sameEnv(next, latest.current)
    emit(next)
    if (changed) onValueCommit?.(next)
  }

  const beginCurveDrag = (e: React.PointerEvent, seg: EnvelopeSegment) => {
    if (!interactive || e.button !== 0 || !boxRef.current) return
    // One drag at a time: a second finger can't take over (or drop) the first.
    if (stopDrag.current) return
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).focus()
    if (doublePress(`${seg}-curve`)) {
      const next = { ...latest.current, [CURVE_KEY[seg]]: 0 }
      const changed = !sameEnv(next, latest.current)
      emit(next)
      if (changed) onValueCommit?.(next)
      return
    }
    const rect = boxRef.current.getBoundingClientRect()
    const start = latest.current
    const startCurve = segmentCurve(start, seg, curve)
    let lastY = e.clientY
    let dy = 0
    stopDrag.current = startWindowDrag(
      ev => {
        dy += ((ev.clientY - lastY) / rect.height) * (ev.shiftKey ? 0.25 : 1)
        lastY = ev.clientY
        emit(dragCurve(start, seg, startCurve, dy))
      },
      () => {
        stopDrag.current = null
        if (!sameEnv(latest.current, start)) onValueCommit?.(latest.current)
      }, e.pointerId,
    )
  }

  const onCurveKey = (e: React.KeyboardEvent, seg: EnvelopeSegment) => {
    if (!interactive) return
    const dir = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const step = e.shiftKey ? 0.0125 : 0.05
    const c = segmentCurve(latest.current, seg, curve)
    const next = dragCurve(latest.current, seg, c, -(dir * step) / 4)
    const changed = !sameEnv(next, latest.current)
    emit(next)
    if (changed) onValueCommit?.(next)
  }

  // Playing-note dot: follows the envelope while the gate is on and through the release.
  const [dot, setDot] = React.useState<{ x: number; level: number } | null>(null)
  const dotRef = React.useRef(dot)
  dotRef.current = dot
  React.useEffect(() => {
    if (typeof window === "undefined" || typeof requestAnimationFrame === "undefined") return
    if (!gate && !dotRef.current) return
    const t0 = performance.now()
    const fromLevel = dotRef.current?.level ?? 0
    let raf = 0
    const tick = () => {
      const t = performance.now() - t0
      const d = envelopeDot(latest.current, scale, gate ? { held: t } : { released: t, fromLevel }, curve)
      setDot(d)
      if (d) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate])

  const p = envelopePoints(current, scale)
  const path = envelopePath(current, scale, VB, VB, curve)
  const segments = curveHandles
    ? envelopeSegments(current, scale, curve).filter(g => Math.abs(g.b.x - g.a.x) >= MIN_TIME && Math.abs(g.b.y - g.a.y) >= MIN_RISE)
    : []
  const handles: { h: EnvelopeHandle; x: number; y: number; label: string; text: string }[] = [
    { h: "attack", x: p.ax, y: 0, label: "attack", text: formatEnvelopeTime(current.attack) },
    {
      h: "decay", x: p.dx, y: p.sy, label: "decay and sustain",
      text: `${formatEnvelopeTime(current.decay)}, sustain ${Math.round(current.sustain * 100)}%`,
    },
    { h: "release", x: p.rx, y: 1, label: "release", text: formatEnvelopeTime(current.release) },
  ]

  // Number boxes: live on drag, commit on release / keypad entry, like the graph.
  // A box streams live values before its commit, so compare the commit against
  // the value when that box interaction began, not the latest live one.
  const setField = (patch: Partial<EnvelopeValue>, commit: boolean) => {
    if (!boxStart.current) boxStart.current = latest.current
    emit({ ...latest.current, ...patch })
    if (!commit) return
    const start = boxStart.current
    boxStart.current = null
    if (!sameEnv(latest.current, start)) onValueCommit?.(latest.current)
  }
  const gates = { readOnly, disabled, locked }
  const fields: { key: "attack" | "decay" | "sustain" | "release"; label: string; max: number }[] = [
    { key: "attack", label: "Attack", max: maxAttack },
    { key: "decay", label: "Decay", max: maxDecay },
    { key: "sustain", label: "Sustain", max: 100 },
    { key: "release", label: "Release", max: maxRelease },
  ]

  return (
    <div
      data-slot="envelope"
      data-locked={locked || undefined}
      data-readonly={readOnly || undefined}
      role="group"
      aria-label={ariaLabel}
      className={cn("flex w-full flex-col gap-2", className)}
      {...rest}
    >
    <div
      data-slot="envelope-graph"
      ref={boxRef}
      className={cn(
        "relative h-[150px] min-h-0 flex-auto border-b border-border select-none touch-none",
        gateClasses(gates),
      )}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${VB} ${VB}`}
        preserveAspectRatio="none"
        className="absolute inset-0 block h-full w-full overflow-visible"
      >
        {[p.dx, p.sx].map((x, i) => (
          <line key={i} x1={x * VB} y1={0} x2={x * VB} y2={VB} stroke={c2} strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
        <path d={`${path} Z`} fill={c1} opacity={0.14} />
        <path d={path} fill="none" stroke={c0} strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {dot && (
        <span
          data-slot="envelope-dot"
          aria-hidden="true"
          className="pointer-events-none absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ left: `${dot.x * 100}%`, top: `${(1 - clamp(dot.level, 0, 1)) * 100}%`, background: c0 }}
        />
      )}
      {segments.map(g => (
        <span
          key={`${g.seg}-curve`}
          data-curve={g.seg}
          role="slider"
          tabIndex={interactive ? 0 : -1}
          aria-label={`${g.seg} curve`}
          aria-valuemin={-1}
          aria-valuemax={1}
          aria-valuenow={g.curve}
          aria-valuetext={formatCurve(g.curve)}
          aria-readonly={readOnly || undefined}
          aria-disabled={disabled || locked || undefined}
          className="absolute z-[1] flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center outline-none focus-visible:ring-1 focus-visible:ring-highlight"
          style={{ left: `${g.mid.x * 100}%`, top: `${g.mid.y * 100}%`, cursor: interactive ? "ns-resize" : undefined }}
          onPointerDown={e => beginCurveDrag(e, g.seg)}
          onKeyDown={e => onCurveKey(e, g.seg)}
        >
          <span className="size-[7px] rounded-full border bg-background" style={{ borderColor: c0 }} />
        </span>
      ))}
      {handles.map(({ h, x, y, label, text }) => (
        <span
          key={h}
          data-handle={h}
          role="slider"
          tabIndex={interactive ? 0 : -1}
          aria-label={label}
          aria-valuetext={text}
          aria-valuemin={0}
          aria-valuemax={h === "attack" ? maxAttack : h === "decay" ? maxDecay : maxRelease}
          aria-valuenow={h === "attack" ? current.attack : h === "decay" ? current.decay : current.release}
          aria-readonly={readOnly || undefined}
          aria-disabled={disabled || locked || undefined}
          className="absolute z-[1] flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center outline-none focus-visible:ring-1 focus-visible:ring-highlight"
          style={{ left: `${x * 100}%`, top: `${y * 100}%`, cursor: interactive ? "move" : undefined }}
          onPointerDown={e => beginDrag(e, h)}
          onKeyDown={e => onHandleKey(e, h)}
        >
          <span className="size-2" style={{ background: c0 }} />
        </span>
      ))}
      <LockOverlay locked={locked} disabled={disabled} />
    </div>
      {numberBoxes && (
        <div data-slot="envelope-params" className="grid grid-cols-4 gap-2">
          {fields.map(({ key, label, max }) => {
            const pct = key === "sustain"
            return (
              <div key={key} data-param={key} className="flex min-w-0 flex-col gap-1">
                <span className="text-[10px] text-muted-foreground">{label}</span>
                <ValueParam
                  label={label}
                  className="w-full"
                  value={pct ? Math.round(current.sustain * 100) : current[key]}
                  min={0}
                  max={max}
                  step={1}
                  defaultValue={pct ? Math.round(reset.sustain * 100) : reset[key]}
                  format={pct ? x => `${Math.round(x)}%` : formatEnvelopeTime}
                  onValueChange={x => setField({ [key]: pct ? x / 100 : x }, false)}
                  onValueCommit={x => setField({ [key]: pct ? x / 100 : x }, true)}
                  {...gates}
                />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
