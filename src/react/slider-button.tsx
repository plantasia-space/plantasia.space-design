"use client"

import * as React from "react"

import { cn } from "./utils"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"
import { Slider as ArrowSlider } from "./arrow/arrow-slider"
import { cornerButtonVariants, CornerFace, resolveCornerLayout } from "./corner-button"

/**
 * SliderButton — a corner-framed ghost icon button that opens a drop-up popover
 * holding a vertical slider, ported from the EW Studio dock volume control. Use
 * it wherever a single value (volume, opacity, zoom…) is best set from a compact
 * trigger rather than an always-visible fader.
 *
 * The trigger shares CornerButton's ghost look; while the popover is open the
 * brackets pin framed in the active ink (see effects.css `slider-button-trigger`).
 * Controlled (`value` + `onValueChange`) or uncontrolled (`defaultValue`).
 */
export interface SliderButtonProps
  extends Omit<React.ComponentProps<"button">, "value" | "defaultValue" | "onChange"> {
  /** Icon node (a lucide icon, the library <Icon>, or any svg). */
  icon?: React.ReactNode
  /** Optional caption under (stacked) / beside (inline) the icon. */
  label?: React.ReactNode
  /** Controlled value. */
  value?: number
  /** Uncontrolled initial value. Default `min`. */
  defaultValue?: number
  onValueChange?: (value: number) => void
  min?: number
  max?: number
  step?: number
  layout?: "stacked" | "inline" | "icon"
  /** Which way the slider opens. Default `top` (drop-up). */
  side?: "top" | "bottom" | "left" | "right"
  /** Orientation of the slider inside the popover. Default `vertical`. */
  orientation?: "vertical" | "horizontal"
  /** Degradé fill — more value reads as more colour. Default true. */
  gradient?: boolean
  /** Arrow-slider color string (filled;base;knob;knobBorder;reserved). Defaults
   *  to a success-tinted degradé suited to volume. */
  colors?: string
  /** Optional value formatter for the slider tooltip. */
  format?: (value: number) => string
}

export function SliderButton({
  icon,
  label,
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  layout,
  side = "top",
  orientation = "vertical",
  gradient = true,
  colors = "var(--success);var(--input);var(--foreground);var(--foreground);var(--input)",
  format,
  className,
  ...props
}: SliderButtonProps) {
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue ?? min)
  const current = value ?? uncontrolled
  const resolvedLayout = resolveCornerLayout(layout, label)

  const handleChange = (next: number) => {
    if (value === undefined) setUncontrolled(next)
    onValueChange?.(next)
  }

  const vertical = orientation === "vertical"

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-slot="slider-button-trigger"
          className={cn(cornerButtonVariants({ layout: resolvedLayout }), className)}
          {...props}
        >
          <CornerFace icon={icon} label={label} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align="center"
        data-slot="slider-button-popover"
        className="w-auto p-3"
      >
        <div style={vertical ? { height: 150, width: 34 } : { width: 176, height: 34 }}>
          <ArrowSlider
            direction={vertical ? "vert" : "horz"}
            gradient={gradient}
            colors={colors}
            min={min}
            max={max}
            step={step}
            value={current}
            onValueChange={handleChange}
            tooltip
            format={format}
            aria-label={props["aria-label"] ?? "value"}
            // override the arrow slider's vertical min-height so it fits the
            // popover wrapper instead of forcing its own 11rem floor.
            className="h-full w-full data-[orientation=vertical]:min-h-0"
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}
