// Pure geometry for Envelope (ADSR). Every stage has its own fixed share of the
// width and its own time scale, so dragging one point never moves the others.
// Attack, decay and release can each be bent on their own: a segment is a
// quadratic Bézier whose control point slides from the straight line's middle
// toward a corner of its box. A positive bend is fast at the start (attack bows
// up, decay and release bow down), a negative one slow. `curveShape` is that
// quadratic in time: the panel's envelope and the engines (ps_synth.lib) use it.

import { clamp } from "../arrow/arrow-shared"

export interface EnvelopeValue {
  /** ms */
  attack: number
  /** ms */
  decay: number
  /** level 0…1 */
  sustain: number
  /** ms */
  release: number
  /** Bend of the attack segment, −1…1: 0 straight, > 0 fast at the start, < 0 slow. */
  attackCurve?: number
  /** Bend of the decay segment, −1…1. */
  decayCurve?: number
  /** Bend of the release segment, −1…1. */
  releaseCurve?: number
}

export interface EnvelopeScale {
  maxAttack: number
  maxDecay: number
  maxRelease: number
}

/** The three segments that can be bent. Sustain is a level, so it stays flat. */
export type EnvelopeSegment = "attack" | "decay" | "release"
export const CURVE_KEY = { attack: "attackCurve", decay: "decayCurve", release: "releaseCurve" } as const

/**
 * Default bends when a segment has no curve of its own. 'exp' is the classic
 * analog shape: every segment fast at the start, so attack bows up (fast rise),
 * decay and release bow down (fast drop, long tail).
 */
export const CURVE_PRESETS: Record<"linear" | "exp", Record<EnvelopeSegment, number>> = {
  linear: { attack: 0, decay: 0, release: 0 },
  exp: { attack: 0.7, decay: 0.7, release: 0.7 },
}

/**
 * How far along its segment a stage is at `u` of its time (both 0…1), for bend
 * `c` (−1…1): the quadratic Bézier from (0, 0) to (1, 1) whose control point is
 * ((1 − c) / 2, (1 + c) / 2). 0 is a straight line, +1 √-fast at the start, −1
 * slow. Exact in time: the engines play this curve, the graphs draw it.
 */
export function curveShape(c: number, u: number): number {
  const k = clamp(c, -1, 1)
  const x = clamp(u, 0, 1)
  const den = 1 - k + Math.sqrt((1 - k) * (1 - k) + 4 * k * x)
  const t = den > 1e-9 ? (2 * x) / den : 0
  return (1 + k) * t - k * t * t
}

export function segmentCurve(v: EnvelopeValue, seg: EnvelopeSegment, preset: "linear" | "exp" = "linear"): number {
  return clamp(v[CURVE_KEY[seg]] ?? CURVE_PRESETS[preset][seg], -1, 1)
}

/** Share of the width each stage can use; sustain is a fixed-width plateau. */
export const STAGE_SHARE = { attack: 0.25, decay: 0.25, sustain: 0.2, release: 0.3 } as const

export interface EnvelopePoints {
  /** x of the peak (end of attack), 0…1 */
  ax: number
  /** x of the corner (end of decay / start of sustain) */
  dx: number
  /** x where sustain ends */
  sx: number
  /** x of the end of release */
  rx: number
  /** y of the sustain level, 0 = top */
  sy: number
}

export function envelopePoints(v: EnvelopeValue, s: EnvelopeScale): EnvelopePoints {
  const ax = (clamp(v.attack, 0, s.maxAttack) / s.maxAttack) * STAGE_SHARE.attack
  const dx = ax + (clamp(v.decay, 0, s.maxDecay) / s.maxDecay) * STAGE_SHARE.decay
  const sx = dx + STAGE_SHARE.sustain
  const rx = sx + (clamp(v.release, 0, s.maxRelease) / s.maxRelease) * STAGE_SHARE.release
  return { ax, dx, sx, rx, sy: 1 - clamp(v.sustain, 0, 1) }
}

export type Pt = { x: number; y: number }

/**
 * Control point for a segment from a to b with bend c: from the midpoint (a
 * straight line) toward the corner (a.x, b.y) as c → +1, where the segment
 * covers its whole change at once (fast), or (b.x, a.y) as c → −1 (slow).
 */
export function segmentControl(a: Pt, b: Pt, c: number): Pt {
  const k = clamp(c, -1, 1)
  return { x: a.x + (b.x - a.x) * ((1 - k) / 2), y: a.y + (b.y - a.y) * ((1 + k) / 2) }
}

export const bezierAt = (a: Pt, ctrl: Pt, b: Pt, t: number): Pt => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * ctrl.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * ctrl.y + t * t * b.y,
})

export interface EnvelopeSegmentGeometry {
  seg: EnvelopeSegment
  a: Pt
  b: Pt
  ctrl: Pt
  /** Point on the curve halfway along — where its curve handle sits. */
  mid: Pt
  curve: number
}

/** The three bendable segments in unit coordinates (0…1, y down). */
export function envelopeSegments(v: EnvelopeValue, s: EnvelopeScale, preset: "linear" | "exp" = "linear"): EnvelopeSegmentGeometry[] {
  const p = envelopePoints(v, s)
  const ends: Record<EnvelopeSegment, [Pt, Pt]> = {
    attack: [{ x: 0, y: 1 }, { x: p.ax, y: 0 }],
    decay: [{ x: p.ax, y: 0 }, { x: p.dx, y: p.sy }],
    release: [{ x: p.sx, y: p.sy }, { x: p.rx, y: 1 }],
  }
  return (["attack", "decay", "release"] as const).map(seg => {
    const [a, b] = ends[seg]
    const curve = segmentCurve(v, seg, preset)
    const ctrl = segmentControl(a, b, curve)
    return { seg, a, b, ctrl, mid: bezierAt(a, ctrl, b, 0.5), curve }
  })
}

export type EnvelopeHandle = "attack" | "decay" | "release"

/**
 * Apply a drag of (dx, dy) — fractions of the box, y growing downward — to one
 * handle, from the value at the start of the drag.
 */
export function dragEnvelope(start: EnvelopeValue, handle: EnvelopeHandle, dx: number, dy: number, s: EnvelopeScale): EnvelopeValue {
  if (handle === "attack") {
    return { ...start, attack: clamp(start.attack + (dx / STAGE_SHARE.attack) * s.maxAttack, 0, s.maxAttack) }
  }
  if (handle === "decay") {
    return {
      ...start,
      decay: clamp(start.decay + (dx / STAGE_SHARE.decay) * s.maxDecay, 0, s.maxDecay),
      sustain: clamp(start.sustain - dy, 0, 1),
    }
  }
  return { ...start, release: clamp(start.release + (dx / STAGE_SHARE.release) * s.maxRelease, 0, s.maxRelease) }
}

/** A quarter of the box height bends a segment all the way. */
export const CURVE_DRAG_GAIN = 4

/**
 * Bend one segment by a vertical drag of dy (fraction of the box, down
 * positive): dragging up bows it up, which is fast for the attack and slow for
 * decay and release. `startCurve` is the bend at drag start.
 */
export function dragCurve(start: EnvelopeValue, seg: EnvelopeSegment, startCurve: number, dy: number): EnvelopeValue {
  const towards = seg === "attack" ? -dy : dy
  const c = Math.round(clamp(startCurve + towards * CURVE_DRAG_GAIN, -1, 1) * 1000) / 1000
  return { ...start, [CURVE_KEY[seg]]: c }
}

/**
 * SVG path (in a W × H box) through the envelope, each segment with its own bend.
 */
export function envelopePath(v: EnvelopeValue, s: EnvelopeScale, W: number, H: number, preset: "linear" | "exp" = "linear"): string {
  const X = (x: number) => (x * W).toFixed(1)
  const Y = (y: number) => (y * H).toFixed(1)
  const [atk, dec, rel] = envelopeSegments(v, s, preset)
  const q = (g: EnvelopeSegmentGeometry) => ` Q${X(g.ctrl.x)} ${Y(g.ctrl.y)} ${X(g.b.x)} ${Y(g.b.y)}`
  return `M0 ${Y(1)}` + q(atk) + q(dec) + ` L${X(rel.a.x)} ${Y(rel.a.y)}` + q(rel)
}

/**
 * Where the playing-note dot sits: `held` ms after note-on, or `released` ms
 * after note-off (from the level reached at release). It follows each
 * segment's bend. Returns x (0…1) and the level (0…1), or null once the
 * release has finished.
 */
export function envelopeDot(
  v: EnvelopeValue,
  s: EnvelopeScale,
  phase: { held: number } | { released: number; fromLevel: number },
  preset: "linear" | "exp" = "linear",
): { x: number; level: number } | null {
  const [atk, dec, rel] = envelopeSegments(v, s, preset)
  // x moves evenly with time; the level follows the segment's bend, as the engine plays it.
  const on = (g: EnvelopeSegmentGeometry, k: number) => {
    const u = clamp(k, 0, 1)
    return { x: g.a.x + (g.b.x - g.a.x) * u, level: 1 - (g.a.y + (g.b.y - g.a.y) * curveShape(g.curve, u)) }
  }
  if ("held" in phase) {
    const t = phase.held
    if (t < v.attack) return on(atk, v.attack > 0 ? t / v.attack : 1)
    if (t < v.attack + v.decay) return on(dec, v.decay > 0 ? (t - v.attack) / v.decay : 1)
    return { x: dec.b.x, level: v.sustain }
  }
  if (phase.released >= v.release) return null
  const k = v.release > 0 ? phase.released / v.release : 1
  // The release starts from wherever the note was, so its shape is scaled to that level.
  return { x: on(rel, k).x, level: phase.fromLevel * (1 - curveShape(rel.curve, k)) }
}

/** "120 ms" under a second, "1.20 s" above. */
export const formatEnvelopeTime = (ms: number) =>
  ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`

/** "+40%" style readout for a bend; "straight" at 0. */
export const formatCurve = (c: number) =>
  Math.abs(c) < 0.005 ? "straight" : `${c > 0 ? "+" : "−"}${Math.round(Math.abs(c) * 100)}%`
