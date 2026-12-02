import * as React from 'react'
import { Button, ToggleGroup, ToggleGroupItem } from 'plantasia.space-design/react'
import { Knob } from '../../../src/react/arrow/index.ts'
import { ModuleArmButton } from 'plantasia.space-design/react/module-components'
import { PianoRoll, type AutomationControl, type AutomationLaneValue, type ClipNote } from 'plantasia.space-design/react/timeline'
import { recordSpan, loopKey } from 'entangled-worlds-orbiters-shared/clock/curves'

/**
 * PianoRollDemo — the piano roll with a stand-in host: a fake 120 BPM transport (Play / Stop), a live
 * input knob that Rec writes into the armed lane, the gate states, and a phone width. Everything the
 * bar above the editor does is the host's job in a real app.
 */

const SEED: Array<[number, number, number, number]> = [[60, 0, 1.5, 100], [63, 0, 1.5, 84], [67, 0, 1.5, 90], [70, 2, 0.5, 96], [68, 2.5, 0.5, 70], [67, 3, 1, 88], [56, 4, 1.5, 100], [60, 4, 1.5, 80], [63, 4, 1.5, 86], [65, 6, 0.5, 90], [67, 6.5, 0.5, 72], [63, 7, 1, 92], [55, 8, 2, 104], [58, 8, 2, 80], [62, 8, 2, 88], [65, 10, 0.25, 70], [67, 10.25, 0.25, 64], [70, 10.5, 0.5, 98], [72, 11, 1, 110], [53, 12, 4, 96], [56, 12, 4, 78], [60, 12, 4, 84], [63, 14, 2, 66]]
const seedNotes = (): ClipNote[] => SEED.map(([pitch, start, length, velocity], i) => ({ id: `n${i}`, pitch, start, length, velocity, release: 64, chance: i % 5 === 3 ? 60 : 100 }))

/** A busy clip for checking speed: 16th-note runs and chords over 32 bars, ~600 notes. */
const denseNotes = (): ClipNote[] => {
  const out: ClipNote[] = []
  for (let b = 0; b < 128; b += 0.25) {
    if ((b * 4) % 3 === 0) out.push({ id: `d${out.length}`, pitch: 60 + Math.round(Math.sin(b * 1.7) * 9), start: b, length: 0.25, velocity: 60 + Math.round((b * 37) % 60) })
    if (b % 2 === 0) [48, 52, 55].forEach((p) => out.push({ id: `d${out.length}`, pitch: p + ((b / 8) % 3), start: b, length: 1.75, velocity: 80 }))
  }
  return out
}

const pct = (v: number) => `${Math.round(v * 100)} %`
const CONTROLS: AutomationControl[] = [
  { id: 'axis:x', label: 'Axis X', group: 'Axes', format: pct },
  { id: 'axis:y', label: 'Axis Y', group: 'Axes', format: pct },
  { id: 'axis:z', label: 'Axis Z', group: 'Axes', format: pct },
  { id: 'toggle:0:x', label: 'Toggle X', group: 'Toggles', binary: true },
  { id: 'toggle:0:y', label: 'Toggle Y', group: 'Toggles', binary: true },
  { id: 'toggle:0:z', label: 'Toggle Z', group: 'Toggles', binary: true },
]
const SEED_LANES: Record<string, AutomationLaneValue> = {
  'axis:x': { keyframes: [{ t: 0, value: 0.2 }, { t: 3, value: 0.85 }, { t: 6, value: 0.45 }, { t: 10, value: 0.9 }, { t: 14, value: 0.3 }], shape: 'line', linked: true, lengthBeats: 6 },
  'toggle:0:x': { keyframes: [{ t: 0, value: 0 }, { t: 4, value: 1 }, { t: 8, value: 0 }, { t: 12, value: 1 }], shape: 'step', linked: true, lengthBeats: 6 },
}

type Gate = 'live' | 'readOnly' | 'disabled'

export function PianoRollDemo() {
  const [notes, setNotes] = React.useState<ClipNote[]>(seedNotes)
  const [loop, setLoop] = React.useState({ start: 0, length: 16 })
  const [loopActive, setLoopActive] = React.useState(true)
  const [position, setPosition] = React.useState(0)
  const [playing, setPlaying] = React.useState(false)
  const [lanes, setLanes] = React.useState<Record<string, AutomationLaneValue>>(SEED_LANES)
  const [target, setTarget] = React.useState('axis:x')
  // The roll's Arm (its notes and envelopes together, as the app links them) and the host's REC. This
  // stand-in host records only the envelopes (the live input into the lane shown); it has no notes.
  const [armed, setArmed] = React.useState(false)
  const [rec, setRec] = React.useState(false)
  const recording = armed && rec
  const [live, setLive] = React.useState(0.5)
  const [gate, setGate] = React.useState<Gate>('live')
  const [width, setWidth] = React.useState<'auto' | 'phone'>('auto')
  const [heard, setHeard] = React.useState<number | null>(null)

  // A stand-in transport: beats advance at 120 BPM; the clip loop wraps them. Rec writes the live
  // value into the armed lane, one point per 1/32, replacing what it passes over. The piano roll
  // reads the beat per frame (readPosition); the host re-renders only for its own readout.
  const state = React.useRef({ position, loop, loopActive, recording, live, target, lanes, lastWritten: null as number | null, at: 0 })
  state.current = { ...state.current, loop, loopActive, recording, live, target, lanes }
  React.useEffect(() => {
    if (!playing) return
    let t0 = performance.now()
    state.current.at = t0
    const tick = () => {
      const now = performance.now()
      const s = state.current
      const db = (now - t0) / 500
      t0 = now
      let pos = s.position + db
      if (s.loopActive) pos = loopKey(pos, s.loop)
      if (s.recording) {
        const lane = s.lanes[s.target] ?? { keyframes: [], shape: 'line', linked: true }
        const { keyframes, written } = recordSpan(lane.keyframes, s.position, pos, s.live, { spacing: 0.125, lastWritten: s.lastWritten, loop: s.loopActive ? s.loop : null })
        state.current.lastWritten = written
        setLanes((l) => ({ ...l, [s.target]: { ...lane, keyframes } }))
      }
      state.current.position = pos
      state.current.at = now
    }
    const timer = window.setInterval(tick, 30)
    const readout = window.setInterval(() => setPosition(state.current.position), 250)
    return () => {
      window.clearInterval(timer)
      window.clearInterval(readout)
      setPosition(state.current.position)
    }
  }, [playing])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 18px', padding: '10px 12px', background: 'color-mix(in oklab, var(--foreground) 5%, transparent)' }}>
        <span style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>Host · not part of the piano roll</span>
        <Button size="sm" variant={playing ? 'default' : 'outline'} onClick={() => setPlaying((p) => !p)}>{playing ? 'Stop' : 'Play'}</Button>
        <Button size="sm" variant={rec ? 'destructive' : 'outline'} onClick={() => { state.current.lastWritten = null; setRec((r) => !r) }} title="The host's REC: an armed tab records while it is on and the transport plays">REC</Button>
        <span style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>beat {position.toFixed(2)} · 120 bpm · 4/4{heard != null ? ` · hearing ${heard}` : ''}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }} title="The host's live control (an axis on the stage, a sensor). Rec writes it into the armed lane.">
          <span style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>Live input</span>
          <Knob value={live} min={0} max={1} step={0.01} onValueChange={setLive} style={{ width: 40, height: 40 }} />
          <span style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums', minWidth: 40 }}>{pct(live)}</span>
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>Gate</span>
          <ToggleGroup type="single" size="sm" value={gate} onValueChange={(v) => v && setGate(v as Gate)}>
            <ToggleGroupItem value="live">Live</ToggleGroupItem>
            <ToggleGroupItem value="readOnly">Read-only</ToggleGroupItem>
            <ToggleGroupItem value="disabled">Disabled</ToggleGroupItem>
          </ToggleGroup>
        </span>
        <Button size="sm" variant="outline" onClick={() => {
          const dense = notes.length < 100
          setNotes(dense ? denseNotes() : seedNotes())
          setLoop({ start: 0, length: dense ? 128 : 16 })
        }}>{notes.length < 100 ? 'Dense clip' : 'Short clip'}</Button>
        {/* A 10-minute clip at 120 bpm: zoomed all the way out, the rulers must thin their labels. */}
        <Button size="sm" variant="outline" onClick={() => {
          setNotes(denseNotes())
          setLoop({ start: 0, length: 1200 })
        }}>Long clip</Button>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>Space</span>
          <ToggleGroup type="single" size="sm" value={width} onValueChange={(v) => v && setWidth(v as 'auto' | 'phone')}>
            <ToggleGroupItem value="auto">Auto</ToggleGroupItem>
            <ToggleGroupItem value="phone">390 px</ToggleGroupItem>
          </ToggleGroup>
        </span>
      </div>
      <div style={{ width: width === 'phone' ? 390 : '100%', maxWidth: '100%' }}>
        <PianoRoll
          key={width}
          notes={notes}
          onNotesChange={setNotes}
          loop={loop}
          onLoopChange={setLoop}
          loopActive={loopActive}
          onLoopToggle={() => setLoopActive((a) => !a)}
          readPosition={() => {
            // As an engine's clock does: the beat now, not at the last tick.
            const s = state.current
            if (!playing) return s.position
            const pos = s.position + (performance.now() - s.at) / 500
            return s.loopActive ? loopKey(pos, s.loop) : pos
          }}
          playing={playing}
          onSeek={(b) => {
            state.current.position = b
            setPosition(b)
          }}
          onAudition={(pitch, _v, on) => setHeard(on ? pitch : null)}
          automationControls={CONTROLS}
          automation={lanes}
          onAutomationChange={(id, lane) => setLanes((l) => ({ ...l, [id]: lane }))}
          automationTarget={target}
          onAutomationTargetChange={setTarget}
          armed={{ notes: armed, envelopes: armed }}
          recording={rec}
          headStart={<ModuleArmButton armed={armed} recording={recording && playing} onArmedChange={(on) => { state.current.lastWritten = null; setArmed(on) }} />}
          readOnly={gate === 'readOnly'}
          disabled={gate === 'disabled'}
          compact={width === 'phone' ? true : 'auto'}
        />
      </div>
    </div>
  )
}
