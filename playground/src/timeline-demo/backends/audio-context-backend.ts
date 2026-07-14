// AudioContextBackend — a real ClockBackend anchored to the Web Audio hardware clock, ported
// (and TS-ified) from the prototype's AudioContextBackend + RealAudioBackend
// (entangled-worlds-orbiters-shared/prototype/clock). Layer-2 seam of the timeline kit.
//
// `nowSec()` returns `ctx.currentTime` (the sample-accurate clock). `armAt(audioTimeSec, payload)`
// BUILDS a real Web Audio voice (oscillator + gain envelope) and schedules it to sound AT
// `audioTimeSec` — this is the whole point of the transport's look-ahead seam: the transport arms
// an event ahead of its deadline, and here `osc.start(audioTimeSec)` makes the sample clock — not a
// JS timer — fire the sound. The returned cancel handle stops the voice if it hasn't started yet
// (pause/seek/rate/loop call it). Pure audio I/O: the Transport self-detects occurrence in its tick
// and fires the app's visual `fire` callback on the same clock, so no onOccur is needed here.
//
// The Transport passes `armAt(audioTime, { atSec, data })` where `data` is the per-event payload the
// app set on `transport.schedule({ payload })`. We read `payload.data` to pick the voice.

import type { ClockBackend, CancelHandle } from 'entangled-worlds-orbiters-shared/clock'

/** Per-event sound spec carried as the scheduled event's `payload`. */
export type VoiceData =
  | { kind: 'click'; accent?: boolean; freq?: number; gain?: number }
  | { kind: 'tone'; freq: number; wave?: OscillatorType; gain?: number; dur?: number }

interface ArmPayload {
  atSec: number
  data?: VoiceData
}

interface Voice {
  osc: OscillatorNode
  osc2?: OscillatorNode
  gain: GainNode
  freq: number
}

/** Also satisfies the headless `AudioClockLike` ({ nowSec }) that BeatTimeline pins to. */
export class AudioContextBackend implements ClockBackend {
  readonly ctx: AudioContext
  readonly master: GainNode
  private readonly comp: DynamicsCompressorNode

  /** Live stats for the "audio is real" proof. */
  scheduledCount = 0
  cancelledCount = 0
  lastVoiceFreq: number | null = null

  constructor(ctx: AudioContext) {
    this.ctx = ctx
    // One master bus + a gentle compressor (clicks are peaky).
    this.master = ctx.createGain()
    this.master.gain.value = 0.9
    this.comp = ctx.createDynamicsCompressor()
    this.comp.threshold.value = -18
    this.comp.ratio.value = 4
    this.comp.attack.value = 0.002
    this.comp.release.value = 0.12
    this.master.connect(this.comp)
    this.comp.connect(ctx.destination)
  }

  /** The anchor: sample-accurate audio hardware time, in seconds. Monotonic. */
  nowSec(): number {
    return this.ctx.currentTime
  }

  setVolume(v: number): void {
    const g = Math.max(0, Math.min(1, v))
    this.master.gain.setTargetAtTime(g, this.ctx.currentTime, 0.01)
  }

  /** Arm a real voice at `audioTimeSec`. Returns a cancel handle (true iff it cancelled in time). */
  armAt(audioTimeSec: number, payload: unknown): CancelHandle {
    const ctx = this.ctx
    const data = ((payload as ArmPayload)?.data as VoiceData) ?? { kind: 'click' }
    const voice = this._buildVoice(ctx, audioTimeSec, data)
    this.scheduledCount += 1
    this.lastVoiceFreq = voice.freq

    let stopped = false
    return () => {
      if (stopped || ctx.currentTime >= audioTimeSec) return false
      stopped = true
      this.cancelledCount += 1
      try {
        voice.gain.gain.cancelScheduledValues(ctx.currentTime)
        voice.gain.gain.setValueAtTime(0, ctx.currentTime)
        voice.osc.stop(ctx.currentTime)
        voice.osc2?.stop(ctx.currentTime)
      } catch {
        /* node may already be stopped */
      }
      return true
    }
  }

  private _buildVoice(ctx: AudioContext, at: number, data: VoiceData): Voice {
    const gain = ctx.createGain()
    gain.connect(this.master)

    if (data.kind === 'tone') {
      const freq = data.freq || 440
      const osc = ctx.createOscillator()
      const osc2 = ctx.createOscillator()
      osc.type = data.wave || 'triangle'
      osc2.type = 'sine'
      osc.frequency.setValueAtTime(freq, at)
      osc2.frequency.setValueAtTime(freq * 2.001, at)
      const peak = data.gain ?? 0.32
      const dur = data.dur ?? 0.22
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(peak, at + 0.006)
      gain.gain.exponentialRampToValueAtTime(0.0008, at + dur)
      osc.connect(gain)
      osc2.connect(gain)
      osc.start(at)
      osc2.start(at)
      osc.stop(at + dur + 0.02)
      osc2.stop(at + dur + 0.02)
      return { osc, osc2, gain, freq }
    }

    // 'click' — a short percussive metronome tick; accent (downbeat) brighter + louder.
    const accent = !!data.accent
    const freq = accent ? data.freq || 1760 : data.freq || 1100
    const osc = ctx.createOscillator()
    osc.type = 'square'
    osc.frequency.setValueAtTime(freq, at)
    const peak = (data.gain ?? 0.5) * (accent ? 1 : 0.7)
    const dur = accent ? 0.05 : 0.035
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(peak, at + 0.001)
    gain.gain.exponentialRampToValueAtTime(0.0005, at + dur)
    osc.connect(gain)
    osc.start(at)
    osc.stop(at + dur + 0.01)
    return { osc, gain, freq }
  }
}
