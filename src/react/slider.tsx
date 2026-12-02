"use client"

import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"

import { cn } from "./utils"

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  trackColors,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root> & {
  /**
   * Paint the whole track with these colours, evenly spaced from the low end to the high end (a
   * temperature strip, a hue strip, a mix from one colour to another). The track then says what
   * each value looks like, so the filled range is not drawn, and the track is drawn thicker.
   */
  trackColors?: readonly string[]
}) {
  const painted = trackColors && trackColors.length > 0
  const vertical = props.orientation === "vertical"
  const paint = painted
    ? {
        background:
          trackColors.length === 1
            ? trackColors[0]
            : `linear-gradient(${vertical ? "to top" : "to right"}, ${trackColors.join(", ")})`,
      }
    : undefined
  const _values = React.useMemo(
    () =>
      Array.isArray(value)
        ? value
        : Array.isArray(defaultValue)
          ? defaultValue
          : [min, max],
    [value, defaultValue, min, max]
  )

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      className={cn(
        "relative flex w-full touch-none items-center select-none data-[disabled]:opacity-50 data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-44 data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col",
        className
      )}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        data-painted={painted ? "" : undefined}
        style={paint}
        className={cn(
          "bg-muted relative grow overflow-hidden rounded-full data-[orientation=horizontal]:h-1.5 data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1.5",
          painted && "data-[orientation=horizontal]:h-2.5 data-[orientation=vertical]:w-2.5"
        )}
      >
        {painted ? null : (
          <SliderPrimitive.Range
            data-slot="slider-range"
            className={cn(
              "bg-primary absolute data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full"
            )}
          />
        )}
      </SliderPrimitive.Track>
      {Array.from({ length: _values.length }, (_, index) => (
        <SliderPrimitive.Thumb
          data-slot="slider-thumb"
          key={index}
          className="border-primary bg-background ring-highlight/50 block size-4 shrink-0 rounded-full border shadow-sm transition-[color,box-shadow] hover:ring-4 focus-visible:ring-4 focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-50"
        />
      ))}
    </SliderPrimitive.Root>
  )
}

export { Slider }
