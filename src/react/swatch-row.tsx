"use client"

import * as React from "react"
import { RotateCcw } from "lucide-react"

import { cn } from "./utils"
import { Button } from "./button"

/**
 * SwatchRow — a wrapping row of selectable colour swatches with an optional reset button.
 * Ported from the EW studio `swatchRow.js`. Controlled: renders `value` and fires `onChange`.
 * Implemented as a `role="radiogroup"` of `role="radio"` buttons (faithful to the vanilla a11y
 * model); the reset uses the library Button + lucide `RotateCcw`.
 */
export interface SwatchRowProps {
  swatches: string[]
  value: string | null
  allowReset?: boolean
  ariaLabel?: string
  onChange: (color: string) => void
  onReset?: () => void
  className?: string
}

export function SwatchRow({
  swatches,
  value,
  allowReset = false,
  ariaLabel = "Colour",
  onChange,
  onReset,
  className,
}: SwatchRowProps) {
  return (
    <div
      data-slot="swatch-row"
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      {swatches.map((color) => {
        const active = value === color
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={active}
            title={color}
            onClick={() => onChange(color)}
            style={{ background: color }}
            className={cn(
              "size-6 rounded-sm border transition-transform outline-none",
              "hover:scale-110 focus-visible:ring-highlight/50 focus-visible:ring-[3px]",
              active ? "border-2 border-foreground" : "border-border"
            )}
          />
        )
      })}
      {allowReset && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Reset"
          title="Reset"
          onClick={() => onReset?.()}
        >
          <RotateCcw className="size-3.5" />
        </Button>
      )}
    </div>
  )
}
