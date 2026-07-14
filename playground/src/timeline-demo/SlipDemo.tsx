import * as React from 'react'
import { Button } from 'plantasia.space-design/react'
import { TimelineViewport, TimelineRuler, SlipClip, Waveform } from 'plantasia.space-design/react/timeline'

import baked from './stavroz.peaks.json'

const PEAKS = baked.peaks as number[]
const SRC_DUR = baked.durationSec ?? 376

/** seconds → m:ss */
const fmt = (s: number) => {
  const sign = s < 0 ? '-' : ''
  const a = Math.abs(Math.round(s))
  return `${sign}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`
}

/**
 * SlipDemo — the kit `SlipClip` (slip edit) on REAL audio. The bordered region is the OUTPUT window
 * and it stays fixed; drag the waveform to slide the CONTENT under it (which part of the take you
 * keep). Resize the region with the slider — the content doesn't jump. The in-point can go negative
 * (a silent lead-in). This is the studio's framing-1 audio model as a reusable tool.
 */
export function SlipDemo() {
  const pxPerSec = 8
  const regionStart = 0 // the studio case: the output region is anchored at time 0
  const [regionDur, setRegionDur] = React.useState(60)
  const [sourceInSec, setSourceInSec] = React.useState(0)

  const scale = React.useMemo(() => ({ pxPerSec, originSec: 0, durationSec: SRC_DUR }), [])

  // Keep the region fully within the audio (no silence): in-point ∈ [0, sourceDur − regionDur].
  const maxIn = Math.max(0, SRC_DUR - regionDur)
  const inPoint = Math.min(Math.max(0, sourceInSec), maxIn)

  return (
    <div className="tldemo" style={{ marginTop: 24 }}>
      <div className="tldemo__bar" style={{ flexWrap: 'wrap', gap: 12 }}>
        <p className="tldemo__lede" style={{ flex: '1 1 320px' }}>
          <strong>Slip tool</strong> — the bordered <strong>region stays fixed</strong> (anchored at 0); drag the
          waveform to move the <em>content</em> under it (the part of the take you keep). Resize the region — the
          content doesn’t jump. The slip is bounded so the region is <em>always fully covered by audio</em> (no
          silence at either edge).
        </p>
        <Button size="sm" variant="ghost" onClick={() => { setRegionDur(60); setSourceInSec(0) }}>reset</Button>
      </div>

      <div className="tldemo__bar" style={{ flexWrap: 'wrap', gap: 16 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
          region size {regionDur}s
          <input type="range" min={10} max={120} step={1} value={regionDur} onChange={(e) => setRegionDur(Number(e.target.value))} />
        </label>
        <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}>
          keeps {fmt(inPoint)} → {fmt(inPoint + regionDur)} of {fmt(SRC_DUR)} · drag the waveform to slip
        </span>
      </div>

      <div style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'auto' }}>
        <TimelineViewport scale={scale} style={{ width: SRC_DUR * pxPerSec, minWidth: '100%', position: 'relative' }}>
          <div style={{ position: 'relative', height: 24, borderBottom: '1px solid var(--border)' }}>
            <TimelineRuler intervalSec={30} />
          </div>
          <div style={{ position: 'relative', height: 96 }}>
            <SlipClip
              startSec={regionStart}
              endSec={regionStart + regionDur}
              sourceInSec={inPoint}
              sourceDurationSec={SRC_DUR}
              onSlip={setSourceInSec}
            >
              <Waveform peaks={PEAKS} className="fill-primary" />
            </SlipClip>
          </div>
        </TimelineViewport>
      </div>
      <p className="tldemo__lede" style={{ fontSize: 11, opacity: 0.7, marginTop: 6 }}>
        the region is anchored at {fmt(regionStart)} on the timeline and only changes SIZE; everything else is the
        content sliding underneath (kit <code>{'<SlipClip>'}</code>).
      </p>
    </div>
  )
}
