"use client"

import * as React from 'react'

import { cn } from '../../utils'
import type { Transport } from 'entangled-worlds-orbiters-shared/clock'
import { useBeat } from '../hooks/use-beat'
import { formatTimecode } from '../format'

export interface TimeReadoutProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  /** Drive the readout off a transport (subscribes per-frame — keep this a leaf). */
  transport: Transport
  /** Total project length; shown dimmed as `/ MM:SS.CS` when provided. */
  durationSec?: number
}

/**
 * TimeReadout — the `MM:SS.CS / MM:SS.CS` position display. It subscribes to the
 * transport's per-frame position via `useBeat`, so it MUST stay a small leaf: mounting
 * it is what localizes the 60 fps re-render. Monospaced and token-colored.
 */
export function TimeReadout({ transport, durationSec, className, ...props }: TimeReadoutProps) {
  const { positionSec } = useBeat(transport)
  return (
    <span
      data-slot="time-readout"
      className={cn('font-mono text-sm tabular-nums text-foreground', className)}
      {...props}
    >
      {formatTimecode(positionSec)}
      {durationSec != null && (
        <span className="text-muted-foreground"> / {formatTimecode(durationSec)}</span>
      )}
    </span>
  )
}
