// BroadcastChannelRelay — a real cross-tab relay implementing the published, LEADERLESS
// `RelaySeam` that `BeatTimeline` consumes (entangled-worlds-orbiters-shared/clock/sync). A
// layer-2 seam of the timeline kit, local two-client transport.
//
// This is intentionally NOT the prototype's old authority `SessionSync` relay (transport/snapshot/
// term-seq) — the roadmap's grooming pass superseded that authority model with the leaderless beat
// timeline. So this relay only moves the three `beat:*` messages and provides the shared session
// clock; BeatTimeline owns hello/timeline/transport semantics.
//
// The shared-session-clock trick: on ONE machine every tab's `Date.now()` reads the same wall clock,
// so `serverNowMs() = Date.now()` is the authoritative session time and each node's offset ≈ 0
// (upMs = downMs = 0). That exercises the exact same code path a real cross-machine Connect relay
// would — where `serverNowMs` comes from the server stamp and up/down latency is measured. Swap this
// for a Connect adapter to go cross-machine; the BeatTimeline above is unchanged.

import type { RelaySeam, RelayNode, SyncMessage } from 'entangled-worlds-orbiters-shared/clock/sync'

interface WireEnvelope {
  msg: SyncMessage
  fromId: string
  toId: string | null
}

export class BroadcastChannelRelay implements RelaySeam {
  readonly sessionEpochMs: number
  // Same machine ⇒ no network leg ⇒ zero up/down latency and the offset estimate collapses to ≈0.
  readonly upMs = 0
  readonly downMs = 0

  private readonly channel: BroadcastChannel
  private readonly nodes = new Map<string, RelayNode>()

  constructor(channelName: string, sessionEpochMs: number) {
    this.sessionEpochMs = sessionEpochMs
    this.channel = new BroadcastChannel(channelName)
    this.channel.onmessage = (ev: MessageEvent<WireEnvelope>) => this._deliver(ev.data)
  }

  /** The shared session clock (absolute wall ms) — same machine ⇒ shared across tabs ⇒ offset ≈ 0. */
  serverNowMs(): number {
    return Date.now()
  }

  register(node: RelayNode): void {
    this.nodes.set(node.id, node)
  }

  unregister(id: string): void {
    this.nodes.delete(id)
  }

  /** Publish a beat message. `toId` (if set) targets one recipient. BroadcastChannel never echoes. */
  send(fromId: string, msg: SyncMessage, toId: string | null = null): void {
    this.channel.postMessage({ msg, fromId, toId } satisfies WireEnvelope)
  }

  private _deliver(env: WireEnvelope): void {
    if (!env || !env.msg) return
    for (const [id, node] of this.nodes) {
      if (id === env.fromId) continue // be explicit even though BroadcastChannel doesn't echo
      if (env.toId && id !== env.toId) continue
      node.receive(env.msg)
    }
  }

  close(): void {
    try {
      this.channel.close()
    } catch {
      /* channel may already be closing */
    }
  }
}
