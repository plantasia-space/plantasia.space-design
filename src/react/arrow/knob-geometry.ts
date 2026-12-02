// Pure geometry for the Knob: value ⇄ ratio curves, sweep angles and step dots.
// Angles here are CLOCK degrees — 0 = 12 o'clock, growing clockwise — so zero at
// 6 o'clock is 180°. The canvas converts with `clockToCanvas`.

/** Above this many positions a stepped knob still snaps but draws no dots. */
export const MAX_STEP_DOTS = 32

export interface KnobCurve {
  min: number
  max: number
  /** Legacy logarithmic mapping. Wins over `exponent` when set. */
  log?: boolean
  /** 1 = linear; > 1 spends more of the turn on low values; < 1 on high ones. */
  exponent?: number
  /**
   * A symmetric-log taper about 0 with this knee, in value units: fine within the knee, coarse
   * towards the ends, `v = sign(t)·knee·(e^|t| − 1)` along the turn. On a range across 0 (a shift of
   * ±5 kHz) 0 sits where it falls, the middle for a symmetric one; on a range from 0 (a spread) it is
   * one-sided. Wins over `log` and `exponent`.
   */
  knee?: number
}

const kneeT = (v: number, knee: number) => Math.sign(v) * Math.log1p(Math.abs(v) / knee)
// Within a hair of the centre it is exactly 0: the turn's middle reads 0, never a float residue.
const kneeV = (t: number, knee: number) => (Math.abs(t) < 1e-9 ? 0 : Math.sign(t) * knee * Math.expm1(Math.abs(t)))

export function knobRatio(v: number, { min, max, log, exponent = 1, knee }: KnobCurve): number {
  if (knee && knee > 0) {
    const lo = kneeT(min, knee)
    const hi = kneeT(max, knee)
    return hi > lo ? Math.max(0, Math.min(1, (kneeT(Math.max(min, Math.min(max, v)), knee) - lo) / (hi - lo))) : 0
  }
  if (log) {
    const lo = Math.max(min, Number.EPSILON)
    const hi = Math.max(max, lo + Number.EPSILON)
    return Math.log(Math.max(v, lo) / lo) / Math.log(hi / lo)
  }
  if (max === min) return 0
  const t = Math.max(0, Math.min(1, (v - min) / (max - min)))
  return exponent > 0 && exponent !== 1 ? Math.pow(t, 1 / exponent) : t
}

export function knobValue(r: number, { min, max, log, exponent = 1, knee }: KnobCurve): number {
  const rr = Math.max(0, Math.min(1, r))
  if (knee && knee > 0) {
    const lo = kneeT(min, knee)
    return Math.max(min, Math.min(max, kneeV(lo + rr * (kneeT(max, knee) - lo), knee)))
  }
  if (log) {
    const lo = Math.max(min, Number.EPSILON)
    const hi = Math.max(max, lo + Number.EPSILON)
    return lo * Math.pow(hi / lo, rr)
  }
  const t = exponent > 0 && exponent !== 1 ? Math.pow(rr, exponent) : rr
  return min + t * (max - min)
}

/** Clamp a sweep to (0, 360]. */
export const normSweep = (sweep: number | undefined) =>
  Math.max(1, Math.min(360, sweep ?? 360))

/** Clock angle where the usable arc starts: the gap stays centred on 6 o'clock. */
export const sweepStart = (sweep: number) => 180 + (360 - normSweep(sweep)) / 2

/**
 * The value a knob's fill starts from: `min` for a start origin. A centre origin sits on
 * `originValue` when given, on 0 when the range crosses it (Trim −24…+12 dB fills from 0 dB),
 * and on the middle otherwise.
 */
export function knobOrigin(
  { min, max, origin = "start", originValue }: { min: number; max: number; origin?: "start" | "center"; originValue?: number },
): number {
  if (origin !== "center") return min
  if (originValue !== undefined && Number.isFinite(originValue)) return Math.max(min, Math.min(max, originValue))
  return min < 0 && max > 0 ? 0 : (min + max) / 2
}

export interface KnobArc {
  /** Clock angle of the needle. */
  needle: number
  /** Fill wedge from → to (clock degrees, from ≤ to). Equal when nothing is filled. */
  fillFrom: number
  fillTo: number
}

/** `originRatio`: where a centre origin sits along the travel (0.5, the middle, by default). */
export function knobArc(ratio: number, sweep: number, origin: "start" | "center" = "start", originRatio = 0.5): KnobArc {
  const s = normSweep(sweep)
  const start = sweepStart(s)
  const needle = start + Math.max(0, Math.min(1, ratio)) * s
  const from = origin === "center" ? start + Math.max(0, Math.min(1, originRatio)) * s : start
  return { needle, fillFrom: Math.min(from, needle), fillTo: Math.max(from, needle) }
}

/** Ratio for an absolute pointer angle (clock degrees); the gap snaps to the nearer end. */
export function ratioFromClockAngle(deg: number, sweep: number): number {
  const s = normSweep(sweep)
  let rel = (((deg - sweepStart(s)) % 360) + 360) % 360
  if (rel > s) rel = rel - s < (360 - s) / 2 ? s : 0
  return rel / s
}

export interface StepDot {
  /** Clock angle of the dot. */
  angle: number
  lit: boolean
}

/**
 * One dot per step position, lit up to the value (from the centre for a
 * centre-origin knob). On a full turn the last position shares the first dot.
 * Empty when there are too many positions to draw.
 */
export function knobStepDots(
  value: number,
  { min, max, step, sweep, origin = "start", originValue, maxDots = MAX_STEP_DOTS }: {
    min: number; max: number; step: number; sweep: number; origin?: "start" | "center"; originValue?: number
    /** The most positions drawn (default 32). */
    maxDots?: number
  },
): StepDot[] {
  if (!step || step <= 0 || max <= min) return []
  const n = Math.round((max - min) / step)
  if (n < 1 || n > maxDots) return []
  const s = normSweep(sweep)
  const start = sweepStart(s)
  const last = s >= 360 ? n - 1 : n
  const mid = knobOrigin({ min, max, origin, originValue })
  const eps = step / 1000
  const dots: StepDot[] = []
  for (let k = 0; k <= last; k++) {
    const v = min + k * step
    const lit = origin === "center"
      ? (value >= mid ? v >= mid - eps && v <= value + eps : v <= mid + eps && v >= value - eps)
      : v <= value + eps
    dots.push({ angle: start + (k / n) * s, lit })
  }
  return dots
}

/**
 * Snap a value to the origin when it sits inside the detent: `detent` is a
 * fraction of the distance from the origin to the end of travel on that side.
 */
export function snapToDetent(
  v: number,
  { min, max, origin = "start", originValue, detent = 0 }: {
    min: number; max: number; origin?: "start" | "center"; originValue?: number; detent?: number
  },
): number {
  if (!(detent > 0) || max <= min) return v
  const o = knobOrigin({ min, max, origin, originValue })
  const reach = v >= o ? max - o : o - min
  return reach > 0 && Math.abs(v - o) / reach <= detent ? o : v
}

/** Clock degrees → canvas radians (canvas 0 = 3 o'clock). */
export const clockToCanvas = (deg: number) => ((deg - 90) * Math.PI) / 180

/**
 * Snap a value to the nearest mark within the detent: `detent` × half the range on either side of
 * it, the same zone for every mark. Unchanged with no detent or no mark in reach.
 */
export function snapToMarks(
  v: number,
  { min, max, marks, detent = 0 }: { min: number; max: number; marks?: readonly number[] | null; detent?: number },
): number {
  if (!(detent > 0) || !marks?.length || max <= min) return v
  const zone = markZone({ min, max, detent })
  let best = v
  let gap = zone
  for (const m of marks) {
    const d = Math.abs(v - m)
    if (d <= gap) {
      best = m
      gap = d
    }
  }
  return best
}

/**
 * The detent and the marks measured along the turn, for a knee taper: in value units 2 % of ±5 kHz
 * would swallow the whole fine zone around 0. A value within `detent` of the travel from the origin
 * to that end lands on the origin; else within `detent` × half the turn of a mark, on the mark.
 * Returns the value itself when nothing holds it.
 */
export function snapOnTurn(
  v: number,
  curve: KnobCurve,
  { origin = "start", originValue, detent = 0, marks }: {
    origin?: "start" | "center"; originValue?: number; detent?: number; marks?: readonly number[] | null
  },
): number {
  if (!(detent > 0) || curve.max <= curve.min) return v
  // The value rules, run on the turn (0 … 1); what they land on maps back to the exact origin or mark.
  const r = knobRatio(v, curve)
  const o = knobOrigin({ min: curve.min, max: curve.max, origin, originValue })
  const ro = knobRatio(o, curve)
  const turn = { min: 0, max: 1, detent }
  const held = snapToMarks(snapToDetent(r, { ...turn, origin, originValue: ro }), { ...turn, marks: marks?.map((m) => knobRatio(m, curve)) })
  if (held === r) return v
  if (held === ro) return o
  return marks?.find((m) => knobRatio(m, curve) === held) ?? v
}

/** How far from a mark a value snaps to it, in value units. */
export const markZone = ({ min, max, detent = 0 }: { min: number; max: number; detent?: number }) => (detent * (max - min)) / 2
