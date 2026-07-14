"use client"

import * as React from 'react'

import { cn } from '../../utils'
import type { Transport } from 'entangled-worlds-orbiters-shared/clock'
import type { MusicalProjection } from 'entangled-worlds-orbiters-shared/clock/musical'
import { useMusicalPosition } from '../hooks/use-musical-position'
import { formatBarBeat } from '../format'

export interface MusicalReadoutProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  transport: Transport
  projection: MusicalProjection
  /** Append `· NNN BPM` (default true). */
  showBpm?: boolean
}

/**
 * MusicalReadout — the live `bar.beat · BPM` display. Like {@link TimeReadout}, it subscribes to the
 * per-frame musical position via `useMusicalPosition`, so it MUST stay a small leaf: mounting it is
 * what localizes the 60 fps re-render — keep `useMusicalPosition` OUT of a big parent or the whole
 * timeline re-renders every frame.
 */
export function MusicalReadout({ transport, projection, showBpm = true, className, ...props }: MusicalReadoutProps) {
  const musical = useMusicalPosition(transport, projection)
  return (
    <span
      data-slot="musical-readout"
      className={cn('font-mono text-sm tabular-nums text-foreground', className)}
      {...props}
    >
      {formatBarBeat(musical.bar, musical.beat)}
      {showBpm && <span className="text-muted-foreground"> · {musical.bpm.toFixed(0)} BPM</span>}
    </span>
  )
}
