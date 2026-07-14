"use client"

import * as React from "react"
import { cn } from "../utils"
import { type ArrowGateProps, type ArrowValueCallbacks, isInteractive } from "./types"
import { LockOverlay, gateClasses } from "./arrow-overlay"

type Direction = "horz" | "vert"
type Tracking = "rel" | "abs"

function useThemeVersion(): number {
  const [themeVersion, setThemeVersion] = React.useState(0)
  React.useEffect(() => {
    if (typeof window === "undefined") return
    const el = document.documentElement
    const mo = new MutationObserver(muts => {
      for (const m of muts) {
        if (m.type === "attributes" && m.attributeName === "class") {
          setThemeVersion(v => v + 1)
          break
        }
      }
    })
    mo.observe(el, { attributes: true, attributeFilter: ["class"] })
    const mql = window.matchMedia?.("(prefers-color-scheme: dark)")
    const onMql = () => setThemeVersion(v => v + 1)
    mql?.addEventListener?.("change", onMql)
    return () => { mo.disconnect(); mql?.removeEventListener?.("change", onMql) }
  }, [])
  return themeVersion
}

function useResolvedColors(colors: string, themeVersion: number, scopeEl: HTMLElement | null): string[] {
  return React.useMemo(() => {
    const parts = colors.split(";").map(s => s.trim())
    while (parts.length < 5) parts.push("#000")
    if (typeof window === "undefined") return parts
    // Resolve `var(--…)` / relative colors against the widget's OWN DOM scope, not `document.body`.
    // A widget mounted inside a themed portal (e.g. a per-voice theme container) must read that
    // scope's tokens, not whatever theme lives on the host page. Falls back to body before mount /
    // when no scope is available; for literal (hex) colors the anchor makes no difference.
    const anchor = scopeEl ?? document.body
    const resolveColor = (c: string) => {
      const tmp = document.createElement("span")
      tmp.style.color = c
      anchor.appendChild(tmp)
      const out = getComputedStyle(tmp).color || c
      tmp.remove()
      return out
    }
    return parts.map(resolveColor)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors, themeVersion, scopeEl])
}

type SliderProps = {
  className?: string
  value?: number
  defaultValue?: number
  min?: number
  max?: number
  step?: number
  direction?: Direction
  log?: boolean
  /**
   * Semicolon-separated colors for the slider visuals. Accepts any CSS color,
   * including theme tokens via `var(--token)` (resolved live, re-resolves on
   * theme change). Index mapping (five positions):
   * 0: filled track (progress) color
   * 1: base track (unfilled) color
   * 2: knob fill color
   * 3: knob border (stroke) color
   * 4: reserved (unused)
   * Defaults to theme tokens: filled/knob = --primary, base track = --input.
   */
  colors?: string
  /** Degradé fill: the filled track is drawn as a gradient from the base color
   *  (dim, at the low end) to the filled color (bright, at the high end), so more
   *  value reads as more colour. Off by default. */
  gradient?: boolean
  sensitivity?: number // rel tracking sensitivity multiplier
  pointerSize?: number // 0..1 proportion of shorter dimension (default 0.2)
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

export function Slider({
  className,
  value,
  defaultValue,
  min = 0,
  max = 100,
  step = 1,
  direction = "horz",
  log = false,
  colors = "var(--primary);var(--input);var(--primary);var(--primary);var(--input)",
  gradient = false,
  sensitivity = 0.5,
  pointerSize = 0.2,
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
  ...rest
}: SliderProps) {
  const interactive = isInteractive({ readOnly, disabled, locked })
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  // Track the mounted wrapper so colours resolve against the widget's OWN theme scope (see
  // useResolvedColors) — a callback ref bumps state on mount so the resolve re-runs once it's in the DOM.
  const [scopeEl, setScopeEl] = React.useState<HTMLElement | null>(null)
  const setContainer = React.useCallback((el: HTMLDivElement | null) => {
    containerRef.current = el
    setScopeEl(el)
  }, [])
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const ctxRef = React.useRef<CanvasRenderingContext2D | null>(null)

  const themeVersion = useThemeVersion()

  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = React.useState<number>(() => {
    if (isControlled) return value as number
    if (typeof defaultValue === "number") return defaultValue
    return min
  })

  const currentValue = isControlled ? (value as number) : internalValue
  // Latest stepped value, kept in sync by setValue, so end-of-interaction handlers can fire
  // onValueCommit with the final value without waiting for a state flush.
  const latestValueRef = React.useRef(currentValue)
  latestValueRef.current = currentValue
  // Last value handed to onValueCommit, so an interaction that ends without moving the value
  // (e.g. keys/wheel held at min/max) doesn't fire a redundant commit.
  const lastCommittedRef = React.useRef<number | undefined>(undefined)

  const isHorizontal = direction === "horz"
  const [dragging, setDragging] = React.useState(false)
  const [hover, setHover] = React.useState(false)
  // Last pointer position (re-anchored each move) + the live un-stepped drag
  // ratio. Accumulating in ratio space keeps sensitivity constant for linear
  // AND log scales, and incremental delta lets a fine-adjust modifier toggle
  // mid-drag without jumping the value.
  const startPosRef = React.useRef({ x: 0, y: 0 })
  const dragRatioRef = React.useRef(0)
  // Previous pointer-down timestamp, for manual double-click detection
  // (pointerdown preventDefault suppresses the native dblclick).
  const lastDownAtRef = React.useRef(0)
  const metricsRef = React.useRef({
    width: 0,
    height: 0,
    trackX: 0,
    trackY: 0,
    trackLength: 1,
    trackThickness: 1,
    knobSide: 10,
  })
  const resizeObserverRef = React.useRef<ResizeObserver | null>(null)

  const coltab = useResolvedColors(colors, themeVersion, scopeEl)

  const clamp = (v: number) => Math.min(max, Math.max(min, v))

  const applyStep = (v: number) => {
    if (!step || step <= 0) return v
    const snapped = Math.round((v - min) / step) * step + min
    // avoid FP noise
    const decimals = (step.toString().split(".")[1] || "").length
    return parseFloat(snapped.toFixed(Math.min(decimals, 6)))
  }

  const ratioFromValue = (v: number) => {
    if (log) {
      const lo = Math.max(min, Number.EPSILON)
      const hi = Math.max(max, lo + Number.EPSILON)
      const vv = Math.max(v, lo)
      return Math.log(vv / lo) / Math.log(hi / lo)
    }
    return (v - min) / (max - min)
  }

  const valueFromRatio = (r: number) => {
    const rr = Math.max(0, Math.min(1, r))
    if (log) {
      const lo = Math.max(min, Number.EPSILON)
      const hi = Math.max(max, lo + Number.EPSILON)
      return lo * Math.pow(hi / lo, rr)
    }
    return rr * (max - min) + min
  }

  const fire = (v: number) => {
    onValueChange?.(v)
    onChange?.(v)
  }

  const setValue = React.useCallback(
    (v: number, shouldFire = true) => {
      const clamped = applyStep(clamp(v))
      latestValueRef.current = clamped
      if (!isControlled) {
        setInternalValue(clamped)
      }
      if (shouldFire) fire(clamped)
    },
    [isControlled, fire]
  )

  const defReset = React.useCallback(() => {
    const def = typeof defaultValue === "number" ? defaultValue : min
    setValue(def, true)
  }, [defaultValue, min, setValue])

  // Fire onValueCommit at the end of an interaction. Skips a redundant commit
  // when the value is unchanged unless commitIfUnchanged is set (WAC
  // notifyIfUnchanged parity).
  const commit = () => {
    if (!onValueCommit) return
    const v = latestValueRef.current
    if (!commitIfUnchanged && lastCommittedRef.current === v) return
    lastCommittedRef.current = v
    onValueCommit(v)
  }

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

    const rect = el.getBoundingClientRect()
    const width = Math.max(1, rect.width)
    const height = Math.max(1, rect.height)
    const dpr = window.devicePixelRatio || 1

    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`

    // Reset transform each time to avoid accumulating scale
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    // Geometry like the original slider
    // pointerSize <= 1 => proportion of the short dimension
    // pointerSize >= 2 => absolute pixel size
    const shortDim = isHorizontal ? height : width
    const side = pointerSize && pointerSize >= 2 ? pointerSize : (shortDim * (pointerSize ?? 0.2))
    const padding = side
    // Keep a thin visible track regardless of container height
    const trackThickness = Math.max(2, Math.min(2, shortDim * 0.2))
    const trackLength = isHorizontal ? Math.max(1, width - 2 * padding) : Math.max(1, height - 2 * padding)
    const trackX = isHorizontal ? padding : (width - trackThickness) / 2
    const trackY = isHorizontal ? (height - trackThickness) / 2 : padding

    metricsRef.current = {
      width,
      height,
      trackX,
      trackY,
      trackLength,
      trackThickness,
      knobSide: side,
    }
  }, [isHorizontal, pointerSize])

  // Draw the slider
  const draw = React.useCallback(() => {
    const canvas = canvasRef.current
    const ctx = ctxRef.current
    if (!canvas || !ctx) return

    const {
      width, height,
      trackX, trackY,
      trackLength, trackThickness,
      knobSide
    } = metricsRef.current

    ctx.clearRect(0, 0, width, height)

    // Track (center line) - base
    ctx.strokeStyle = coltab[1] || "#ffffff"
    ctx.lineWidth = trackThickness
    ctx.lineCap = 'round'
    ctx.beginPath()
    if (isHorizontal) {
      const centerY = trackY + trackThickness / 2
      ctx.moveTo(trackX, centerY)
      ctx.lineTo(trackX + trackLength, centerY)
    } else {
      const centerX = trackX + trackThickness / 2
      ctx.moveTo(centerX, trackY)
      ctx.lineTo(centerX, trackY + trackLength)
    }
    ctx.stroke()

    // Ratio and filled portion
    const ratio = Math.max(0, Math.min(1, ratioFromValue(currentValue)))
    if (gradient) {
      // Degradé along the whole track: dim (base) at the low end → bright (fill)
      // at the high end. Horizontal runs left→right, vertical runs bottom→top.
      const g = isHorizontal
        ? ctx.createLinearGradient(trackX, 0, trackX + trackLength, 0)
        : ctx.createLinearGradient(0, trackY + trackLength, 0, trackY)
      g.addColorStop(0, coltab[1] || "#555")
      g.addColorStop(1, coltab[0] || "#e00")
      ctx.strokeStyle = g
    } else {
      ctx.strokeStyle = coltab[0] || "#e00"
    }
    ctx.lineWidth = trackThickness
    ctx.lineCap = 'round'
    ctx.beginPath()
    if (isHorizontal) {
      const centerY = trackY + trackThickness / 2
      ctx.moveTo(trackX, centerY)
      ctx.lineTo(trackX + trackLength * ratio, centerY)
    } else {
      const centerX = trackX + trackThickness / 2
      ctx.moveTo(centerX, trackY + trackLength * (1 - ratio))
      ctx.lineTo(centerX, trackY + trackLength)
    }
    ctx.stroke()

    // Triangle knob (equilateral)
    const side = knobSide
    const h = (Math.sqrt(3) / 2) * side
    ctx.fillStyle = coltab[2] || "#fff"
    ctx.strokeStyle = coltab[3] || "#777"
    ctx.lineWidth = 1
    ctx.beginPath()

    if (isHorizontal) {
      const knobX = trackX + trackLength * ratio
      const knobY = trackY + trackThickness / 2
      // Tip at knobX,knobY; base left by h
      const tipX = knobX
      const tipY = knobY
      const baseLeftX = knobX - h
      const baseTopY = knobY - side / 2
      const baseBottomY = knobY + side / 2
      ctx.moveTo(tipX, tipY)
      ctx.lineTo(baseLeftX, baseTopY)
      ctx.lineTo(baseLeftX, baseBottomY)
      ctx.closePath()
    } else {
      const knobX = trackX + trackThickness / 2
      const knobY = trackY + trackLength * (1 - ratio)
      // Tip at knobX,knobY; base down by h
      const tipX = knobX
      const tipY = knobY
      const baseLeftX = knobX - side / 2
      const baseRightX = knobX + side / 2
      const baseBottomY = knobY + h
      ctx.moveTo(tipX, tipY)
      ctx.lineTo(baseLeftX, baseBottomY)
      ctx.lineTo(baseRightX, baseBottomY)
      ctx.closePath()
    }
    ctx.fill()
    ctx.stroke()
  }, [isHorizontal, currentValue, coltab, gradient])

  // Resize observer
  React.useEffect(() => {
    setupMetrics()
    draw()
    if (!containerRef.current) return
    const ro = new ResizeObserver(() => {
      setupMetrics()
      draw()
    })
    ro.observe(containerRef.current)
    resizeObserverRef.current = ro
    return () => {
      ro.disconnect()
      resizeObserverRef.current = null
    }
  }, [setupMetrics, draw])

  // Redraw when value/props change
  React.useEffect(() => {
    setupMetrics()
    draw()
  }, [currentValue, colors, isHorizontal, pointerSize, setupMetrics, draw])

  // Pointer utils
  const getRatioFromPointerAbs = (clientX: number, clientY: number) => {
    const { left, top } = canvasRef.current!.getBoundingClientRect()
    const { trackX, trackY, trackLength, trackThickness: _trackThickness } = metricsRef.current
    if (isHorizontal) {
      let x = clientX - left
      x = Math.max(trackX, Math.min(trackX + trackLength, x))
      return (x - trackX) / trackLength
    } else {
      let y = clientY - top
      y = Math.max(trackY, Math.min(trackY + trackLength, y))
      return 1 - (y - trackY) / trackLength
    }
  }

  const updateFromPointerAbs = (ev: PointerEvent | MouseEvent | Touch) => {
    const r = getRatioFromPointerAbs(ev.clientX, ev.clientY)
    const snapThreshold = 0.01
    const rr = r <= snapThreshold ? 0 : r >= 1 - snapThreshold ? 1 : r
    setValue(valueFromRatio(rr), true)
  }

  const updateFromPointerRel = (ev: PointerEvent | MouseEvent | Touch) => {
    const { trackLength } = metricsRef.current
    // Delta since the LAST move, accumulated into the drag ratio (constant feel,
    // correct log mapping, no jump when a modifier is toggled mid-drag).
    const dx = ev.clientX - startPosRef.current.x
    const dy = ev.clientY - startPosRef.current.y
    const deltaPixels = isHorizontal ? dx : -dy
    let gain = sensitivity
    if ("shiftKey" in ev && ev.shiftKey) gain *= 0.25
    if ("altKey" in ev && (ev.altKey || ev.metaKey)) gain *= 0.1
    dragRatioRef.current = Math.max(
      0,
      Math.min(1, dragRatioRef.current + (deltaPixels / Math.max(1, trackLength)) * gain)
    )
    setValue(valueFromRatio(dragRatioRef.current), true)
    startPosRef.current = { x: ev.clientX, y: ev.clientY }
  }

  // Events
  const onPointerDown = (e: React.PointerEvent) => {
    if (!interactive) return
    if (e.button !== 0) return
    const el = containerRef.current
    if (!el) return
    el.focus()
    // Manual double-click → reset to nominal (defaultValue); pointerdown's
    // preventDefault below would otherwise suppress the native dblclick.
    const now = Date.now()
    if (now - lastDownAtRef.current < 300) {
      lastDownAtRef.current = 0
      e.preventDefault()
      e.stopPropagation()
      defReset()
      commit()
      return
    }
    lastDownAtRef.current = now
    setDragging(true)
    startPosRef.current = { x: e.clientX, y: e.clientY }
    dragRatioRef.current = ratioFromValue(currentValue)
    // Seed the commit baseline so a press that doesn't move the value (a plain
    // click) doesn't emit a redundant onValueCommit on release.
    lastCommittedRef.current = currentValue
    e.preventDefault()
    e.stopPropagation()
    if (tracking === "abs") updateFromPointerAbs(e.nativeEvent)
  }

  // While dragging, track the pointer on `window` (not pointer capture) so the
  // drag follows the cursor anywhere and ALWAYS ends on release — even when the
  // button is let go outside the control. (Pointer capture could silently drop
  // the up and leave the slider stuck in a pressed/dragging state.)
  React.useEffect(() => {
    if (!dragging) return
    const onMove = (e: PointerEvent) => {
      e.preventDefault()
      if (tracking === "abs") updateFromPointerAbs(e)
      else updateFromPointerRel(e)
    }
    const onUp = () => {
      commit()
      setDragging(false)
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

  const onWheel = (e: React.WheelEvent) => {
    if (!interactive) return
    e.preventDefault()
    const dir = e.deltaY < 0 ? 1 : -1
    const inc = step || (max - min) / 100
    setValue(currentValue + dir * inc, true)
    commit()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!interactive) return
    let handled = true
    const inc = step || (max - min) / 100
    switch (e.key) {
      case "ArrowUp":
      case "ArrowRight":
        setValue(currentValue + inc, true)
        break
      case "ArrowDown":
      case "ArrowLeft":
        setValue(currentValue - inc, true)
        break
      case "Home":
        setValue(min, true)
        break
      case "End":
        setValue(max, true)
        break
      case "Enter":
      case " ":
        // no-op toggle behavior; keep consistent with sliders
        handled = false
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
    // For log sliders, show -∞ at the minimum
    if (log && currentValue <= min) return "-∞"
    return Number.isFinite(currentValue) ? currentValue.toFixed(precision) : String(currentValue)
  }, [currentValue, format, log, min, precision])

  // ARIA
  const ariaOrientation = isHorizontal ? "horizontal" : "vertical"

  return (
    <div
      data-slot="slider"
      data-orientation={ariaOrientation}
      ref={setContainer}
      tabIndex={interactive ? 0 : -1}
      role="slider"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Number.isFinite(currentValue) ? currentValue : undefined}
      aria-orientation={ariaOrientation}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-readonly={readOnly || undefined}
      aria-disabled={disabled || locked || undefined}
      data-locked={locked || undefined}
      data-readonly={readOnly || undefined}
      className={cn(
        "relative flex w-full select-none items-center touch-none outline-none h-6 data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-44 data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col",
        gateClasses({ readOnly, disabled, locked }),
        className
      )}
      style={{
        cursor: interactive ? "pointer" : undefined,
      }}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onWheel={onWheel}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      {...rest}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <LockOverlay locked={locked} disabled={disabled} />
      {showTip && (
        <div
          className={cn(
            "pointer-events-none absolute z-10 rounded border border-black/40 bg-black px-2 py-0.5 text-xs text-white shadow",
            isHorizontal ? "-top-6 left-1/2 -translate-x-1/2" : "top-1/2 left-full -translate-y-1/2 ml-2"
          )}
        >
          {formatted}
        </div>
      )}
      {showLabel && (
        <div
          className={cn(
            "pointer-events-none absolute text-xs text-white",
            isHorizontal ? "top-full mt-1 left-1/2 -translate-x-1/2" : "left-full ml-2 top-1/2 -translate-y-1/2"
          )}
        >
          {formatted}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// SegmentSlider
// A fully-controlled, canvas-drawn slider with three locked thumbs:
//   start  — right-pointing triangle (▶), marks segment in-point
//   end    — left-pointing triangle  (◀), marks segment out-point
//   playhead — vertical caret, marks current playback position
//
// Interaction model:
//   - Clicking near a thumb handle picks that thumb
//   - Clicking inside the segment body (not near a handle) drags the full segment
//   - Clicking outside the segment moves the playhead
//   - Dragging end past start+minSegmentWidth pushes the entire segment left
// ---------------------------------------------------------------------------

type ActiveThumb = "start" | "end" | "playhead" | "segment" | null

export type SegmentSliderProps = {
  className?: string
  min?: number
  max?: number
  step?: number
  /** Segment in-point value */
  start: number
  /** Segment out-point value */
  end: number
  /** Playhead / current-position value */
  playhead?: number
  /** Minimum distance enforced between start and end (same units as min/max) */
  minSegmentWidth?: number
  /**
   * Semicolon-separated colors (5 slots):
   * 0: segment fill   1: base track
   * 2: start thumb    3: end thumb    4: playhead
   * Example: "#e00;#333;#e66;#a00;#fff"
   */
  colors?: string
  pointerSize?: number
  onStartChange?: (value: number) => void
  onEndChange?: (value: number) => void
  onPlayheadChange?: (value: number) => void
  showPlayhead?: boolean
  "aria-label"?: string
} & Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">

export function SegmentSlider({
  className,
  min = 0,
  max = 100,
  step = 0,
  start,
  end,
  playhead = start,
  minSegmentWidth = 1,
  colors = "#e00;#333;#e66;#a00;#fff",
  pointerSize = 0.45,
  onStartChange,
  onEndChange,
  onPlayheadChange,
  showPlayhead = true,
  "aria-label": ariaLabel,
  ...rest
}: SegmentSliderProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  // Track the mounted wrapper so colours resolve against the widget's OWN theme scope (see
  // useResolvedColors) — a callback ref bumps state on mount so the resolve re-runs once it's in the DOM.
  const [scopeEl, setScopeEl] = React.useState<HTMLElement | null>(null)
  const setContainer = React.useCallback((el: HTMLDivElement | null) => {
    containerRef.current = el
    setScopeEl(el)
  }, [])
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const ctxRef = React.useRef<CanvasRenderingContext2D | null>(null)
  const themeVersion = useThemeVersion()
  const coltab = useResolvedColors(colors, themeVersion, scopeEl)
  const activeThumbRef = React.useRef<ActiveThumb>(null)
  const [dragging, setDragging] = React.useState(false)
  const segDragRef = React.useRef<{ startValue: number; endValue: number; downX: number; hasDragged: boolean } | null>(null)
  const metricsRef = React.useRef({
    width: 0, height: 0,
    trackX: 0, trackY: 0,
    trackLength: 1, trackThickness: 1,
    knobSide: 10,
  })

  const clampV = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

  const applyStep = (v: number) => {
    if (!step || step <= 0) return v
    const snapped = Math.round((v - min) / step) * step + min
    const decimals = (step.toString().split(".")[1] || "").length
    return parseFloat(snapped.toFixed(Math.min(decimals, 6)))
  }

  const ratioFromValue = (v: number) => (clampV(v, min, max) - min) / Math.max(Number.EPSILON, max - min)
  const valueFromRatio = (r: number) => clampV(r, 0, 1) * (max - min) + min

  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctxRef.current = ctx
  }, [])

  const setupMetrics = React.useCallback(() => {
    const el = containerRef.current
    const canvas = canvasRef.current
    const ctx = ctxRef.current
    if (!el || !canvas || !ctx) return
    const rect = el.getBoundingClientRect()
    const width = Math.max(1, rect.width)
    const height = Math.max(1, rect.height)
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const side = pointerSize >= 2 ? pointerSize : height * (pointerSize ?? 0.2)
    const padding = side
    const trackThickness = Math.max(2, Math.min(3, height * 0.12))
    const trackLength = Math.max(1, width - 2 * padding)
    metricsRef.current = {
      width, height,
      trackX: padding,
      trackY: (height - trackThickness) / 2,
      trackLength, trackThickness,
      knobSide: side,
    }
  }, [pointerSize])

  const draw = React.useCallback(() => {
    const canvas = canvasRef.current
    const ctx = ctxRef.current
    if (!canvas || !ctx) return

    const { width, height, trackX, trackY, trackLength, trackThickness, knobSide } = metricsRef.current
    ctx.clearRect(0, 0, width, height)

    const startRatio = ratioFromValue(start)
    const endRatio = ratioFromValue(end)
    const playheadRatio = ratioFromValue(playhead)

    const startX = trackX + trackLength * startRatio
    const endX = trackX + trackLength * endRatio
    const playheadX = trackX + trackLength * playheadRatio
    const centerY = trackY + trackThickness / 2

    // Base track
    ctx.strokeStyle = coltab[1] || "#333"
    ctx.lineWidth = trackThickness
    ctx.lineCap = "round"
    ctx.beginPath()
    ctx.moveTo(trackX, centerY)
    ctx.lineTo(trackX + trackLength, centerY)
    ctx.stroke()

    // Segment fill
    ctx.strokeStyle = coltab[0] || "#e00"
    ctx.lineWidth = trackThickness
    ctx.lineCap = "butt"
    ctx.beginPath()
    ctx.moveTo(startX, centerY)
    ctx.lineTo(endX, centerY)
    ctx.stroke()

    const h = (Math.sqrt(3) / 2) * knobSide

    // Start thumb: right-pointing triangle ▶ (tip at startX, base extends left)
    ctx.fillStyle = coltab[2] || "#e66"
    ctx.strokeStyle = coltab[2] || "#e66"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(startX, centerY)
    ctx.lineTo(startX - h, centerY - knobSide / 2)
    ctx.lineTo(startX - h, centerY + knobSide / 2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // End thumb: left-pointing triangle ◀ (tip at endX, base extends right)
    ctx.fillStyle = coltab[3] || "#a00"
    ctx.strokeStyle = coltab[3] || "#a00"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(endX, centerY)
    ctx.lineTo(endX + h, centerY - knobSide / 2)
    ctx.lineTo(endX + h, centerY + knobSide / 2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Playhead: vertical caret (downward triangle above track + vertical line)
    if (showPlayhead) {
      const pH = knobSide * 1.2
      const pW = knobSide * 0.7
      ctx.strokeStyle = coltab[4] || "#fff"
      ctx.fillStyle = coltab[4] || "#fff"
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(playheadX, centerY - pH)
      ctx.lineTo(playheadX, centerY + pH)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(playheadX - pW / 2, centerY - pH)
      ctx.lineTo(playheadX + pW / 2, centerY - pH)
      ctx.lineTo(playheadX, centerY - pH + pW * 0.75)
      ctx.closePath()
      ctx.fill()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, end, playhead, showPlayhead, coltab, min, max])

  React.useEffect(() => {
    setupMetrics()
    draw()
    if (!containerRef.current) return
    const ro = new ResizeObserver(() => { setupMetrics(); draw() })
    ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [setupMetrics, draw])

  React.useEffect(() => {
    setupMetrics()
    draw()
  }, [start, end, playhead, showPlayhead, colors, min, max, setupMetrics, draw])

  // Pick which thumb a clientX lands on. Priority: thumbs within hitRadius > segment body > playhead
  const pickThumb = (clientX: number): Exclude<ActiveThumb, null> => {
    const canvas = canvasRef.current
    if (!canvas) return "playhead"
    const rect = canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const { trackX, trackLength, knobSide } = metricsRef.current
    const startX = trackX + trackLength * ratioFromValue(start)
    const endX = trackX + trackLength * ratioFromValue(end)
    const playheadX = trackX + trackLength * ratioFromValue(playhead)
    const hitR = Math.max(knobSide * 1.5, 14)

    const dStart = Math.abs(x - startX)
    const dEnd = Math.abs(x - endX)
    const dPlay = Math.abs(x - playheadX)
    const inStart = dStart <= hitR
    const inEnd = dEnd <= hitR
    const inPlay = dPlay <= hitR

    if (inStart || inEnd || inPlay) {
      const minD = Math.min(
        inStart ? dStart : Infinity,
        inEnd ? dEnd : Infinity,
        inPlay ? dPlay : Infinity,
      )
      if (inStart && dStart === minD) return "start"
      if (inEnd && dEnd === minD) return "end"
      return "playhead"
    }

    if (x >= startX && x <= endX) return "segment"
    return "playhead"
  }

  // Compute raw stepped value at clientX on the canvas track
  const rawValueAt = (clientX: number): number => {
    const canvas = canvasRef.current
    if (!canvas) return min
    const rect = canvas.getBoundingClientRect()
    const { trackX, trackLength } = metricsRef.current
    const x = clampV(clientX - rect.left, trackX, trackX + trackLength)
    return applyStep(valueFromRatio((x - trackX) / Math.max(1, trackLength)))
  }

  // Fire the appropriate callback(s) based on the active thumb and current clientX
  const fireDrag = (clientX: number) => {
    const thumb = activeThumbRef.current
    if (!thumb) return
    const v = rawValueAt(clientX)

    switch (thumb) {
      case "start":
        onStartChange?.(clampV(v, min, end - minSegmentWidth))
        break
      case "end": {
        const segWidth = end - start
        if (v >= start + minSegmentWidth) {
          onEndChange?.(clampV(v, Math.max(start + minSegmentWidth, playhead), max))
        } else {
          // End dragged past minimum-width boundary — push whole segment left
          const newEnd = Math.max(min + segWidth, v)
          const newStart = Math.max(min, newEnd - segWidth)
          onStartChange?.(applyStep(newStart))
          onEndChange?.(applyStep(newStart + segWidth))
        }
        break
      }
      case "playhead":
        onPlayheadChange?.(clampV(v, start, end))
        break
      case "segment": {
        const drag = segDragRef.current
        if (!drag) break
        const { trackLength } = metricsRef.current
        const deltaRatio = (clientX - drag.downX) / Math.max(1, trackLength)
        const delta = deltaRatio * (max - min)
        const segWidth = drag.endValue - drag.startValue
        const newStart = clampV(applyStep(drag.startValue + delta), min, max - segWidth)
        onStartChange?.(newStart)
        onEndChange?.(newStart + segWidth)
        break
      }
    }
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    const el = containerRef.current
    if (!el) return
    el.focus()
    el.setPointerCapture(e.pointerId)
    const thumb = pickThumb(e.clientX)
    activeThumbRef.current = thumb
    setDragging(true)
    e.preventDefault()
    if (thumb === "segment") {
      segDragRef.current = { startValue: start, endValue: end, downX: e.clientX, hasDragged: false }
    } else {
      fireDrag(e.clientX)
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return
    e.preventDefault()
    const thumb = activeThumbRef.current
    if (thumb === "segment" && segDragRef.current) {
      const moved = Math.abs(e.clientX - segDragRef.current.downX)
      if (moved >= 5) {
        segDragRef.current.hasDragged = true
        fireDrag(e.clientX)
      }
    } else {
      fireDrag(e.clientX)
    }
  }

  const onPointerUp = (e: React.PointerEvent) => {
    const thumb = activeThumbRef.current
    const drag = segDragRef.current
    if (thumb === "segment" && drag && !drag.hasDragged) {
      // Click inside segment without dragging → move playhead to click position
      const v = rawValueAt(e.clientX)
      onPlayheadChange?.(clampV(v, start, end))
    }
    activeThumbRef.current = null
    segDragRef.current = null
    setDragging(false)
    containerRef.current?.releasePointerCapture(e.pointerId)
  }

  return (
    <div
      data-slot="segment-slider"
      ref={setContainer}
      tabIndex={0}
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "relative flex w-full select-none items-center touch-none outline-none h-10",
        className
      )}
      style={{ cursor: dragging ? "grabbing" : "pointer" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      {...rest}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  )
}
