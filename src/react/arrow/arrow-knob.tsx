"use client"

import * as React from "react"
import { cn } from "../utils"
import { type ArrowGateProps, type ArrowValueCallbacks, isInteractive } from "./types"
import { LockOverlay, gateClasses } from "./arrow-overlay"

type Tracking = "rel" | "abs"

// Zero faces down (6 o'clock): WAC's knob canvas is CSS-rotated 90° (wac-knob.js),
// which our canvas drawing reproduces by offsetting the needle/fill by +π/2.
const ANGLE_OFFSET = Math.PI / 2

export type KnobProps = {
  className?: string
  value?: number
  defaultValue?: number
  min?: number
  max?: number
  step?: number
  log?: boolean
  /**
   * Semicolon-separated colors for the knob visuals. Accepts any CSS color,
   * including theme tokens via `var(--token)` (resolved live, re-resolves on
   * theme change). Index mapping (five positions):
   * 0: needle + fill color
   * 1: compass-rose outline color
   * 2: background circle fill color (use 'transparent' to disable)
   * 3: reserved (unused)
   * 4: reserved (unused)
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

  // Bump to trigger color recompute on theme changes
  const [themeVersion, setThemeVersion] = React.useState(0)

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

  // Watch for theme toggles (.dark class) and system scheme changes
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

    const mql = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)")
    const onMql = () => setThemeVersion(v => v + 1)
    mql?.addEventListener?.("change", onMql)

    return () => {
      mo.disconnect()
      mql?.removeEventListener?.("change", onMql)
    }
  }, [])

  // Parse colors (supports CSS var(...), nested vars, and converts to computed color)
  const coltab = React.useMemo(() => {
    const parts = colors.split(";").map(s => s.trim())
    while (parts.length < 5) parts.push("#000")
    if (typeof window === "undefined") return parts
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
  }, [colors, themeVersion, scopeEl])

  const clamp = (v: number) => Math.min(max, Math.max(min, v))

  const applyStep = (v: number) => {
    if (!step || step <= 0) return v
    const snapped = Math.round((v - min) / step) * step + min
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

    // Background circle (optional)
    if (coltab[2] && coltab[2] !== "transparent" && coltab[2] !== "rgba(0, 0, 0, 0)") {
      ctx.beginPath()
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      ctx.fillStyle = coltab[2]
      ctx.fill()
    }

    // Value ratio and angle [0..2π), offset so zero faces down (6 o'clock).
    const ratio = Math.max(0, Math.min(1, ratioFromValue(currentValue)))
    const angle = ratio * Math.PI * 2
    const drawAngle = angle + ANGLE_OFFSET

    // Partial circular fill (from the zero angle)
    if (ratio > 0) {
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.arc(cx, cy, radius, ANGLE_OFFSET, drawAngle, false)
      ctx.closePath()
      ctx.save()
      ctx.globalAlpha = 0.5
      ctx.fillStyle = coltab[0] // fill uses same color as needle
      ctx.fill()
      ctx.restore()
    }

    // Compass-rose outline
    drawCompassRose(ctx, cx, cy, radius * 0.9, coltab[1] || "#333")

    // Needle
    const nx = cx + radius * 0.9 * Math.cos(drawAngle)
    const ny = cy + radius * 0.9 * Math.sin(drawAngle)
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(nx, ny)
    ctx.strokeStyle = coltab[0] || "#e00"
    ctx.lineWidth = 1
    ctx.stroke()
  }, [currentValue, coltab])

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
    return () => ro.disconnect()
  }, [setupMetrics, draw])

  // Redraw when value/props change
  React.useEffect(() => {
    setupMetrics()
    draw()
  }, [currentValue, colors, setupMetrics, draw])

  // Pointer utils
  const updateFromPointerAbs = (clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect()
    const { cx, cy } = layoutRef.current
    const x = clientX - rect.left - cx
    const y = clientY - rect.top - cy
    let a = Math.atan2(y, x) - ANGLE_OFFSET // measured from the zero (6 o'clock)
    a %= Math.PI * 2
    if (a < 0) a += Math.PI * 2
    setValue(valueFromRatio(a / (Math.PI * 2)), true)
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
  React.useEffect(() => {
    if (!dragging) return
    const onMove = (e: PointerEvent) => {
      e.preventDefault()
      if (tracking === "abs") updateFromPointerAbs(e.clientX, e.clientY)
      else updateFromPointerRel(e.clientX, e.clientY, e.shiftKey, e.altKey || e.metaKey)
    }
    const onUp = () => {
      setDragging(false)
      commit()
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
    let inc = step || (max - min) / 100
    if (e.shiftKey) inc *= 0.25
    if (e.altKey || e.metaKey) inc *= 0.1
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
    if (log && currentValue <= min) return "-∞"
    return Number.isFinite(currentValue) ? currentValue.toFixed(precision) : String(currentValue)
  }, [currentValue, format, log, min, precision])

  return (
    <div
      data-slot="knob"
      ref={setContainer}
      tabIndex={interactive ? 0 : -1}
      role="slider"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Number.isFinite(currentValue) ? currentValue : undefined}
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