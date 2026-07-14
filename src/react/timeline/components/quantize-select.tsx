"use client"

import * as React from 'react'

import { cn } from '../../utils'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../select'
import { QUANTIZE_PRESETS, type QuantizeGridId } from '../quantize'

export interface QuantizeSelectProps {
  /** Current grid id (controlled). */
  value: QuantizeGridId
  /** Fired with the chosen grid id. Resolve it to beats via `quantizeStepBeats`. */
  onValueChange: (id: QuantizeGridId) => void
  /** Label shown for the `none` preset (default "None"; snap surfaces use "Off"). */
  noneLabel?: string
  className?: string
  'aria-label'?: string
  disabled?: boolean
}

/**
 * QuantizeSelect — the Ableton-style launch/snap grid dropdown (None · 8…1 Bars · 1/2…1/32,
 * with triplets), built on the design-lib {@link Select}. The COMPACT INLINE picker (a plain
 * combobox); for an icon + tap-to-open, status-showing variant (snap / touch), use
 * {@link QuantizeMenu}. Pure GUI: it picks a {@link QuantizeGridId}; the app resolves it to a
 * beat step ({@link quantizeStepBeats}) and applies it — as edit SNAP in the timeline, and as
 * the launch grid in Orbiters (`setLaunchGridBeats`) — one grid model, not a per-app copy.
 */
export function QuantizeSelect({ value, onValueChange, noneLabel = 'None', className, disabled, ...props }: QuantizeSelectProps) {
  return (
    <Select value={value} onValueChange={(v) => onValueChange(v as QuantizeGridId)} disabled={disabled}>
      <SelectTrigger
        data-slot="quantize-select"
        aria-label={props['aria-label'] ?? 'Quantize grid'}
        className={cn('h-7 w-[84px] px-2 text-xs', className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {QUANTIZE_PRESETS.map((p) => (
          <SelectItem key={p.id} value={p.id} className="text-xs">
            {p.id === 'none' ? noneLabel : p.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
