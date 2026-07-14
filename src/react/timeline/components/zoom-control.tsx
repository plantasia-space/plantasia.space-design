"use client"

import * as React from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'

import { cn } from '../../utils'
import { Button } from '../../button'
import { Slider } from '../../slider'

export interface ZoomControlProps extends Omit<React.ComponentProps<'div'>, 'onChange'> {
  /** Current zoom value (e.g. px-per-second). Controlled. */
  value: number
  min: number
  max: number
  /** Step for the +/- buttons (default (max-min)/16). */
  step?: number
  onChange: (value: number) => void
  /** Optional "fit" affordance (zoom to fit the whole timeline). */
  onFit?: () => void
  fitLabel?: React.ReactNode
}

/**
 * ZoomControl — the zoom cluster: zoom-out · slider · zoom-in · fit, built from the LIBRARY
 * components (`Button` + `Slider`) so it matches the rest of the design system and themes with it.
 * Controlled — the consumer owns the zoom value (px-per-second).
 */
export function ZoomControl({
  value,
  min,
  max,
  step,
  onChange,
  onFit,
  fitLabel = 'fit',
  className,
  ...props
}: ZoomControlProps) {
  const s = step ?? (max - min) / 16
  const clamp = (v: number) => Math.max(min, Math.min(max, v))

  return (
    <div data-slot="zoom-control" className={cn('flex items-center gap-2', className)} {...props}>
      <Button variant="outline" size="icon" className="size-7" aria-label="Zoom out" onClick={() => onChange(clamp(value - s))}>
        <ZoomOut className="size-3.5" />
      </Button>
      <Slider
        aria-label="Zoom"
        min={min}
        max={max}
        step={Math.max(0.001, s / 8)}
        value={[value]}
        onValueChange={([v]) => onChange(clamp(v))}
        className="w-24"
      />
      <Button variant="outline" size="icon" className="size-7" aria-label="Zoom in" onClick={() => onChange(clamp(value + s))}>
        <ZoomIn className="size-3.5" />
      </Button>
      {onFit && (
        <Button variant="outline" size="sm" onClick={onFit}>
          {fitLabel}
        </Button>
      )}
    </div>
  )
}
