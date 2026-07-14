"use client"

import * as React from 'react'
import { Pause, Play, Repeat, SkipBack, SkipForward, Square } from 'lucide-react'

import { cn } from '../../utils'
import { TransportButton } from '../../transport-button'
import { TimeReadout } from './time-readout'
import type { TransportController } from '../hooks/use-transport'

export interface TransportBarProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** The transport controller from `useTransport(transport)`. */
  controller: TransportController
  /** Total project length — shown in the readout and used to clamp skip-to-end. */
  durationSec?: number
  /** Seconds to jump on the skip buttons (default 5). Hidden if `showSkip` is false. */
  skipSec?: number
  showSkip?: boolean
  showStop?: boolean
  showLoop?: boolean
  showReadout?: boolean
  /** Loop region applied when the loop toggle turns on (default: whole duration). */
  loopSec?: { startSec: number; endSec: number } | null
}

/**
 * TransportBar — a ready-made horizontal transport: skip-back · play/pause · skip-fwd ·
 * stop · loop · time readout. A sensible DEFAULT composition over the library's
 * `TransportButton` and `TimeReadout`; for a different layout (e.g. the Orbiter panel's
 * centered transport with BPM at the left) compose those primitives directly instead.
 *
 * Fully driven by the {@link TransportController} — it renders the controller's state
 * and calls its actions; it owns no time logic of its own.
 */
export function TransportBar({
  controller,
  durationSec,
  skipSec = 5,
  showSkip = true,
  showStop = true,
  showLoop = true,
  showReadout = true,
  loopSec,
  className,
  ...props
}: TransportBarProps) {
  const { playing, loop, toggle, seekSec, setLoopSec, getPositionSec, transport } = controller

  const skip = (delta: number) => {
    const next = getPositionSec() + delta
    const clamped = durationSec != null ? Math.min(durationSec, Math.max(0, next)) : Math.max(0, next)
    seekSec(clamped)
  }

  const loopOn = !!loop
  const onLoopToggle = (next: boolean) => {
    if (!next) setLoopSec(null)
    else setLoopSec(loopSec ?? { startSec: 0, endSec: durationSec ?? 0 })
  }

  return (
    <div
      data-slot="transport-bar"
      className={cn('flex items-center gap-2', className)}
      {...props}
    >
      {showSkip && (
        <TransportButton aria-label="Skip back" onClick={() => skip(-skipSec)}>
          <SkipBack className="size-4" />
        </TransportButton>
      )}
      <TransportButton aria-label={playing ? 'Pause' : 'Play'} onClick={() => toggle()}>
        {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
      </TransportButton>
      {showSkip && (
        <TransportButton aria-label="Skip forward" onClick={() => skip(skipSec)}>
          <SkipForward className="size-4" />
        </TransportButton>
      )}
      {showStop && (
        <TransportButton
          aria-label="Stop"
          onClick={() => {
            transport.pause()
            seekSec(0)
          }}
        >
          <Square className="size-4" />
        </TransportButton>
      )}
      {showLoop && (
        <TransportButton kind="toggle" aria-label="Loop" pressed={loopOn} onPressedChange={onLoopToggle}>
          <Repeat className="size-4" />
        </TransportButton>
      )}
      {showReadout && (
        <TimeReadout transport={transport} durationSec={durationSec} className="ml-1" />
      )}
    </div>
  )
}
