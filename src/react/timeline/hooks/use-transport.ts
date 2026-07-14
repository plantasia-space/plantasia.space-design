import * as React from 'react'
import type { Transport } from 'entangled-worlds-orbiters-shared/clock'
import type { LoopSec, PlayState } from 'entangled-worlds-orbiters-shared/clock'

/**
 * The reactive slice of a Transport that a control surface (TransportBar, loop
 * toggle, rate selector) renders. Deliberately EXCLUDES the per-frame position —
 * that is `useBeat`'s job, so a TransportBar does not re-render 60×/s.
 */
export interface TransportState {
  playState: PlayState
  playing: boolean
  rate: number
  loop: LoopSec | null
}

export interface TransportController extends TransportState {
  play(): void
  pause(): void
  /** Flip play⇄pause. */
  toggle(): void
  seekSec(sec: number): void
  setRate(rate: number): void
  setLoopSec(loop: LoopSec | null): void
  /**
   * NON-reactive read of the live position — for imperative needs (e.g. a drag
   * that reads the current time on pointerdown). Components that render the
   * position every frame should use `useBeat`, not this.
   */
  getPositionSec(): number
  /** The underlying transport, escape hatch for advanced wiring (schedule, etc.). */
  transport: Transport
}

export interface UseTransportOptions {
  /**
   * Drive the clock: run a requestAnimationFrame loop that calls `transport.tick()`
   * each frame. The Transport is HEADLESS — it does not self-advance; exactly one
   * owner in the tree must pump it. Set this on a single mount (the reference app /
   * the studio root) and leave it false everywhere else, or the clock double-ticks.
   * Default false.
   */
  driveRaf?: boolean
}

function readState(t: Transport): TransportState {
  const s = t.snapshot()
  return { playState: s.playState, playing: s.playState === 'playing', rate: s.rate, loop: s.loop }
}

function sameState(a: TransportState, b: TransportState): boolean {
  return (
    a.playState === b.playState &&
    a.rate === b.rate &&
    (a.loop === b.loop ||
      (!!a.loop && !!b.loop && a.loop.startSec === b.loop.startSec && a.loop.endSec === b.loop.endSec))
  )
}

/**
 * useTransport — bind a headless {@link Transport} to React. Returns a controller
 * with the reactive control state ({@link TransportState}) plus stable action
 * callbacks. The state stays in sync both ways: actions write through to the
 * transport, and a per-tick snapshot diff also catches changes made elsewhere
 * (another control, the network sync layer) — without re-rendering on position.
 *
 * Optionally pump the clock with `{ driveRaf: true }` on exactly one mount.
 */
export function useTransport(transport: Transport, opts: UseTransportOptions = {}): TransportController {
  const { driveRaf = false } = opts
  const [state, setState] = React.useState<TransportState>(() => readState(transport))

  // Keep a ref so the rAF loop / subscription always sees the latest snapshot to diff.
  const stateRef = React.useRef(state)
  stateRef.current = state

  const sync = React.useCallback(() => {
    const next = readState(transport)
    if (!sameState(stateRef.current, next)) setState(next)
  }, [transport])

  // Subscribe to ticks: every frame the driver pumps, re-read the snapshot and
  // commit only when the control-relevant slice actually changed (cheap, no churn).
  React.useEffect(() => {
    const off = transport.onTick(() => sync())
    sync() // adopt the transport's current state on (re)bind
    return off
  }, [transport, sync])

  // Optionally own the frame pump. Guarded so two `driveRaf` mounts can't both run.
  React.useEffect(() => {
    if (!driveRaf) return
    let raf = 0
    const loop = () => {
      transport.tick()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [transport, driveRaf])

  return React.useMemo<TransportController>(
    () => ({
      ...state,
      transport,
      getPositionSec: () => transport.positionSec(),
      play: () => {
        transport.play()
        sync()
      },
      pause: () => {
        transport.pause()
        sync()
      },
      toggle: () => {
        if (transport.playing) transport.pause()
        else transport.play()
        sync()
      },
      seekSec: (sec: number) => {
        transport.seekSec(sec)
        sync()
      },
      setRate: (rate: number) => {
        transport.setRate(rate)
        sync()
      },
      setLoopSec: (loop: LoopSec | null) => {
        transport.setLoopSec(loop)
        sync()
      },
    }),
    [state, transport, sync],
  )
}
