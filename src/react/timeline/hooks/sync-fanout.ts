import type { BeatTimeline, PeerIntent } from 'entangled-worlds-orbiters-shared/clock/sync'

// Per-BeatTimeline fanout for the single-slot `onChange` / `onPeerTransport` callbacks.
//
// Several `useQuantizedLaunch` consumers can bind the SAME timeline, so we can't chain by
// capturing+restoring the field per effect (unmounting one would drop another's wrapper).
// Instead we install ONE wrapper per timeline that fans out to a listener set, capturing any
// pre-existing app handler as the "original" and forwarding to it. The wrapper is removed and
// the original restored only when the LAST listener unsubscribes. Framework-free + unit-tested
// (test/timeline.test.ts) — the React hook is a thin caller.

type ChangeFn = () => void
type PeerFn = (id: string, intent: PeerIntent) => void

interface Fanout {
  originalChange: BeatTimeline['onChange']
  originalPeer: BeatTimeline['onPeerTransport']
  changeListeners: Set<ChangeFn>
  peerListeners: Set<PeerFn>
}

const fanouts = new WeakMap<BeatTimeline, Fanout>()

/** Subscribe `onChange` + `onPeer` to a timeline's fanout. Returns an idempotent unsubscribe. */
export function subscribeBeatTimeline(bt: BeatTimeline, onChange: ChangeFn, onPeer: PeerFn): () => void {
  let fan = fanouts.get(bt)
  if (!fan) {
    fan = {
      originalChange: bt.onChange,
      originalPeer: bt.onPeerTransport,
      changeListeners: new Set(),
      peerListeners: new Set(),
    }
    fanouts.set(bt, fan)
    bt.onChange = () => {
      fan!.originalChange?.()
      fan!.changeListeners.forEach((l) => l())
    }
    bt.onPeerTransport = (id, intent) => {
      fan!.originalPeer?.(id, intent)
      fan!.peerListeners.forEach((l) => l(id, intent))
    }
  }
  fan.changeListeners.add(onChange)
  fan.peerListeners.add(onPeer)
  return () => {
    const f = fanouts.get(bt)
    if (!f) return
    f.changeListeners.delete(onChange)
    f.peerListeners.delete(onPeer)
    if (f.changeListeners.size === 0 && f.peerListeners.size === 0) {
      bt.onChange = f.originalChange
      bt.onPeerTransport = f.originalPeer
      fanouts.delete(bt)
    }
  }
}
