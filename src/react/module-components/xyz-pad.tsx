"use client"

import * as React from "react"
import { cn } from "../utils"
import { MODULE_ACCENT, moduleFg as fg } from "./module-tokens"

/** A signed percentage, the unit after the value: "+24 %", "−16 %", "0 %". */
export const signedPercent = (v: number) => {
  const n = Math.round(v * 100)
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)} %`
}

const clamp = (v: number) => Math.max(-1, Math.min(1, v))

export type XYZPadProps = {
  className?: string
  /** Where the point is, −1 … 1 on each axis (0, the centre, at rest). */
  x: number
  y: number
  z: number
  /** Where the point was, oldest first, −1 … 1: drawn as a fading trail. */
  trail?: readonly (readonly [number, number])[]
  /** While a drag moves the point, and once it is let go. */
  onChange?: (x: number, y: number) => void
  onCommit?: (x: number, y: number) => void
  /** While the Z strip is dragged, and once it is let go. */
  onZChange?: (z: number) => void
  onZCommit?: (z: number) => void
  /** Z doesn't apply (a two-axis space): its strip dims and the point keeps one size. */
  zOff?: boolean
  disabled?: boolean
  /** The axes' names, for the readouts and the screen reader. */
  names?: { x?: string; y?: string; z?: string }
}

/**
 * A square X / Y pad with a Z strip under it: the point is a circle (bigger for a higher Z) on a faint
 * crosshair, with a short trail of where it was. A drag on the pad moves X and Y, a drag on the strip
 * moves Z; the readouts under each name the values. The pad fills its parent's width.
 */
export function XYZPad({ className, x, y, z, trail = [], onChange, onCommit, onZChange, onZCommit, zOff = false, disabled = false, names = {} }: XYZPadProps) {
  const nx = names.x ?? "X"
  const ny = names.y ?? "Y"
  const nz = names.z ?? "Z"
  const live = !disabled && !!(onChange || onCommit)
  const liveZ = !disabled && !zOff && !!(onZChange || onZCommit)

  // The handlers as the host passes them now: a drag in progress calls the latest, never the ones its press saw.
  const latest = React.useRef({ onChange, onCommit, onZChange, onZCommit })
  latest.current = { onChange, onCommit, onZChange, onZCommit }

  // The drag under way, if any: one at a time, its listeners removed if the pad goes away mid-drag.
  const active = React.useRef<(() => void) | null>(null)
  React.useEffect(() => () => active.current?.(), [])

  /**
   * One pointer's drag over `el`, reporting where it is, 0 … 1 across and down: the primary button
   * only, one drag at a time (a second finger is ignored). It follows the pointer on the window, so a
   * release outside the pad or a dropped capture still ends it. Let go, it commits; cancelled (the
   * browser took the gesture, or the window lost focus), `restore` puts back the value it started from.
   */
  const drag = (event: React.PointerEvent<HTMLElement>, move: (u: number, v: number) => void, end: (u: number, v: number) => void, restore: () => void) => {
    if (event.button !== 0 || active.current) return
    const el = event.currentTarget
    const id = event.pointerId
    const at = (e: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect()
      return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))] as const
    }
    try { el.setPointerCapture(id) } catch { /* a pointer already gone: the window still hears it */ }
    move(...at(event))
    const onMove = (e: PointerEvent) => { if (e.pointerId === id) move(...at(e)) }
    const detach = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onCancel)
      window.removeEventListener("blur", onBlur)
      active.current = null
    }
    const onUp = (e: PointerEvent) => { if (e.pointerId !== id) return; detach(); end(...at(e)) }
    const onCancel = (e: PointerEvent) => { if (e.pointerId !== id) return; detach(); restore() }
    const onBlur = () => { detach(); restore() }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onCancel)
    window.addEventListener("blur", onBlur)
    active.current = detach
  }
  const toXY = (u: number, v: number) => [clamp(u * 2 - 1), clamp(1 - v * 2)] as const

  // The pad's own drawing, in a 100 × 100 box: the point at (px, py).
  const px = 50 + clamp(x) * 50
  const py = 50 - clamp(y) * 50
  const r = zOff ? 4 : 2.5 + ((clamp(z) + 1) / 2) * 5
  const zAt = 50 + clamp(z) * 50

  return (
    <div data-slot="xyz-pad" className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div
        role="slider"
        aria-label={`${nx} and ${ny}`}
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamp(x) * 100)}
        aria-valuetext={`${nx} ${signedPercent(clamp(x))}, ${ny} ${signedPercent(clamp(y))}`}
        aria-disabled={disabled || undefined}
        tabIndex={live ? 0 : -1}
        className={cn("relative aspect-square w-full touch-none select-none", live && "cursor-crosshair")}
        style={{ background: "var(--background)", outline: `1px solid ${fg(14)}`, outlineOffset: -1 }}
        onPointerDown={live ? (event) => {
          const from = [x, y] as const
          drag(event, (u, v) => latest.current.onChange?.(...toXY(u, v)), (u, v) => latest.current.onCommit?.(...toXY(u, v)), () => latest.current.onChange?.(...from))
        } : undefined}
        onKeyDown={live ? (event) => {
          const step = event.shiftKey ? 0.1 : 0.02
          const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[event.key]
          if (!d) return
          event.preventDefault()
          const nx2 = clamp(x + d[0])
          const ny2 = clamp(y + d[1])
          onChange?.(nx2, ny2)
          onCommit?.(nx2, ny2)
        } : undefined}
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 block size-full" aria-hidden="true">
          {[25, 75].map(v => <path key={v} d={`M${v} 0V100M0 ${v}H100`} stroke={fg(8)} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />)}
          <path d="M50 0V100M0 50H100" stroke={fg(18)} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <path d={`M${px} 0V100M0 ${py}H100`} stroke={MODULE_ACCENT} strokeOpacity={disabled ? 0.25 : 0.45} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          {trail.map(([tx, ty], i) => (
            <circle key={i} cx={50 + clamp(tx) * 50} cy={50 - clamp(ty) * 50} r={1 + (i / Math.max(1, trail.length)) * 1.4} fill={MODULE_ACCENT} opacity={0.12 + (0.5 * i) / Math.max(1, trail.length)} />
          ))}
          <circle cx={px} cy={py} r={r} fill={disabled ? fg(45) : MODULE_ACCENT} />
        </svg>
      </div>
      <span className="flex justify-between font-mono text-[11px] tabular-nums" style={{ color: fg(70) }}>
        <span>{nx} {signedPercent(clamp(x))}</span>
        <span>{ny} {signedPercent(clamp(y))}</span>
      </span>
      <div
        role="slider"
        aria-label={nz}
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamp(z) * 100)}
        aria-valuetext={zOff ? "n/a" : signedPercent(clamp(z))}
        aria-disabled={disabled || zOff || undefined}
        tabIndex={liveZ ? 0 : -1}
        className={cn("relative h-5 w-full touch-none select-none", liveZ && "cursor-ew-resize")}
        style={{ background: "var(--background)", outline: `1px solid ${fg(14)}`, outlineOffset: -1, opacity: zOff ? 0.4 : 1 }}
        onPointerDown={liveZ ? (event) => {
          const from = z
          drag(event, (u) => latest.current.onZChange?.(clamp(u * 2 - 1)), (u) => latest.current.onZCommit?.(clamp(u * 2 - 1)), () => latest.current.onZChange?.(from))
        } : undefined}
        onKeyDown={liveZ ? (event) => {
          const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key]
          if (!d) return
          event.preventDefault()
          const nz2 = clamp(z + d * (event.shiftKey ? 0.1 : 0.02))
          onZChange?.(nz2)
          onZCommit?.(nz2)
        } : undefined}
      >
        <span className="absolute inset-y-0 left-1/2 w-px" style={{ background: fg(22) }} />
        {!zOff && <span className="absolute inset-y-0" style={{ left: `${Math.min(50, zAt)}%`, width: `${Math.abs(zAt - 50)}%`, background: MODULE_ACCENT, opacity: 0.35 }} />}
        {!zOff && <span className="absolute inset-y-0 w-0.5 -translate-x-1/2" style={{ left: `${zAt}%`, background: disabled ? fg(45) : MODULE_ACCENT }} />}
      </div>
      <span className="font-mono text-[11px] tabular-nums" style={{ color: fg(70) }}>{nz} {zOff ? "n/a" : signedPercent(clamp(z))}</span>
    </div>
  )
}
