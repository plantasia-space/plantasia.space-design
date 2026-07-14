import * as React from 'react'
import type { Transport } from 'entangled-worlds-orbiters-shared/clock'
import type { MusicalProjection, MusicalPosition } from 'entangled-worlds-orbiters-shared/clock/musical'

/**
 * useMusicalPosition — the derived musical reading (bar / beat-in-bar / total beats /
 * ticks / bpm / signature) at the live transport position, recomputed each frame from
 * the {@link MusicalProjection}. The projection owns the tempo map + signature map, so
 * a tempo or meter change is reflected automatically — this hook never does the math.
 *
 * Reactive, like `useBeat`: keep it in a leaf (the bars/beats display) so the per-frame
 * re-render stays local. The transport must be pumped (`useTransport({ driveRaf })`) for
 * the value to advance.
 */
export function useMusicalPosition(transport: Transport, projection: MusicalProjection): MusicalPosition {
  const [positionSec, setPositionSec] = React.useState(() => transport.positionSec())

  React.useEffect(() => {
    setPositionSec(transport.positionSec())
    const off = transport.onTick((p) => setPositionSec(p))
    return off
  }, [transport])

  return React.useMemo(() => projection.musicalAt(positionSec), [projection, positionSec])
}
