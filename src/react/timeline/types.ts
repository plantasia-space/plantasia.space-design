// ─────────────────────────────────────────────────────────────────────────────
// timeline family — public contract
//
// The `timeline` controls are the composable React Studio Timeline kit: a set of
// PRESENTATION-ONLY components + the four clock hooks that bind them to time. They
// render the two faces of one kit — the Entangled Worlds *Studio timeline* (grouped
// multi-track scene editor) and the *Orbiter panel* (full-bleed transport + waveform
// loop) — out of the same primitives. A consumer imports only the pieces it uses.
//
// THE TIME CORE IS NOT HERE. All timing — the seconds-first Transport + look-ahead
// scheduler, the musical projection (bars/beats/tempo map), the network-synced beat
// timeline, and recorded/eased curves — lives in the published headless clock package
// `entangled-worlds-orbiters-shared` under its `./clock*` subpaths. This kit NEVER
// re-implements timing; it subscribes to it. Those subpaths are framework-free and,
// crucially, three-free — so importing the timeline drags in neither React-the-peer
// nor three.js (the peer-dep guard).
//
// This file re-exports the clock's TYPE surface (type-only, no runtime) so a consumer
// gets one import site for the contract, and adds the view-layer types the components
// share. Import the clock CLASSES (Transport, MusicalProjection, BeatTimeline, …)
// straight from `entangled-worlds-orbiters-shared/clock*` — they are not re-exported
// as values, so the kit's barrel stays tree-shakeable.
// ─────────────────────────────────────────────────────────────────────────────

// ── clock type surface (re-exported for one-import convenience; type-only) ──────
export type {
  LoopSec,
  PlayState,
  EventSpec,
  TransportSnapshot,
  AnchoredState,
  TransportOptions,
  ClockBackend,
} from 'entangled-worlds-orbiters-shared/clock'

export type {
  TempoEntry,
  SignatureEntry,
  MusicalProjectionSpec,
  BarBeat,
  MusicalPosition,
} from 'entangled-worlds-orbiters-shared/clock/musical'

export type {
  LaunchResult,
  BeatTimelineState,
  PeerIntent,
} from 'entangled-worlds-orbiters-shared/clock/sync'

export type {
  Keyframe,
  TimeMode,
  CurveTrackSpec,
} from 'entangled-worlds-orbiters-shared/clock/curves'

// ── view-layer types (the px/seconds coordinate system the components share) ────

/**
 * The viewport's seconds⇄pixels mapping. A timeline's geometry is fully described
 * by `pxPerSec` (zoom) and `originSec` (the seconds value pinned to the lane's left
 * edge — pan/scroll). Every positioned piece (ruler, grid, playhead, clip, segment,
 * loop region) reads the same scale so they stay registered as zoom/pan change.
 */
export interface TimelineScale {
  /** Pixels per second — the zoom level. */
  pxPerSec: number
  /** The seconds value at the lane's left edge (x = 0). Pan/scroll offset. */
  originSec: number
  /** Total project length in seconds (for fit / ruler extent / segment clamps). */
  durationSec: number
}

/** The absolute `{left, width}` (in lane px) for a positioned span. */
export interface TimelineRect {
  /** Lane x-pixel of the span's start (honors zoom + pan). */
  left: number
  /** Span width in px, clamped to a minimum so zero/tiny spans stay grabbable. */
  width: number
}

/** A live, memoized scale plus the conversions every timeline child needs. */
export interface TimelineViewportValue extends TimelineScale {
  /** Lane x-pixel for a seconds value (honors zoom + pan). */
  secToPx: (sec: number) => number
  /** Seconds value for a lane x-pixel (inverse of secToPx). */
  pxToSec: (px: number) => number
  /** Width in px of a seconds-duration at the current zoom. */
  durToPx: (durSec: number) => number
  /**
   * The `{left, width}` for a `startSec`..`endSec` span — the one place the
   * span→pixel math lives. `width` is clamped to `minPx` (default
   * {@link TIMELINE_MIN_SPAN_PX}) so a near-zero span stays visible/grabbable.
   * Use this for every positioned block (clip, audio clip, segment, loop).
   */
  rectFor: (startSec: number, endSec: number, minPx?: number) => TimelineRect
}

/** Kind tag shared by the track-group headers and lane content. */
export type TrackKind = 'audio' | 'visual' | 'world' | 'capture' | 'custom'

/**
 * A positioned block/clip on a lane: `startSec`..`endSec` in project time. The kit
 * positions and renders it; selection/visibility/labels are app-owned props. This is
 * presentation only — drag/trim *decisions* (snapping, collision, persistence) live
 * app-side; the components emit intent via callbacks.
 */
export interface ClipSpec {
  id: string
  startSec: number
  endSec: number
  label?: string
  selected?: boolean
  hidden?: boolean
}
