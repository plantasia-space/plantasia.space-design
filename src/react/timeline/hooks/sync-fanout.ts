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
  wrapperChange: ChangeFn
  wrapperPeer: PeerFn
}

const fanouts = new WeakMap<BeatTimeline, Fanout>()

/** Subscribe `onChange` + `onPeer` to a timeline's fanout. Returns an idempotent unsubscribe. */
export function subscribeBeatTimeline(bt: BeatTimeline, onChange: ChangeFn, onPeer: PeerFn): () => void {
  let fan = fanouts.get(bt)
  if (!fan) {
    const changeListeners = new Set<ChangeFn>()
    const peerListeners = new Set<PeerFn>()
    const originalChange = bt.onChange
    const originalPeer = bt.onPeerTransport
    const created: Fanout = {
      originalChange,
      originalPeer,
      changeListeners,
      peerListeners,
      wrapperChange: () => {
        originalChange?.()
        changeListeners.forEach((l) => l())
      },
      wrapperPeer: (id, intent) => {
        originalPeer?.(id, intent)
        peerListeners.forEach((l) => l(id, intent))
      },
    }
    fan = created
    fanouts.set(bt, created)
    bt.onChange = created.wrapperChange
    bt.onPeerTransport = created.wrapperPeer
  }
  fan.changeListeners.add(onChange)
  fan.peerListeners.add(onPeer)
  return () => {
    const f = fanouts.get(bt)
    if (!f) return
    f.changeListeners.delete(onChange)
    f.peerListeners.delete(onPeer)
    if (f.changeListeners.size === 0 && f.peerListeners.size === 0) {
      // Restore only a field that still holds our wrapper: a handler the app set after we
      // subscribed is newer than the one we captured and must not be overwritten.
      if (bt.onChange === f.wrapperChange) bt.onChange = f.originalChange
      if (bt.onPeerTransport === f.wrapperPeer) bt.onPeerTransport = f.originalPeer
      fanouts.delete(bt)
    }
  }
}
