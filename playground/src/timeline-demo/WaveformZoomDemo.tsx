import * as React from 'react'
import { Button, ButtonGroup } from 'plantasia.space-design/react'
import { Waveform, buildPeakLevels, peaksFromWaveformData } from 'plantasia.space-design/react/timeline'

import baked from './stavroz.peaks.json'

/**
 * WaveformZoomDemo — proves the kit `Waveform` additions on REAL data: a `canvas` renderer
 * that decimates to its pixel width, a zoom pyramid ({@link buildPeakLevels}), and the audiowaveform
 * /Peaks.js-JSON bridge ({@link peaksFromWaveformData}). This is the Peaks.js stand-in the orbiter
 * audio face adopts — same components, just a different configuration.
 *
 * Default source = a real ~6:16 track's baked waveform (the exact audiowaveform v2 data Peaks.js
 * would have drawn). Drop in your own audio file (decoded to peaks via WebAudio) or a waveform JSON
 * to A/B. Zoom WINDOWS the data (fixed-width canvas, like Peaks) so it models the real panel, not a
 * giant stretched canvas. The colour follows the active ThemePanel preset.
 */
type Source = { title: string; peaks: number[]; durationSec?: number }

const BAKED: Source = { title: baked.title, peaks: baked.peaks as number[], durationSec: baked.durationSec }

/** Decode an audio File to a mono normalized peaks array (one column per ~window of samples). */
async function peaksFromAudioFile(file: File, columns = 4000): Promise<number[]> {
  const buf = await file.arrayBuffer()
  const Ctx: typeof AudioContext = window.AudioContext || (window as any).webkitAudioContext
  const ctx = new Ctx()
  const audio = await ctx.decodeAudioData(buf)
  const ch = audio.getChannelData(0)
  const per = Math.max(1, Math.floor(ch.length / columns))
  const out: number[] = []
  for (let i = 0; i < ch.length; i += per) {
    let max = 0
    for (let j = i; j < i + per && j < ch.length; j++) {
      const v = Math.abs(ch[j])
      if (v > max) max = v
    }
    out.push(Math.min(1, max))
  }
  ctx.close()
  return out
}

export function WaveformZoomDemo() {
  const [renderer, setRenderer] = React.useState<'svg' | 'canvas'>('canvas')
  const [zoom, setZoom] = React.useState(1)
  const [start, setStart] = React.useState(0) // 0..1 window position
  const [source, setSource] = React.useState<Source>(BAKED)
  const [busy, setBusy] = React.useState<string | null>(null)

  const N = source.peaks.length
  // Window the data on zoom (fixed-width canvas, like Peaks) — this is the real panel model.
  const winLen = Math.max(8, Math.round(N / zoom))
  const startIdx = Math.min(N - winLen, Math.round(start * (N - winLen)))
  const visible = React.useMemo(() => source.peaks.slice(startIdx, startIdx + winLen), [source, startIdx, winLen])
  // A pyramid over the CURRENT window — cheap here (≤ source length) and enough to exercise the
  // selectPeakLevel path. Production over very long audio should build it ONCE over the full source
  // and window via the level selection, not rebuild per zoom tick.
  const levels = React.useMemo(() => buildPeakLevels(visible), [visible])

  const onAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy('decoding audio…')
    try {
      setSource({ title: file.name, peaks: await peaksFromAudioFile(file) })
      setZoom(1)
      setStart(0)
    } catch (err) {
      setBusy(`audio decode failed: ${String(err)}`)
      return
    }
    setBusy(null)
  }

  const onWaveformJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy('parsing waveform JSON…')
    try {
      const json = JSON.parse(await file.text())
      const peaks = Array.isArray(json.peaks)
        ? (json.peaks as number[]) // our baked shape
        : peaksFromWaveformData(json) // audiowaveform / Peaks.js v2 shape
      setSource({ title: file.name, peaks })
      setZoom(1)
      setStart(0)
    } catch (err) {
      setBusy(`json parse failed: ${String(err)}`)
      return
    }
    setBusy(null)
  }

  return (
    <div className="tldemo" style={{ marginTop: 24 }}>
      <div className="tldemo__bar" style={{ flexWrap: 'wrap', gap: 12 }}>
        <p className="tldemo__lede" style={{ flex: '1 1 260px' }}>
          The kit <code>{'<Waveform>'}</code> drawing <strong>{source.title}</strong>{' '}
          ({N.toLocaleString()} columns{source.durationSec ? ` · ${Math.round(source.durationSec)}s` : ''}) on a{' '}
          <code>canvas</code>, decimated to ≈1 point/px. No Peaks.js, no dependencies.
        </p>
        <ButtonGroup aria-label="Waveform renderer">
          {(['svg', 'canvas'] as const).map((r) => (
            <Button
              key={r}
              size="sm"
              variant={renderer === r ? 'default' : 'ghost'}
              aria-pressed={renderer === r}
              onClick={() => setRenderer(r)}
            >
              {r}
            </Button>
          ))}
        </ButtonGroup>
      </div>

      <div className="tldemo__bar" style={{ flexWrap: 'wrap', gap: 16 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
          zoom ×{zoom}
          <input type="range" min={1} max={32} step={1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, flex: '1 1 160px' }}>
          scroll
          <input
            type="range"
            min={0}
            max={1}
            step={0.001}
            value={start}
            disabled={zoom === 1}
            onChange={(e) => setStart(Number(e.target.value))}
            style={{ flex: 1 }}
          />
        </label>
        <label style={{ fontSize: 12, cursor: 'pointer' }}>
          load audio <input type="file" accept="audio/*" onChange={onAudio} style={{ display: 'none' }} />
          <span style={{ textDecoration: 'underline' }}>browse…</span>
        </label>
        <label style={{ fontSize: 12, cursor: 'pointer' }}>
          load waveform json{' '}
          <input type="file" accept="application/json,.json" onChange={onWaveformJson} style={{ display: 'none' }} />
          <span style={{ textDecoration: 'underline' }}>browse…</span>
        </label>
        <Button size="sm" variant="ghost" onClick={() => { setSource(BAKED); setZoom(1); setStart(0) }}>
          reset
        </Button>
      </div>

      <div style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
        <div style={{ height: 110 }}>
          <Waveform peaks={visible} levels={levels} renderer={renderer} className="text-primary fill-primary" />
        </div>
      </div>
      <p className="tldemo__lede" style={{ fontSize: 11, opacity: 0.7, marginTop: 6 }}>
        {busy ?? `showing columns ${startIdx.toLocaleString()}–${(startIdx + winLen).toLocaleString()} of ${N.toLocaleString()} · pyramid ${levels.levels.length} levels`}
      </p>
    </div>
  )
}
