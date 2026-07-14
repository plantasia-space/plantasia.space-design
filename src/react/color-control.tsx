"use client"

import * as React from "react"

import { cn } from "./utils"
import { Label } from "./label"
// The alpha control is the brand/studio slider, NOT the radix Slider and NOT a hand-rolled one —
// one slider implementation across forms & studio (arrow). Its filled track is drawn in the
// current colour so the bar itself reads as "more colour = more opaque".
import { Slider as ArrowSlider } from "./arrow"
import {
  makeColorPayload,
  parseColorWithAlpha,
  type ColorPayload,
} from "./color"

/**
 * ColorControl — the design system's colour picker (the library had none). Ported from the EW
 * studio `colorControl.js`: a native colour-swatch chip with a caption, plus an optional alpha
 * row driven by the arrow `Slider`. Controlled; emits the same `{ color, alpha, cssColor }`
 * payload as the vanilla control.
 *
 * The chip is a native `<input type="color">` (no headless colour primitive exists; native is the
 * faithful, accessible port). The arrow Slider has a single change channel (no distinct commit
 * event), so `onAlphaInput` and `onAlphaChange` both fire on each step.
 */
export interface ColorControlProps {
  label?: string
  /** Current colour as `#rrggbb` (or any CSS colour string — parsed). */
  value: string
  /** Current alpha 0..1. When omitted and `alphaEnabled`, derived from `value`. */
  alpha?: number
  /** Show the alpha row. Default false. */
  alphaEnabled?: boolean
  alphaLabel?: string
  /** Live colour drag. */
  onColorInput?: (payload: ColorPayload) => void
  /** Committed colour change. */
  onColorChange?: (payload: ColorPayload) => void
  /** Alpha drag (arrow slider fires on every step). */
  onAlphaInput?: (payload: ColorPayload) => void
  /** Alpha change (fires together with onAlphaInput — arrow slider has no separate commit). */
  onAlphaChange?: (payload: ColorPayload) => void
  className?: string
}

export function ColorControl({
  label = "Color",
  value,
  alpha,
  alphaEnabled = false,
  alphaLabel = "Alpha",
  onColorInput,
  onColorChange,
  onAlphaInput,
  onAlphaChange,
  className,
}: ColorControlProps) {
  const parsed = parseColorWithAlpha(value)
  const hex = parsed.hex
  const currentAlpha = alpha ?? parsed.alpha

  const fieldId = React.useId()

  return (
    <div
      data-slot="color-control"
      className={cn(
        "grid items-center gap-3",
        alphaEnabled ? "grid-cols-[1fr_2fr]" : "grid-cols-1",
        className
      )}
    >
      <div className="flex flex-col gap-1">
        <Label
          htmlFor={fieldId}
          className="text-[11px] text-muted-foreground"
        >
          {label}
        </Label>
        <input
          id={fieldId}
          type="color"
          data-slot="color-control-chip"
          value={hex}
          aria-label={label}
          onInput={(e) =>
            onColorInput?.(makeColorPayload((e.target as HTMLInputElement).value, currentAlpha))
          }
          onChange={(e) =>
            onColorChange?.(makeColorPayload((e.target as HTMLInputElement).value, currentAlpha))
          }
          className="h-6 w-full cursor-pointer rounded-sm border bg-muted p-0.5"
        />
      </div>

      {alphaEnabled && (
        <div className="flex items-center gap-2">
          <ArrowSlider
            aria-label={alphaLabel}
            min={0}
            max={1}
            step={0.01}
            value={currentAlpha}
            // 0: filled track (current colour) · 1: base track · 2/3: knob fill/stroke
            colors={`${hex};var(--muted);var(--foreground);var(--border);#555`}
            onValueChange={(v) => {
              const payload = makeColorPayload(hex, v)
              onAlphaInput?.(payload)
              onAlphaChange?.(payload)
            }}
            className="flex-1"
          />
          <span className="w-16 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">
            {alphaLabel} {Math.round(currentAlpha * 100)}%
          </span>
        </div>
      )}
    </div>
  )
}
