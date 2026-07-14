import * as React from 'react'
import type { Transport } from 'entangled-worlds-orbiters-shared/clock'
import type { MusicalProjection } from 'entangled-worlds-orbiters-shared/clock/musical'

export interface BeatReading {
  /** Live transport position in seconds (frame-fresh). */
  positionSec: number
  /**
   * Continuous total beats at the position — `projection.secondsToBeats(positionSec)`.
   * `null` when no projection is supplied (a free, seconds-only timeline has no beats).
   */
  beats: number | null
}

/**
 * useBeat — subscribe to the transport's per-frame position. This is the explicitly
 * REACTIVE position reader: it re-renders its consumer every frame the clock is
 * pumped, so use it for live readouts (the time display, a playhead, a beat blinker)
 * and keep it in a small leaf component so the per-frame churn stays local.
 *
 * It is a pure READER — it never pumps the clock (that's `useTransport({ driveRaf })`).
 * Pass a {@link MusicalProjection} to also get the continuous beat value.
 */
export function useBeat(transport: Transport, projection?: MusicalProjection | null): BeatReading {
  const [positionSec, setPositionSec] = React.useState(() => transport.positionSec())

  React.useEffect(() => {
    // Adopt the current position on (re)bind, then follow every tick.
    setPositionSec(transport.positionSec())
    const off = transport.onTick((p) => setPositionSec(p))
    return off
  }, [transport])

  return React.useMemo<BeatReading>(
    () => ({ positionSec, beats: projection ? projection.secondsToBeats(positionSec) : null }),
    [positionSec, projection],
  )
}
