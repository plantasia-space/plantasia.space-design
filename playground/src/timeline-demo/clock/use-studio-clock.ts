import * as React from 'react'
import { Transport } from 'entangled-worlds-orbiters-shared/clock'
import { MusicalProjection } from 'entangled-worlds-orbiters-shared/clock/musical'
import { BeatTimeline } from 'entangled-worlds-orbiters-shared/clock/sync'

import { AudioContextBackend } from '../backends/audio-context-backend'
import { BroadcastChannelRelay } from '../backends/broadcast-channel-relay'

const LOOKAHEAD_SEC = 0.1 // transport look-ahead window
const PUMP_MS = 25 // the production look-ahead scheduler interval (design doc §0/§2)
const SESSION_EPOCH_MS = 1_700_000_000_000 // a fixed session epoch shared by every tab

export interface StudioClock {
  transport: Transport
  projection: MusicalProjection
  beat: BeatTimeline
  backend: AudioContextBackend
  relay: BroadcastChannelRelay
  /** This node's id (per tab) — useful for the peer indicator. */
  peerId: string
  /** Resume the AudioContext — MUST be called from a user gesture before audio sounds. */
  resume: () => Promise<void>
  /** Reactive AudioContext state for the UI ("suspended" until the first gesture). */
  audioState: AudioContextState
}

export interface UseStudioClockOptions {
  bpm?: number
  numerator?: number
  denominator?: number
  /** BroadcastChannel name — all tabs sharing it form one session. */
  channel?: string
}

/**
 * useStudioClock — wires the real layer-1/2 graph for the reference app: a Web Audio
 * {@link AudioContextBackend}, a {@link Transport} pumped by a 25 ms look-ahead scheduler, a
 * {@link MusicalProjection}, and a {@link BeatTimeline} over a {@link BroadcastChannelRelay} for
 * local two-tab sync. Built once; the AudioContext starts suspended and is resumed on the first
 * user gesture (browser autoplay policy). The design-lib hooks (useTransport/useBeat/…) READ this
 * transport; this hook owns the single pump.
 */
export function useStudioClock(opts: UseStudioClockOptions = {}): StudioClock {
  const { bpm = 120, numerator = 4, denominator = 4, channel = 'studio-timeline-reference' } = opts

  const ref = React.useRef<StudioClock | null>(null)
  if (ref.current === null) {
    const ctx = new AudioContext()
    const backend = new AudioContextBackend(ctx)
    const transport = new Transport(backend, { lookaheadSec: LOOKAHEAD_SEC })
    const projection = new MusicalProjection({
      tempoMap: [{ startSec: 0, bpm }],
      signatureMap: [{ startBar: 0, numerator, denominator }],
    })
    transport.setProjection(projection)

    const peerId = globalThis.crypto?.randomUUID?.() ?? `peer-${Math.floor(performance.now())}`
    const relay = new BroadcastChannelRelay(channel, SESSION_EPOCH_MS)
    const beat = new BeatTimeline({
      id: peerId,
      relay,
      audioClock: backend, // the local transport's backend (AudioContext.currentTime in prod)
      quantum: numerator, // a bar-length count-in
    })

    ref.current = {
      transport,
      projection,
      beat,
      backend,
      relay,
      peerId,
      // Resume the context AND re-pin the beat clock before returning, so a caller that awaits
      // resume() (Play / Sync play) sees a correct audio↔session anchor before it calls launch().
      resume: async () => {
        await ctx.resume()
        beat.pinAudio()
      },
      audioState: ctx.state,
    }
  }

  const clock = ref.current
  const [audioState, setAudioState] = React.useState<AudioContextState>(clock.backend.ctx.state)

  // Single look-ahead pump: drive transport.tick() on a fixed interval. setInterval (not rAF) so
  // scheduling keeps a steady lead even when the tab is backgrounded; rAF stays visual-only.
  React.useEffect(() => {
    const id = setInterval(() => clock.transport.tick(), PUMP_MS)
    return () => clearInterval(id)
  }, [clock])

  // Join the beat session; announce presence periodically so peers exchange timelines.
  React.useEffect(() => {
    clock.beat.join({})
    const id = setInterval(() => clock.beat.announce(), 2000)
    return () => clearInterval(id)
  }, [clock])

  // Track AudioContext state for the UI, and RE-PIN the beat timeline's audio anchor when the
  // context first runs. beat.join() pins audio↔session at mount, but the context is suspended then
  // (currentTime frozen at 0), so the pin is wrong until the user gesture resumes it. Without this
  // re-pin, launch()'s startAudioSec lands far in the future and "Sync play" silently never fires.
  React.useEffect(() => {
    const ctx = clock.backend.ctx
    const onChange = () => {
      setAudioState(ctx.state)
      if (ctx.state === 'running') clock.beat.pinAudio()
    }
    ctx.addEventListener('statechange', onChange)
    if (ctx.state === 'running') clock.beat.pinAudio()
    return () => ctx.removeEventListener('statechange', onChange)
  }, [clock])

  // NOTE: the AudioContext + relay are deliberately PAGE-LIVED, not closed on unmount. Closing them
  // in an effect cleanup would break React StrictMode's mount→unmount→remount in dev: the cleanup
  // would close the context, then the remount would reuse the same (now-closed) graph from the ref.
  // For this single-page reference the clock's lifetime IS the page's; the browser reclaims it on
  // unload. Only the interval/listener effects above clean up (and correctly re-arm on remount).

  return { ...clock, audioState }
}
