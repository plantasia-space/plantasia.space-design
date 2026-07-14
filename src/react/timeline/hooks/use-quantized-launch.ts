import * as React from 'react'
import type { BeatTimeline, LaunchResult } from 'entangled-worlds-orbiters-shared/clock/sync'
import { subscribeBeatTimeline } from './sync-fanout'

/** The reactive slice of a {@link BeatTimeline} a sync UI renders. */
export interface QuantizedLaunchState {
  /** Current shared tempo (the replicated beat timeline's bpm). */
  tempoBpm: number
  /** Whether this node participates in the session (off = solo). */
  enabled: boolean
  /** Peer ids currently broadcasting "playing" — for the presence indicator. */
  playingPeers: string[]
}

export interface QuantizedLaunchController extends QuantizedLaunchState {
  /**
   * Compute a quantized launch on the next quantum boundary: returns the start beat,
   * its LOCAL audio time, and the count-in length. Caller schedules its transport to
   * begin at `startAudioSec`. Two peers launching in the same bar resolve to the SAME
   * startBeat ⇒ they start in phase.
   */
  launch(quantum?: number): LaunchResult
  /** The next quantum boundary strictly after `fromBeat` (guarantees a count-in). */
  quantizedLaunchBeat(fromBeat?: number, quantum?: number): number
  /** Propose a tempo (kept continuous at the moment of change — no beat jump). */
  setTempo(bpm: number): void
  /** Toggle participation (off = solo: no broadcast, no adoption). */
  setEnabled(on: boolean): void
  /** Re-broadcast presence (heartbeat); peers reply with their timeline. */
  announce(): void
  /** NON-reactive live beat on the shared timeline (for a count-in meter; poll per frame). */
  beatNow(): number
  /** NON-reactive live phase within `quantum` beats, in [0,1) (count-in progress). */
  phaseNow(quantum?: number): number
  /** Escape hatch to the underlying timeline. */
  beatTimeline: BeatTimeline
}

function readState(bt: BeatTimeline): QuantizedLaunchState {
  return { tempoBpm: bt.tempoBpm, enabled: bt.enabled, playingPeers: bt.playingPeers() }
}

function sameState(a: QuantizedLaunchState, b: QuantizedLaunchState): boolean {
  return (
    a.tempoBpm === b.tempoBpm &&
    a.enabled === b.enabled &&
    a.playingPeers.length === b.playingPeers.length &&
    a.playingPeers.every((id, i) => id === b.playingPeers[i])
  )
}

/**
 * useQuantizedLaunch — bind a {@link BeatTimeline} (the network-synced beat clock used
 * by Connect) to React. Surfaces the shared tempo, participation flag, and peer presence
 * reactively, and exposes the quantized-launch primitives so a "start in phase" button
 * can schedule the local transport on the next bar.
 *
 * Subscribes to the timeline's `onChange` / `onPeerTransport` seams through a per-timeline
 * FANOUT (a refcounted listener set): it captures any pre-existing app handler and forwards
 * to it, supports several consumers on the same timeline, and restores the original handler
 * only when the last consumer unmounts. All timing/quantization math stays in the clock
 * package; this hook only reflects and forwards.
 */
export function useQuantizedLaunch(beatTimeline: BeatTimeline): QuantizedLaunchController {
  const [state, setState] = React.useState<QuantizedLaunchState>(() => readState(beatTimeline))
  const stateRef = React.useRef(state)
  stateRef.current = state

  const sync = React.useCallback(() => {
    const next = readState(beatTimeline)
    if (!sameState(stateRef.current, next)) setState(next)
  }, [beatTimeline])

  React.useEffect(() => {
    const unsubscribe = subscribeBeatTimeline(
      beatTimeline,
      () => sync(),
      () => sync(),
    )
    sync()
    return unsubscribe
  }, [beatTimeline, sync])

  return React.useMemo<QuantizedLaunchController>(
    () => ({
      ...state,
      beatTimeline,
      launch: (quantum?: number) => beatTimeline.launch(quantum),
      quantizedLaunchBeat: (fromBeat?: number, quantum?: number) =>
        beatTimeline.quantizedLaunchBeat(fromBeat, quantum),
      setTempo: (bpm: number) => {
        beatTimeline.setTempo(bpm)
        sync()
      },
      setEnabled: (on: boolean) => {
        beatTimeline.setEnabled(on)
        sync()
      },
      announce: () => beatTimeline.announce(),
      beatNow: () => beatTimeline.beatNow(),
      phaseNow: (quantum?: number) => beatTimeline.phaseNow(quantum),
    }),
    [state, beatTimeline, sync],
  )
}
