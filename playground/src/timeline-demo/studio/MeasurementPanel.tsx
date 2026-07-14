import * as React from 'react'

import type { StudioClock } from '../clock/use-studio-clock'

export interface MeasurementPanelProps {
  clock: StudioClock
}

interface JitterStats {
  meanMs: number
  maxAbsMs: number
  samples: number
}

/**
 * MeasurementPanel — the "audio is real" proof + the local, model-level steadiness readout. It shows
 * the AudioContext state + the latency numbers needed to reason about drift (base/output latency,
 * sample rate), the count of real voices the backend armed, and live pump-tick jitter. The
 * model-level kill criteria (inter-client scheduling, drift) were discharged by an earlier harness;
 * the ACOUSTIC two-client offset (~32 ms, output-latency calibration) needs real audio hardware — out
 * of scope here.
 */
export function MeasurementPanel({ clock }: MeasurementPanelProps) {
  const [tick, setTick] = React.useState(0)
  const [jitter, setJitter] = React.useState<JitterStats>({ meanMs: 0, maxAbsMs: 0, samples: 0 })

  // Sample pump-tick intervals from the transport's onTick; report mean/max deviation from the period.
  React.useEffect(() => {
    let last = performance.now()
    let sumDev = 0
    let maxDev = 0
    let n = 0
    const PERIOD = 25
    const off = clock.transport.onTick(() => {
      const now = performance.now()
      const dev = now - last - PERIOD
      last = now
      n++
      sumDev += Math.abs(dev)
      maxDev = Math.max(maxDev, Math.abs(dev))
      if (n % 20 === 0) setJitter({ meanMs: sumDev / n, maxAbsMs: maxDev, samples: n })
    })
    const repaint = setInterval(() => setTick((t) => t + 1), 250)
    return () => {
      off()
      clearInterval(repaint)
    }
  }, [clock])

  const ctx = clock.backend.ctx
  const fmtMs = (s: number | undefined) => (s == null ? '—' : `${(s * 1000).toFixed(1)} ms`)

  return (
    <div className="measure" data-tick={tick}>
      <div className="measure__title">Proving ground · model-level readout</div>
      <dl className="measure__grid">
        <dt>AudioContext</dt>
        <dd data-state={clock.audioState}>{clock.audioState}</dd>
        <dt>Sample rate</dt>
        <dd>{ctx.sampleRate} Hz</dd>
        <dt>Base latency</dt>
        <dd>{fmtMs(ctx.baseLatency)}</dd>
        <dt>Output latency</dt>
        <dd>{fmtMs((ctx as AudioContext & { outputLatency?: number }).outputLatency)}</dd>
        <dt>Voices armed</dt>
        <dd>{clock.backend.scheduledCount} (cancelled {clock.backend.cancelledCount})</dd>
        <dt>Pump jitter</dt>
        <dd>
          mean {jitter.meanMs.toFixed(2)} ms · max {jitter.maxAbsMs.toFixed(2)} ms · n={jitter.samples}
        </dd>
      </dl>
      <p className="measure__note">
        Cross-machine two-client acoustic offset (the ~32 ms output-latency calibration) —
        it needs real hardware + mic and is measured outside this demo.
      </p>
    </div>
  )
}
