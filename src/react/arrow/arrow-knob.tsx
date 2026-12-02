"use client"

import * as React from "react"
import { cn } from "../utils"
import { type ArrowGateProps, type ArrowValueCallbacks, isInteractive } from "./types"
import { LockOverlay, gateClasses } from "./arrow-overlay"
import { chainHandlers, composeHandlers, acceptedSpan, localBox, resolveColors, stepOn, useCanvasPaint, useThemeVersion, useWheelHandler } from "./arrow-shared"
import {
  clockToCanvas,
  knobArc,
  knobOrigin,
  knobRatio,
  knobStepDots,
  knobValue,
  markZone,
  normSweep,
  ratioFromClockAngle,
  snapOnTurn,
  snapToDetent,
  snapToMarks,
  sweepStart,
} from "./knob-geometry"

type Tracking = "rel" | "abs"

// Zero faces down (6 o'clock), as on WAC's knob. All angles go through
// knob-geometry (clock degrees, 180° = 6 o'clock) so a shorter sweep keeps its
// gap centred at the bottom.

export type KnobProps = {
  className?: string
  value?: number
  defaultValue?: number
  min?: number
  max?: number
  step?: number
  /** Logarithmic mapping. Kept for existing callers; prefer `exponent`. */
  log?: boolean
  /**
   * Curve between the turn and the value: 1 is linear, above 1 spends more of
   * the turn on low values (frequencies, times), below 1 on high ones.
   * Ignored when `log` is set.
   */
  exponent?: number
  /**
   * A symmetric-log taper with this knee, in value units (a frequency shift: fine within ±10 Hz,
   * kHz at the ends). The detent, the marks' zone, the wheel and the keys then measure along the
   * turn (`detent` 0.02 is 2 % of the turn, not of the range). Wins over `log` and `exponent`.
   */
  knee?: number
  /**
   * Draw the compass rose. On by default — the navigation knob. Module knobs
   * turn it off and get a soft background disc instead.
   */
  rose?: boolean
  /**
   * Degrees of travel. 360 (a full turn from 6 o'clock) by default; a smaller
   * value leaves a gap centred at the bottom and draws a thin track over the
   * usable arc.
   */
  sweep?: number
  /**
   * Where the fill starts: the zero end, or the centre for values that go both ways. The centre
   * sits on 0 when the range crosses it (e.g. −24…+12 dB), otherwise on the middle.
   */
  origin?: "start" | "center"
  /** Overrides where a centre origin sits, in value units. Also the detent's snap target. */
  originValue?: number
  /**
   * Snap zone around the origin. A value this close to the origin — as a
   * fraction of the distance from the origin to the end of travel — becomes
   * exactly the origin, so a sweep through it always lands on the neutral value.
   * 0 (the default) turns it off.
   */
  detent?: number
  /**
   * A mapped range to show on the track ring, in value units — for example the part of the travel
   * an automation axis drives. [from, to] is one arc. [min, rest, max] is one arc over all three
   * values, with a tick at min and at max: a mapping that moves both ways from where it rests.
   * Display only.
   */
  mappedRange?: readonly [number, number] | readonly [number, number, number] | null
  /**
   * Ticks on the rim at these values (a normal speed, a stop). With a `detent`, a value within
   * `detent` × half the range of a tick lands exactly on it (half the turn with a `knee`).
   */
  marks?: readonly number[] | null
  /**
   * The only values accepted right now, [lo, hi], inside min…max: a value outside is held at the
   * nearest end. The refused parts of the track are drawn dashed. The value itself is left alone
   * until it next changes.
   */
  limit?: readonly [number, number] | null
  /**
   * Draw one dot per step position around the dial, lit up to the value.
   * Snapping itself comes from `step`. No dots above `stepsMax` positions.
   */
  steps?: boolean
  /** The most step positions drawn as dots (default 32). */
  stepsMax?: number
  /**
   * A rule every value lands on after the step and the detent (semitone ratios, say). A key or wheel
   * step that would land back where it started carries on to the next value the rule gives.
   */
  snap?: (value: number) => number
  /** Optional name per step position for the readout, e.g. ["1/4", "1/8"]. */
  stepLabels?: string[]
  /**
   * Semicolon-separated colors for the knob visuals. Accepts any CSS color,
   * including theme tokens via `var(--token)` (resolved live, re-resolves on
   * theme change). Plain colour values only — the canvas can't paint oklch.
   * Index mapping (five positions):
   * 0: needle + fill color
   * 1: compass-rose outline color (also the sweep track)
   * 2: background circle fill color (use 'transparent' to disable; with
   *    `rose={false}` a transparent slot falls back to a soft disc)
   * 3: lit step dot
   * 4: unlit step dot
   * 5: rim marks and the dashed limit (default: the track colour)
   * Defaults to theme tokens: needle = --primary, rose = --input.
   */
  colors?: string
  sensitivity?: number // relative drag sensitivity multiplier
  tracking?: Tracking // "rel" | "abs"
  showLabel?: boolean
  tooltip?: boolean
  /** Decimal places for the default value display (override with `format`). */
  precision?: number
  onChange?: (value: number) => void
  format?: (x: number) => string // optional formatter
  "aria-label"?: string
  "aria-labelledby"?: string
} & ArrowGateProps &
  ArrowValueCallbacks &
  Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">

export function Knob({
  className,
  value,
  defaultValue,
  min = 0,
  max = 100,
  step = 1,
  log = false,
  exponent = 1,
  knee,
  rose = true,
  sweep = 360,
  origin = "start",
  originValue,
  detent = 0,
  mappedRange = null,
  marks = null,
  limit = null,
  steps = false,
  stepsMax,
  snap,
  stepLabels,
  colors = "var(--primary);var(--input);transparent;var(--primary);var(--input)",
  sensitivity = 0.8,
  tracking = "rel",
  showLabel = false,
  tooltip = false,
  precision = 2,
  onChange,
  onValueChange,
  onValueCommit,
  commitIfUnchanged = false,
  readOnly = false,
  disabled = false,
  locked = false,
  format,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  onPointerDown: onPointerDownProp,
  onKeyDown: onKeyDownProp,
  onMouseEnter: onMouseEnterProp,
  onMouseLeave: onMouseLeaveProp,
  ...rest
}: KnobProps) {
  const interactive = isInteractive({ readOnly, disabled, locked })
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  // Resolve colours against the widget's OWN theme scope (not document.body) so a knob mounted inside
  // a themed portal reads that scope's tokens. Callback ref bumps state on mount so the resolve re-runs.
  const [scopeEl, setScopeEl] = React.useState<HTMLElement | null>(null)
  const setContainer = React.useCallback((el: HTMLDivElement | null) => {
    containerRef.current = el
    setScopeEl(el)
  }, [])
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const ctxRef = React.useRef<CanvasRenderingContext2D | null>(null)

  // Moves on theme changes, so the colours are resolved again
  const themeVersion = useThemeVersion()

  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = React.useState<number>(() => {
    if (isControlled) return value as number
    if (typeof defaultValue === "number") return defaultValue
    return min
  })
  const currentValue = isControlled ? (value as number) : internalValue
  // Latest stepped value, so end-of-interaction handlers can commit the final
  // value without waiting for a state flush.
  const latestValueRef = React.useRef(currentValue)
  latestValueRef.current = currentValue
  // Last value handed to onValueCommit, to suppress a redundant commit unless
  // commitIfUnchanged opts into WAC's notifyIfUnchanged parity.
  const lastCommittedRef = React.useRef<number | undefined>(undefined)

  const [dragging, setDragging] = React.useState(false)
  const [hover, setHover] = React.useState(false)
  // Last pointer position (re-anchored every move) + the live un-stepped drag
  // ratio. Accumulating in ratio space keeps sensitivity constant for both
  // linear and log scales, and incremental delta means toggling a fine-adjust
  // modifier mid-drag changes the gain without jumping the value.
  const lastPosRef = React.useRef({ x: 0, y: 0 })
  const dragRatioRef = React.useRef(0)
  // Timestamp of the previous pointer-down, for manual double-click detection
  // (pointerdown preventDefault suppresses the native dblclick event).
  const lastDownAtRef = React.useRef(0)

  const layoutRef = React.useRef({
    width: 0,
    height: 0,
    cx: 0,
    cy: 0,
    radius: 0,
  })

  // Parse colors (supports CSS var(...), nested vars, and converts to computed color)
  const coltab = React.useMemo(() => {
    const parts = colors.split(";").map(s => s.trim())
    while (parts.length < 5) parts.push("#000")
    if (parts.length < 6) parts.push(parts[1])
    if (typeof window === "undefined") return parts
    return resolveColors(parts, scopeEl ?? document.body)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors, themeVersion, scopeEl])

  const clamp = (v: number) => {
    const c = Math.min(max, Math.max(min, v))
    return limit ? Math.min(Math.max(c, limit[0]), limit[1]) : c
  }
  // Every rule a value passes, in order; clamped again last, so a step or a mark never leaves the limit.
  const land = (v: number) => clamp(applyRules(applyStep(clamp(v))))

  const applyStep = (v: number) => {
    if (!step || step <= 0) return v
    const snapped = Math.round((v - min) / step) * step + min
    const decimals = (step.toString().split(".")[1] || "").length
    return parseFloat(snapped.toFixed(Math.min(decimals, 6)))
  }

  const curve = { min, max, log, exponent, knee }
  const turned = !!(knee && knee > 0)
  const ratioFromValue = (v: number) => knobRatio(v, curve)
  const valueFromRatio = (r: number) => knobValue(r, curve)

  const applyRules = (v: number) => {
    const held = turned
      ? snapOnTurn(v, curve, { origin, originValue, detent, marks })
      : snapToMarks(snapToDetent(v, { min, max, origin, originValue, detent }), { min, max, marks, detent })
    return snap ? snap(held) : held
  }

  // A key or wheel step smaller than the detent, a mark's zone or the snap's spacing would land
  // back where it started, or behind it: from there it carries on until it reaches the next value
  // in the direction pressed.
  const nudge = (delta: number) => {
    let from = currentValue + delta
    const o = knobOrigin({ min, max, origin, originValue })
    if (delta !== 0 && (land(from) - currentValue) * Math.sign(delta) <= 0) {
      if (detent > 0 && currentValue === o) {
        const reach = delta > 0 ? max - o : o - min
        from = o + Math.sign(delta) * (detent * reach + Math.abs(delta))
      } else if (detent > 0 && marks?.includes(currentValue)) {
        from = currentValue + Math.sign(delta) * (markZone({ min, max, detent }) + Math.abs(delta))
      }
    }
    // Whatever still holds it (a snap's wider spacing) steps on, up to the end it accepts.
    const next = stepOn(currentValue, delta, land, acceptedSpan(min, max, limit), from)
    if (next !== null) setValue(next, true)
  }
  // The same along the turn, for a knee taper: `dr` is a fraction of the turn, so a key moves as far
  // near 0 as at the ends, and steps past the detent or a mark's zone measured the same way.
  const nudgeTurn = (dr: number) => {
    const r = ratioFromValue(currentValue)
    const landR = (x: number) => ratioFromValue(land(valueFromRatio(x)))
    let from = r + dr
    if (dr !== 0 && detent > 0 && (landR(from) - r) * Math.sign(dr) <= 0) {
      const o = knobOrigin({ min, max, origin, originValue })
      const ro = ratioFromValue(o)
      if (currentValue === o) from = ro + Math.sign(dr) * (detent * (dr > 0 ? 1 - ro : ro) + Math.abs(dr))
      else if (marks?.includes(currentValue)) from = r + Math.sign(dr) * (detent / 2 + Math.abs(dr))
    }
    const [lo, hi] = acceptedSpan(min, max, limit)
    const next = stepOn(r, dr, landR, [ratioFromValue(lo), ratioFromValue(hi)], from)
    if (next !== null) setValue(valueFromRatio(next), true)
  }

  const fire = (v: number) => {
    onValueChange?.(v)
    onChange?.(v)
  }

  const setValue = React.useCallback(
    (v: number, shouldFire = true) => {
      const clamped = land(v)
      // Keep latestValueRef current synchronously so commit() fired right after
      // setValue (wheel / keys) reports the new value, not the pre-change one.
      latestValueRef.current = clamped
      if (!isControlled) {
        setInternalValue(clamped)
      }
      if (shouldFire) fire(clamped)
    },
    [isControlled, fire]
  )

  // Fire onValueCommit at the end of an interaction. Skips a redundant commit
  // when the value is unchanged unless commitIfUnchanged is set.
  const commit = React.useCallback(() => {
    if (!onValueCommit) return
    const v = latestValueRef.current
    if (!commitIfUnchanged && lastCommittedRef.current === v) return
    lastCommittedRef.current = v
    onValueCommit(v)
  }, [onValueCommit, commitIfUnchanged])

  const defReset = React.useCallback(() => {
    const def = typeof defaultValue === "number" ? defaultValue : min
    setValue(def, true)
    commit()
  }, [defaultValue, min, setValue, commit])

  // Setup canvas 2D context
  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctxRef.current = ctx
  }, [])

  // Compute and set canvas size on container resize
  const setupMetrics = React.useCallback(() => {
    const el = containerRef.current
    const canvas = canvasRef.current
    const ctx = ctxRef.current
    if (!el || !canvas || !ctx) return

    const rect = localBox(el)
    const width = Math.max(1, rect.width)
    const height = Math.max(1, rect.height)
    const dpr = window.devicePixelRatio || 1

    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`

    // Reset transform each time to avoid accumulating scale
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    // Room outside the dial for the track ring, its rim ticks (to r + 5.5) and the mapped arc.
    const pad = 6
    const radius = Math.max(1, Math.min(width, height) / 2 - pad)
    layoutRef.current = {
      width,
      height,
      cx: width / 2,
      cy: height / 2,
      radius,
    }
  }, [])

  // Draw compass-rose outline
  const drawCompassRose = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    outerRadius: number,
    color: string
  ) => {
    ctx.save()
    ctx.translate(cx, cy)
    const points = 16
    const innerRadius = outerRadius * 0.5

    ctx.beginPath()
    for (let i = 0; i < points; i++) {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / points
      const r = i % 2 === 0 ? outerRadius : innerRadius
      const x = r * Math.cos(angle)
      const y = r * Math.sin(angle)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.strokeStyle = color
    ctx.lineWidth = 1
    ctx.stroke()

    // Radial spokes to main tips
    for (let i = 0; i < points; i += 2) {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / points
      const x = outerRadius * Math.cos(angle)
      const y = outerRadius * Math.sin(angle)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(x, y)
      ctx.stroke()
    }

    ctx.restore()
  }

  // Draw the knob
  const draw = React.useCallback(() => {
    const canvas = canvasRef.current
    const ctx = ctxRef.current
    if (!canvas || !ctx) return

    const { width, height, cx, cy, radius } = layoutRef.current
    ctx.clearRect(0, 0, width, height)

    const transparent = (c: string | undefined) => !c || c === "transparent" || c === "rgba(0, 0, 0, 0)"
    const sw = normSweep(sweep)

    // Background circle: the colour in slot 2, or a soft disc on a module knob.
    if (!transparent(coltab[2]) || !rose) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      if (transparent(coltab[2])) {
        ctx.globalAlpha = 0.08
        ctx.fillStyle = coltab[0]
      } else {
        ctx.fillStyle = coltab[2]
      }
      ctx.fill()
      ctx.restore()
    }

    // Thin track over the usable arc when the sweep leaves a gap; with a limit, only over the part it
    // accepts, so the refused parts read dashed (drawn below).
    if (sw < 360) {
      const s0 = sweepStart(sw)
      const from = limit && limit[0] > min ? knobArc(Math.max(0, Math.min(1, ratioFromValue(limit[0]))), sw).needle : s0
      const to = limit && limit[1] < max ? knobArc(Math.max(0, Math.min(1, ratioFromValue(limit[1]))), sw).needle : s0 + sw
      ctx.beginPath()
      if (to > from) ctx.arc(cx, cy, radius + 3.5, clockToCanvas(from), clockToCanvas(to), false)
      ctx.strokeStyle = coltab[1] || "#333"
      ctx.lineWidth = 1
      ctx.stroke()
    }

    const angleOf = (v: number) => knobArc(Math.max(0, Math.min(1, ratioFromValue(v))), sw).needle
    const tick = (v: number, r0: number, r1: number) => {
      const a = clockToCanvas(angleOf(v))
      ctx.moveTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a))
      ctx.lineTo(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a))
    }

    // Limit: the refused parts of the track, dashed.
    if (limit) {
      const s0 = sweepStart(sw)
      const parts: [number, number][] = []
      if (limit[0] > min) parts.push([s0, angleOf(limit[0])])
      if (limit[1] < max) parts.push([angleOf(limit[1]), s0 + sw])
      ctx.save()
      ctx.setLineDash([1.5, 2])
      ctx.strokeStyle = coltab[5]
      ctx.lineWidth = 1.5
      for (const [a, b] of parts) {
        if (b - a < 0.01) continue
        ctx.beginPath()
        ctx.arc(cx, cy, radius + 3.5, clockToCanvas(a), clockToCanvas(b), false)
        ctx.stroke()
      }
      ctx.restore()
    }

    // Marks: ticks across the rim.
    const shownMarks = (marks ?? []).filter(m => m >= min && m <= max)
    if (shownMarks.length) {
      ctx.beginPath()
      for (const m of shownMarks) tick(m, radius + 2, radius + 5.5)
      ctx.strokeStyle = coltab[5]
      ctx.lineWidth = 1
      ctx.stroke()
    }

    // Mapped range: a slightly heavier arc on the track ring; three values get end ticks.
    if (mappedRange) {
      const a = angleOf(Math.min(...mappedRange))
      const b = angleOf(Math.max(...mappedRange))
      ctx.strokeStyle = coltab[0] || "#fff"
      ctx.lineWidth = 1.5
      if (b - a > 0.01) {
        ctx.beginPath()
        ctx.arc(cx, cy, radius + 4.5, clockToCanvas(a), clockToCanvas(b), false)
        ctx.stroke()
      }
      if (mappedRange.length === 3) {
        ctx.beginPath()
        tick(mappedRange[0], radius + 2, radius + 5.5)
        tick(mappedRange[2], radius + 2, radius + 5.5)
        ctx.stroke()
      }
    }

    const ratio = Math.max(0, Math.min(1, ratioFromValue(currentValue)))
    const arc = knobArc(ratio, sw, origin, ratioFromValue(knobOrigin({ min, max, origin, originValue })))
    const drawAngle = clockToCanvas(arc.needle)

    // Fill wedge — from the zero end, or from 12 o'clock for a centre origin.
    if (arc.fillTo - arc.fillFrom > 0.01) {
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      if (arc.fillTo - arc.fillFrom >= 359.9) ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      else ctx.arc(cx, cy, radius, clockToCanvas(arc.fillFrom), clockToCanvas(arc.fillTo), false)
      ctx.closePath()
      ctx.save()
      ctx.globalAlpha = 0.5
      ctx.fillStyle = coltab[0] // fill uses same color as needle
      ctx.fill()
      ctx.restore()
    }

    // Compass-rose outline (navigation knob)
    if (rose) drawCompassRose(ctx, cx, cy, radius * 0.9, coltab[1] || "#333")

    // Needle
    const nx = cx + radius * 0.9 * Math.cos(drawAngle)
    const ny = cy + radius * 0.9 * Math.sin(drawAngle)
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(nx, ny)
    ctx.strokeStyle = coltab[0] || "#e00"
    ctx.lineWidth = 1
    ctx.stroke()

    // Step dots, 4px outside the dial.
    if (steps) {
      const dots = knobStepDots(currentValue, { min, max, step, sweep: sw, origin, originValue, maxDots: stepsMax })
      for (const d of dots) {
        const a = clockToCanvas(d.angle)
        ctx.beginPath()
        ctx.arc(cx + (radius + 4) * Math.cos(a), cy + (radius + 4) * Math.sin(a), 1, 0, Math.PI * 2)
        ctx.fillStyle = d.lit ? coltab[3] : coltab[4]
        ctx.fill()
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentValue, coltab, rose, sweep, origin, originValue, steps, stepsMax, step, min, max, log, exponent, knee, mappedRange?.[0], mappedRange?.[1], mappedRange?.[2], marks?.join(), limit?.[0], limit?.[1]])

  // Size on mount/resize, repaint when what's drawn changes
  useCanvasPaint(containerRef, setupMetrics, draw)

  // Pointer utils
  const updateFromPointerAbs = (clientX: number, clientY: number) => {
    const rect = localBox(canvasRef.current!)
    const { cx, cy } = layoutRef.current
    const x = (clientX - rect.left) / rect.scaleX - cx
    const y = (clientY - rect.top) / rect.scaleY - cy
    // Canvas angle → clock degrees (0 = 12 o'clock, clockwise)
    const clock = (Math.atan2(y, x) * 180) / Math.PI + 90
    setValue(valueFromRatio(ratioFromClockAngle(clock, sweep)), true)
  }

  const updateFromPointerRel = (clientX: number, clientY: number, shiftKey?: boolean, altOrMeta?: boolean) => {
    // Delta since the LAST move (not the drag start), accumulated into the drag
    // ratio — so a mid-drag modifier change only rescales subsequent motion.
    const dx = clientX - lastPosRef.current.x
    const dy = lastPosRef.current.y - clientY
    // Up/right increases, down/left decreases
    const deltaPx = dx + dy
    let gain = sensitivity
    if (shiftKey) gain *= 0.25
    if (altOrMeta) gain *= 0.1
    dragRatioRef.current = Math.max(0, Math.min(1, dragRatioRef.current + (deltaPx / 128) * gain))
    // value = valueFromRatio(ratio): constant feel, correct log mapping
    setValue(valueFromRatio(dragRatioRef.current), true)
    lastPosRef.current = { x: clientX, y: clientY }
  }

  // Events
  const onPointerDown = (e: React.PointerEvent) => {
    if (!interactive) return
    if (e.button !== 0) return
    const el = containerRef.current
    if (!el) return
    el.focus()
    // Manual double-click → reset to nominal (defaultValue). pointerdown's
    // preventDefault below would otherwise suppress the native dblclick.
    const now = Date.now()
    if (now - lastDownAtRef.current < 300) {
      lastDownAtRef.current = 0
      e.preventDefault()
      e.stopPropagation()
      defReset()
      return
    }
    lastDownAtRef.current = now
    setDragging(true)
    lastPosRef.current = { x: e.clientX, y: e.clientY }
    dragRatioRef.current = ratioFromValue(currentValue)
    // Seed the commit baseline so a press that doesn't move the value (a plain
    // click) doesn't emit a redundant onValueCommit on release.
    lastCommittedRef.current = currentValue
    e.preventDefault()
    e.stopPropagation()
    if (tracking === "abs") updateFromPointerAbs(e.clientX, e.clientY)
  }

  // While dragging, track the pointer on `window` (not pointer capture) so the
  // drag follows the cursor anywhere and ALWAYS ends on release — even when the
  // button is let go outside the knob. (Pointer capture could silently drop the
  // up and leave the knob stuck in a pressed/dragging state.)
  // The listeners bind once per drag, so they reach this render's handlers through a ref: a new
  // onChange, limit or range given mid-drag applies to the next move instead of the one the drag
  // started with.
  const dragRef = React.useRef({ updateFromPointerAbs, updateFromPointerRel, commit })
  dragRef.current = { updateFromPointerAbs, updateFromPointerRel, commit }
  React.useEffect(() => {
    if (!dragging) return
    const onMove = (e: PointerEvent) => {
      e.preventDefault()
      if (tracking === "abs") dragRef.current.updateFromPointerAbs(e.clientX, e.clientY)
      else dragRef.current.updateFromPointerRel(e.clientX, e.clientY, e.shiftKey, e.altKey || e.metaKey)
    }
    const onUp = () => {
      setDragging(false)
      dragRef.current.commit()
    }
    window.addEventListener("pointermove", onMove, { passive: false })
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
    window.addEventListener("blur", onUp)
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
      window.removeEventListener("blur", onUp)
    }
    // refs hold all mutable drag state; re-subscribe only when a drag starts/ends
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging, tracking])

  useWheelHandler(containerRef, (e) => {
    if (!interactive) return
    e.preventDefault()
    const dir = e.deltaY < 0 ? 1 : -1
    if (turned) nudgeTurn(dir / 100)
    else nudge(dir * (step || (max - min) / 100))
    commit()
  })

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!interactive) return
    let handled = true
    let inc = turned ? 1 / 100 : step || (max - min) / 100
    if (e.shiftKey) inc *= 0.25
    if (e.altKey || e.metaKey) inc *= 0.1
    const move = turned ? nudgeTurn : nudge
    switch (e.key) {
      case "ArrowUp":
      case "ArrowRight":
        move(inc)
        break
      case "ArrowDown":
      case "ArrowLeft":
        move(-inc)
        break
      case "Home":
        setValue(min, true)
        break
      case "End":
        setValue(max, true)
        break
      default:
        handled = false
    }
    if (handled) {
      e.preventDefault()
      e.stopPropagation()
      commit()
    }
  }

  // Hover/tooltip
  const showTip = tooltip && (hover || dragging)
  const formatted = React.useMemo(() => {
    if (format) return format(currentValue)
    if (stepLabels?.length && step > 0) {
      const label = stepLabels[Math.round((currentValue - min) / step)]
      if (label !== undefined) return label
    }
    if (log && currentValue <= min) return "-∞"
    return Number.isFinite(currentValue) ? currentValue.toFixed(precision) : String(currentValue)
  }, [currentValue, format, log, min, precision, stepLabels, step])

  return (
    <div
      data-slot="knob"
      ref={setContainer}
      tabIndex={interactive ? 0 : -1}
      role="slider"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Number.isFinite(currentValue) ? currentValue : undefined}
      aria-valuetext={stepLabels?.length || format ? formatted : undefined}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-readonly={readOnly || undefined}
      aria-disabled={disabled || locked || undefined}
      data-locked={locked || undefined}
      data-readonly={readOnly || undefined}
      className={cn(
        "relative inline-flex aspect-square w-24 items-center justify-center select-none touch-none outline-none",
        gateClasses({ readOnly, disabled, locked }),
        className
      )}
      style={{ cursor: interactive ? "pointer" : undefined }}
      {...rest}
      onPointerDown={composeHandlers(onPointerDownProp, onPointerDown)}
      onKeyDown={composeHandlers(onKeyDownProp, onKeyDown)}
      onMouseEnter={chainHandlers(onMouseEnterProp, () => setHover(true))}
      onMouseLeave={chainHandlers(onMouseLeaveProp, () => setHover(false))}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <LockOverlay locked={locked} disabled={disabled} />
      {showTip && (
        <div className="pointer-events-none absolute -top-6 left-1/2 z-10 -translate-x-1/2 rounded border border-black/40 bg-black px-2 py-0.5 text-xs text-white shadow">
          {formatted}
        </div>
      )}
      {showLabel && (
        <div className="pointer-events-none absolute left-1/2 top-full -translate-x-1/2 pt-1 text-xs text-white">
          {formatted}
        </div>
      )}
    </div>
  )
}