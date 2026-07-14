"use client"

import * as React from "react"
import { cn } from "../utils"
import { type ArrowGateProps, isInteractive } from "./types"
import { LockOverlay, gateClasses, CornerBrackets } from "./arrow-overlay"

// ─────────────────────────────────────────────────────────────────────────────
// arrow Switch — the brand instrument switch (ported from wac-switch.js).
//
// Four kinds:
//   toggle      — on/off (0|1). Inner shape drawn when on.
//   kick        — momentary trigger. NOT a persistent value; fires `onTrigger`
//                 on release with a brief press-feedback flash. (App behavior
//                 such as cosmicLFOManager stays app-side — the wrapper handles
//                 onTrigger.)
//   radio       — exclusive selection within a SwitchGroup (group exclusivity +
//                 wheel-nav across the group). Standalone radio acts as a
//                 turn-on-only switch.
//   sequential  — cycles an integer in [min,max] (wraps), shows the number.
//
// Pure + controlled; emits a value (or a trigger). Knows nothing of params/MIDI.
// ─────────────────────────────────────────────────────────────────────────────

export type SwitchKind = "toggle" | "kick" | "radio" | "sequential"
export type SwitchShape = "hexagon" | "square" | "triangle" | "circle"
export type SwitchDirection = "up" | "down" | "left" | "right"

const SHAPE_FOR_KIND: Record<SwitchKind, SwitchShape> = {
  toggle: "hexagon",
  kick: "triangle",
  radio: "circle",
  sequential: "circle",
}

// ── shape drawing (canvas), ported 1:1 from wac-switch.js helpers ────────────

function drawHexagon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  fill: string,
  stroke: string
) {
  const sides = 6
  const angleStep = (2 * Math.PI) / sides
  ctx.beginPath()
  for (let i = 0; i <= sides; i++) {
    const angle = i * angleStep - Math.PI / 2
    const px = x + radius * Math.cos(angle)
    const py = y + radius * Math.sin(angle)
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1
  ctx.stroke()
}

function drawSquare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  fill: string,
  stroke: string
) {
  const half = size / 2
  ctx.beginPath()
  ctx.rect(x - half, y - half, size, size)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1
  ctx.stroke()
}

function drawCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  fill: string,
  stroke: string
) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1
  ctx.stroke()
}

function drawTriangle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  fill: string,
  stroke: string,
  direction: SwitchDirection = "up"
) {
  ctx.save()
  let xOffset = 0
  let yOffset = 0
  let rotation = 0
  switch (direction) {
    case "left":
      xOffset = size * 0.2
      rotation = -Math.PI / 2
      break
    case "right":
      xOffset = -size * 0.2
      rotation = Math.PI / 2
      break
    case "up":
      yOffset = size * 0.2
      rotation = 0
      break
    case "down":
      yOffset = -size * 0.2
      rotation = Math.PI
      break
  }
  ctx.translate(x, y)
  ctx.translate(xOffset, yOffset)
  ctx.rotate(rotation)

  const h = (size * Math.sqrt(3)) / 2
  ctx.beginPath()
  ctx.moveTo(0, -(2 * h) / 3)
  ctx.lineTo(-size / 2, h / 3)
  ctx.lineTo(size / 2, h / 3)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: SwitchShape,
  cx: number,
  cy: number,
  radius: number,
  fill: string,
  stroke: string,
  direction: SwitchDirection
) {
  switch (shape) {
    case "hexagon":
      drawHexagon(ctx, cx, cy, radius, fill, stroke)
      break
    case "square":
      drawSquare(ctx, cx, cy, radius * 1.7, fill, stroke)
      break
    case "triangle":
      drawTriangle(ctx, cx, cy, radius * 2, fill, stroke, direction)
      break
    case "circle":
    default:
      drawCircle(ctx, cx, cy, radius, fill, stroke)
      break
  }
}

// ── radio grouping (the React replacement for window.webaudioSwitchGroups) ───

type GroupKey = number | string

type SwitchGroupContextValue = {
  value: GroupKey | undefined
  select: (v: GroupKey) => void
  register: (v: GroupKey) => () => void
  stepActive: (delta: number) => void
}

const SwitchGroupContext = React.createContext<SwitchGroupContextValue | null>(null)

export type SwitchGroupProps = {
  /** Active radio identity (controlled). */
  value?: GroupKey
  /** Initial active radio identity (uncontrolled). */
  defaultValue?: GroupKey
  onValueChange?: (value: GroupKey) => void
  children?: React.ReactNode
} & Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue">

/**
 * Wrap a set of `<Switch kind="radio" radioValue=… />` to get group exclusivity
 * and wheel-navigation across the group (the grouping API). Controlled
 * (`value`/`onValueChange`) or uncontrolled (`defaultValue`).
 */
export function SwitchGroup({
  value,
  defaultValue,
  onValueChange,
  children,
  className,
  ...rest
}: SwitchGroupProps) {
  const isControlled = value !== undefined
  const [internal, setInternal] = React.useState<GroupKey | undefined>(defaultValue)
  const active = isControlled ? value : internal
  // Registration order — wheel-nav steps through radios in mount order.
  const orderRef = React.useRef<GroupKey[]>([])

  const register = React.useCallback((v: GroupKey) => {
    if (!orderRef.current.includes(v)) orderRef.current.push(v)
    return () => {
      orderRef.current = orderRef.current.filter(x => x !== v)
    }
  }, [])

  const select = React.useCallback(
    (v: GroupKey) => {
      if (!isControlled) setInternal(v)
      onValueChange?.(v)
    },
    [isControlled, onValueChange]
  )

  const stepActive = React.useCallback(
    (delta: number) => {
      const order = orderRef.current
      if (!order.length) return
      const idx = active === undefined ? -1 : order.indexOf(active)
      let next = idx + (delta > 0 ? 1 : -1)
      if (next >= order.length) next = 0
      if (next < 0) next = order.length - 1
      select(order[next])
    },
    [active, select]
  )

  const ctx = React.useMemo<SwitchGroupContextValue>(
    () => ({ value: active, select, register, stepActive }),
    [active, select, register, stepActive]
  )

  return (
    <SwitchGroupContext.Provider value={ctx}>
      <div data-slot="switch-group" role="radiogroup" className={className} {...rest}>
        {children}
      </div>
    </SwitchGroupContext.Provider>
  )
}

// ── Switch ───────────────────────────────────────────────────────────────────

export type SwitchProps = {
  className?: string
  kind?: SwitchKind
  /** Override the shape (defaults per kind: toggle→hexagon, kick→triangle, radio/sequential→circle). */
  shape?: SwitchShape
  /** Triangle/kick orientation. */
  direction?: SwitchDirection
  /** toggle/radio: 0|1 · sequential: integer in [min,max]. Ignored for kick. */
  value?: number
  defaultValue?: number
  min?: number
  max?: number
  step?: number
  /**
   * Semicolon-separated `"accent;idle"` colors. `accent` paints the ACTIVE state
   * (on / selected / pressed); `idle` paints the inactive outline. Accepts any
   * CSS color incl. theme tokens via `var(--token)` (resolved live, re-resolves
   * on theme change). Defaults to `var(--primary);var(--input)`.
   */
  colors?: string
  /** This radio's identity inside a SwitchGroup (required for meaningful group state). */
  radioValue?: GroupKey
  label?: React.ReactNode
  showLabel?: boolean
  tooltip?: boolean
  /** toggle/radio/sequential value change. */
  onValueChange?: (value: number) => void
  /** kick momentary trigger (fired on release). */
  onTrigger?: () => void
  "aria-label"?: string
  "aria-labelledby"?: string
} & ArrowGateProps &
  Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue">

function useThemeVersion() {
  const [v, setV] = React.useState(0)
  React.useEffect(() => {
    if (typeof window === "undefined") return
    const el = document.documentElement
    const mo = new MutationObserver(muts => {
      for (const m of muts) {
        if (m.type === "attributes" && m.attributeName === "class") {
          setV(x => x + 1)
          break
        }
      }
    })
    mo.observe(el, { attributes: true, attributeFilter: ["class"] })
    const mql = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)")
    const onMql = () => setV(x => x + 1)
    mql?.addEventListener?.("change", onMql)
    return () => {
      mo.disconnect()
      mql?.removeEventListener?.("change", onMql)
    }
  }, [])
  return v
}

export function Switch({
  className,
  kind = "toggle",
  shape,
  direction = "up",
  value,
  defaultValue,
  min = 1,
  max = 5,
  step = 1,
  colors = "var(--primary);var(--input)",
  radioValue,
  label,
  showLabel = false,
  tooltip = false,
  onValueChange,
  onTrigger,
  readOnly = false,
  disabled = false,
  locked = false,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  ...rest
}: SwitchProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  // Resolve colours against the widget's OWN theme scope (not document.body) so a switch mounted inside
  // a themed portal reads that scope's tokens. Callback ref bumps state on mount so the resolve re-runs.
  const [scopeEl, setScopeEl] = React.useState<HTMLElement | null>(null)
  const setContainer = React.useCallback((el: HTMLDivElement | null) => {
    containerRef.current = el
    setScopeEl(el)
  }, [])
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const ctxRef = React.useRef<CanvasRenderingContext2D | null>(null)
  const layoutRef = React.useRef({ width: 0, height: 0, cx: 0, cy: 0, radius: 0 })

  const interactive = isInteractive({ readOnly, disabled, locked })
  const group = React.useContext(SwitchGroupContext)
  const themeVersion = useThemeVersion()
  const resolvedShape = shape ?? SHAPE_FOR_KIND[kind]

  // A stable identity for grouped radios.
  const generatedId = React.useId()
  const radioId: GroupKey = radioValue ?? value ?? defaultValue ?? generatedId

  const isControlled = value !== undefined
  const [internal, setInternal] = React.useState<number>(() => {
    if (isControlled) return value as number
    if (typeof defaultValue === "number") return defaultValue
    return kind === "sequential" ? min : 0
  })
  const current = isControlled ? (value as number) : internal

  const [kickActive, setKickActive] = React.useState(false)
  const [hover, setHover] = React.useState(false)
  // True between a primary-button press that STARTED on this control and its
  // release. The action only fires if the release lands back on the control —
  // so release-outside, stray/secondary-button releases, and presses that began
  // elsewhere never trigger it.
  const [pressed, setPressed] = React.useState(false)
  const kickTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  const grouped = kind === "radio" && group !== null

  const active = React.useMemo(() => {
    switch (kind) {
      case "toggle":
        return current === 1
      case "radio":
        return grouped ? group!.value === radioId : current === 1
      case "sequential":
        return current > min
      case "kick":
        return kickActive
      default:
        return current === 1
    }
  }, [kind, current, grouped, group, radioId, min, kickActive])

  // Register grouped radios for exclusivity + wheel-nav ordering.
  React.useEffect(() => {
    if (!grouped) return
    return group!.register(radioId)
  }, [grouped, group, radioId])

  // ── color resolution (resolves CSS var() / tokens → computed rgb) ──────────
  const coltab = React.useMemo(() => {
    const parts = colors.split(";").map(s => s.trim())
    while (parts.length < 2) parts.push("#000")
    if (typeof window === "undefined") return parts
    const anchor = scopeEl ?? document.body
    return parts.map(c => {
      const tmp = document.createElement("span")
      tmp.style.color = c
      anchor.appendChild(tmp)
      const out = getComputedStyle(tmp).color || c
      tmp.remove()
      return out
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors, themeVersion, scopeEl])

  // ── value helpers ──────────────────────────────────────────────────────────
  const setVal = React.useCallback(
    (v: number) => {
      if (!isControlled) setInternal(v)
      onValueChange?.(v)
    },
    [isControlled, onValueChange]
  )

  const toggle = () => setVal(current ? 0 : 1)

  const activateRadio = () => {
    if (grouped) group!.select(radioId)
    else if (current !== 1) setVal(1)
  }

  const cycle = (delta = 1) => {
    let next = current + delta * step
    if (next > max) next = min
    else if (next < min) next = max
    setVal(next)
  }

  const triggerKick = () => {
    onTrigger?.()
    setKickActive(true)
    if (kickTimerRef.current) clearTimeout(kickTimerRef.current)
    kickTimerRef.current = setTimeout(() => setKickActive(false), 100)
  }

  React.useEffect(
    () => () => {
      if (kickTimerRef.current) clearTimeout(kickTimerRef.current)
    },
    []
  )

  // ── canvas setup + draw ─────────────────────────────────────────────────────
  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    ctxRef.current = canvas.getContext("2d")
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
    layoutRef.current = {
      width,
      height,
      cx: width / 2,
      cy: height / 2,
      radius: (Math.min(width, height) / 2) * 0.8,
    }
  }, [])

  const draw = React.useCallback(() => {
    const ctx = ctxRef.current
    if (!ctx) return
    const { width, height, cx, cy, radius } = layoutRef.current
    ctx.clearRect(0, 0, width, height)
    // [accent = active/prominent, idle = inactive outline]
    const [accent, idle] = coltab

    if (kind === "kick") {
      // momentary button: solid accent, flashes to idle fill on press
      drawShape(ctx, resolvedShape, cx, cy, radius, kickActive ? idle : accent, accent, direction)
    } else if (active) {
      // on / selected: solid accent shape
      drawShape(ctx, resolvedShape, cx, cy, radius, accent, accent, direction)
    } else {
      // off / unselected: muted outline only
      drawShape(ctx, resolvedShape, cx, cy, radius, "transparent", idle, direction)
    }

    if (kind === "sequential") {
      // number contrasts with the fill: idle text on the accent fill, accent on bg
      const fontSize = radius * 0.7
      ctx.fillStyle = active ? idle : accent
      ctx.font = `${fontSize}px ui-sans-serif, system-ui, sans-serif`
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText(`${current}`, cx, cy)
    }
  }, [coltab, kind, resolvedShape, direction, active, kickActive, current])

  React.useEffect(() => {
    setupMetrics()
    draw()
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      setupMetrics()
      draw()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [setupMetrics, draw])

  React.useEffect(() => {
    setupMetrics()
    draw()
  }, [current, colors, active, kickActive, setupMetrics, draw])

  // ── events ──────────────────────────────────────────────────────────────────
  const performAction = () => {
    switch (kind) {
      case "toggle":
        toggle()
        break
      case "kick":
        triggerKick()
        break
      case "radio":
        activateRadio()
        break
      case "sequential":
        cycle()
        break
    }
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if (!interactive || e.button !== 0) return // primary button only
    containerRef.current?.focus()
    e.preventDefault()
    e.stopPropagation()
    setPressed(true)
    if (kind === "kick") setKickActive(true) // press feedback
  }

  // Resolve the press on window so release-outside always ends it. The action
  // fires only when the primary button is released back over the control; any
  // other ending (release outside, pointercancel, blur, secondary button) just
  // cancels — clearing the kick press-flash without triggering.
  React.useEffect(() => {
    if (!pressed) return
    const cancel = () => {
      setPressed(false)
      if (kind === "kick") setKickActive(false)
    }
    const onUp = (e: PointerEvent) => {
      if (e.button !== 0) return // ignore secondary-button releases
      const el = containerRef.current
      const r = el?.getBoundingClientRect()
      const inside =
        !!r &&
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom
      setPressed(false)
      if (inside) performAction()
      else if (kind === "kick") setKickActive(false) // cancelled — clear flash
    }
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", cancel)
    window.addEventListener("blur", cancel)
    return () => {
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", cancel)
      window.removeEventListener("blur", cancel)
    }
    // refs/state read live; re-subscribe only when a press starts/ends
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pressed, kind])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!interactive) return
    let handled = true
    if (kind === "sequential") {
      if (["ArrowUp", "ArrowRight"].includes(e.key)) cycle(1)
      else if (["ArrowDown", "ArrowLeft"].includes(e.key)) cycle(-1)
      else if (e.key === "Enter" || e.key === " ") cycle(1)
      else handled = false
    } else if (e.key === "Enter" || e.key === " ") {
      performAction()
    } else {
      handled = false
    }
    if (handled) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const onWheel = (e: React.WheelEvent) => {
    if (!interactive) return
    if (kind !== "sequential" && !(kind === "radio" && grouped)) return
    e.preventDefault()
    e.stopPropagation()
    let delta = e.deltaY < 0 ? 1 : -1
    if (e.shiftKey) delta *= 5
    if (kind === "sequential") cycle(delta)
    else group!.stepActive(delta)
  }

  const role =
    kind === "radio" ? "radio" : kind === "kick" ? "button" : "switch"
  const showTip = tooltip && hover
  const ariaChecked =
    kind === "kick" ? undefined : kind === "sequential" ? undefined : active

  return (
    <div
      data-slot="switch"
      data-kind={kind}
      ref={setContainer}
      role={role}
      tabIndex={interactive ? 0 : -1}
      aria-label={ariaLabel ?? (typeof label === "string" ? label : undefined)}
      aria-labelledby={ariaLabelledBy}
      aria-checked={ariaChecked}
      aria-readonly={readOnly || undefined}
      aria-disabled={disabled || locked || undefined}
      data-locked={locked || undefined}
      data-readonly={readOnly || undefined}
      className={cn(
        "relative inline-flex aspect-square w-12 items-center justify-center select-none touch-none outline-none overflow-visible",
        "[--corner-color:var(--primary)]",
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
      {interactive && <CornerBrackets />}
      <LockOverlay locked={locked} disabled={disabled} />
      {showTip && (
        <div className="pointer-events-none absolute -top-6 left-1/2 z-10 -translate-x-1/2 rounded border border-black/40 bg-black px-2 py-0.5 text-xs text-white shadow">
          {kind === "sequential" ? current : active ? "on" : "off"}
        </div>
      )}
      {showLabel && label && (
        <div className="pointer-events-none absolute left-1/2 top-full -translate-x-1/2 pt-1 text-xs text-muted-foreground">
          {label}
        </div>
      )}
    </div>
  )
}
