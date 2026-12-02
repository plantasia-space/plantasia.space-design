"use client"

import * as React from "react"
import { cn } from "../utils"
import { type ArrowGateProps, type ArrowValueCallbacks } from "./types"
import { Slider } from "./arrow-slider"
import { ValueParam } from "./arrow-value-param"

export type ValueSliderProps = {
  className?: string
  /**
   * Names the control: it becomes the aria-label of both halves and the on-screen keypad's
   * title. The VISIBLE label stays with the host row (its FieldRow / form-field wrapper) —
   * this component is only the control cluster.
   */
  label: string
  value: number
  min: number
  max: number
  step: number
  /** Decimals in the value box. Derived from `step` when omitted (integer step → 0). */
  precision?: number
  /** Reset (double-click) value for both halves; also seeds the keypad. */
  defaultValue?: number
  /** Format the value box text (e.g. append a unit). */
  format?: (x: number) => string
  /** Extra classes for the value box (defaults to a compact fixed-width readout). */
  paramClassName?: string
  /** Paint the slider's whole track with these colours (a temperature or hue strip): see Slider. */
  trackColors?: readonly string[]
} & ArrowGateProps &
  ArrowValueCallbacks

/**
 * The pre-wired slider + editable value box pair — ONE control cluster bound to one value, for
 * inspector/edit rows. The value/preview/commit binding lives in here, and the value box is a
 * {@link ValueParam}, so tapping/clicking it opens the shared on-screen numeric keypad — the ONE
 * text-entry affordance, on desktop and mobile alike (it is not a touch fallback).
 *
 * Consumers pass value + bounds + preview/commit callbacks + a label, nothing else.
 */
export function ValueSlider({
  className,
  label,
  value,
  min,
  max,
  step,
  precision,
  defaultValue,
  format,
  paramClassName,
  trackColors,
  onValueChange,
  onValueCommit,
  commitIfUnchanged,
  readOnly,
  disabled,
  locked,
}: ValueSliderProps) {
  // One draft feeds BOTH halves, so dragging either updates the other immediately even when the
  // host only writes `value` back on commit; a `value` prop change re-syncs the draft.
  const [draft, setDraft] = React.useState(value)
  React.useEffect(() => {
    setDraft(value)
  }, [value])

  const preview = (v: number) => {
    setDraft(v)
    onValueChange?.(v)
  }
  const commit = (v: number) => {
    setDraft(v)
    onValueCommit?.(v)
  }

  return (
    <div data-slot="value-slider" className={cn("flex min-w-0 flex-1 items-center gap-2", className)}>
      <div className="min-w-0 flex-1">
        <Slider
          aria-label={label}
          value={draft}
          min={min}
          max={max}
          step={step}
          defaultValue={defaultValue}
          trackColors={trackColors}
          onValueChange={preview}
          onValueCommit={commit}
          commitIfUnchanged={commitIfUnchanged}
          readOnly={readOnly}
          disabled={disabled}
          locked={locked}
        />
      </div>
      <ValueParam
        className={cn("w-14 shrink-0 text-right", paramClassName)}
        label={label}
        value={draft}
        min={min}
        max={max}
        step={step}
        precision={precision}
        defaultValue={defaultValue}
        format={format}
        onValueChange={preview}
        onValueCommit={commit}
        commitIfUnchanged={commitIfUnchanged}
        readOnly={readOnly}
        disabled={disabled}
        locked={locked}
      />
    </div>
  )
}
