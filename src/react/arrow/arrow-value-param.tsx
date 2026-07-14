"use client"

import * as React from "react"
import { type ArrowGateProps, type ArrowValueCallbacks } from "./types"
import { Param } from "./arrow-param"
import { useNumericKeyboard } from "../numeric-keyboard"

/** Bound + step-align a keypad entry exactly like the `Param`'s own text commit (clamp, then snap
 *  relative to `min`) — the keypad only clamps its display slider, not the typed buffer, so both
 *  entry paths must agree on the value that lands. */
export function clampSnap(v: number, min: number, max: number, step?: number): number {
  let out = Math.min(max, Math.max(min, v))
  if (step && step > 0) {
    const snapped = Math.round((out - min) / step) * step + min
    const decimals = (step.toString().split(".")[1] || "").length
    out = parseFloat(snapped.toFixed(Math.min(decimals, 6)))
  }
  return out
}

export type ValueParamProps = {
  className?: string
  /** Names the control: aria-label (`"<label> value"`) and the on-screen keypad's title. The
   *  VISIBLE label stays with the host (its row wrapper or the paired control). */
  label: string
  value: number
  min: number
  max: number
  step: number
  /** Decimals in the value box. Derived from `step` when omitted (integer step → 0). */
  precision?: number
  /** Reset (double-click) value; also seeds the keypad. */
  defaultValue?: number
  /** Format the value box text (e.g. append a unit). */
  format?: (x: number) => string
} & ArrowGateProps &
  ArrowValueCallbacks

/**
 * The pre-wired editable value box — an arrow {@link Param} with the shared on-screen numeric
 * keypad bound in: tap/click the box to type on the keypad ({@link useNumericKeyboard} — an
 * app-shell provider; without one the box simply has no text entry), and the confirmed entry
 * commits clamped + step-aligned. Drag/wheel/arrow-keys behave exactly like a bare `Param`.
 * The keypad is the ONE text-entry affordance, on desktop and mobile alike.
 *
 * Use it wherever a value readout accompanies another control (a knob, a waveform) — the
 * {@link ValueSlider} is this plus the paired slider. Consumers pass value + bounds +
 * preview/commit callbacks + a label, nothing else.
 */
export function ValueParam({
  className,
  label,
  value,
  min,
  max,
  step,
  precision,
  defaultValue,
  format,
  onValueChange,
  onValueCommit,
  commitIfUnchanged,
  readOnly,
  disabled,
  locked,
}: ValueParamProps) {
  // Draft so the box stays live even when the host only writes `value` back on commit; a
  // `value` prop change (host state settled, or a paired control moved) re-syncs it.
  const [draft, setDraft] = React.useState(value)
  React.useEffect(() => {
    setDraft(value)
  }, [value])

  const digits =
    precision ?? (Number.isInteger(step) ? 0 : ((String(step).split(".")[1] ?? "").length || 2))

  const keypad = useNumericKeyboard()
  const preview = (v: number) => {
    setDraft(v)
    onValueChange?.(v)
  }
  const commit = (v: number) => {
    setDraft(v)
    onValueCommit?.(v)
  }
  // `Param` gates this internally, so a readOnly/disabled/locked box never opens the keypad.
  const requestEdit = () =>
    keypad.open({
      title: label,
      value: draft,
      min,
      max,
      step,
      defaultValue,
      onSubmit: ({ targetValue }) => commit(clampSnap(targetValue, min, max, step)),
    })

  return (
    <Param
      aria-label={`${label} value`}
      className={className}
      value={draft}
      min={min}
      max={max}
      step={step}
      precision={digits}
      defaultValue={defaultValue}
      format={format}
      onValueChange={preview}
      onValueCommit={commit}
      commitIfUnchanged={commitIfUnchanged}
      onRequestEdit={requestEdit}
      readOnly={readOnly}
      disabled={disabled}
      locked={locked}
    />
  )
}
