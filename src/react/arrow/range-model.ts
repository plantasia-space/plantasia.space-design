// Pure value logic for ArrowRange: an axis mapping of three points — min,
// equilibrium, max — that may sit in any order.

import { clamp, snapTo } from "./arrow-shared"

export interface RangeValue {
  min: number
  eq: number
  max: number
}

export interface RangeBounds {
  lo: number
  hi: number
  step?: number
  /** The track is logarithmic (lo > 0): equal travel multiplies the value by the same ratio. */
  log?: boolean
}

const isLog = ({ lo, hi, log }: RangeBounds) => !!log && lo > 0 && hi > lo

/** "inverse" when min sits above max, "fold" when equilibrium falls outside min–max. */
export function rangeTag(v: RangeValue): "inverse" | "fold" | null {
  if (v.eq < Math.min(v.min, v.max) || v.eq > Math.max(v.min, v.max)) return "fold"
  if (v.min > v.max) return "inverse"
  return null
}

/** Value at a track position t ∈ [0, 1], clamped and snapped. */
export function valueAt(t: number, b: RangeBounds): number {
  const { lo, hi, step } = b
  const raw = isLog(b) ? lo * Math.pow(hi / lo, clamp(t, 0, 1)) : lo + clamp(t, 0, 1) * (hi - lo)
  return clamp(snapTo(raw, lo, step), lo, hi)
}

/** Track position of a value, 0…1. */
export const positionOf = (v: number, b: RangeBounds) => {
  const { lo, hi } = b
  if (hi === lo) return 0
  return isLog(b) ? clamp(Math.log(Math.max(v, lo) / lo) / Math.log(hi / lo), 0, 1) : clamp((v - lo) / (hi - lo), 0, 1)
}

/**
 * Draw a range: where the press started becomes min, where the pointer is now
 * becomes max (so drawing backwards gives an inverse mapping). Equilibrium keeps
 * its proportional place between the two.
 */
export function drawRange(t0: number, t1: number, prev: RangeValue, b: RangeBounds): RangeValue {
  const a = valueAt(t0, b)
  const z = valueAt(t1, b)
  const ratio = prev.max !== prev.min ? (prev.eq - prev.min) / (prev.max - prev.min) : 0.5
  return { min: a, max: z, eq: clamp(snapTo(a + ratio * (z - a), b.lo, b.step), b.lo, b.hi) }
}

/**
 * Move the whole mapping by `delta` (value units; on a log track, `delta / (hi − lo)` of the track's
 * travel, so every point keeps its ratio to the others); it stops at the bounds.
 */
export function shiftRange(start: RangeValue, delta: number, b: RangeBounds): RangeValue {
  if (isLog(b)) {
    const ps = [start.min, start.eq, start.max].map(v => positionOf(v, b))
    const dt = clamp(delta / (b.hi - b.lo), -Math.min(...ps), 1 - Math.max(...ps))
    const at = (v: number) => valueAt(positionOf(v, b) + dt, b)
    return { min: at(start.min), eq: at(start.eq), max: at(start.max) }
  }
  const low = Math.min(start.min, start.eq, start.max)
  const high = Math.max(start.min, start.eq, start.max)
  const d = clamp(snapTo(delta, 0, b.step), b.lo - low, b.hi - high)
  return { min: start.min + d, eq: start.eq + d, max: start.max + d }
}

/**
 * Expand (factor > 1) or shrink (< 1) min and max around equilibrium.
 * Each end clamps to the bounds on its own.
 */
export function scaleRange(start: RangeValue, factor: number, b: RangeBounds): RangeValue {
  const f = Math.max(0, factor)
  const at = (v: number) => clamp(snapTo(start.eq + (v - start.eq) * f, b.lo, b.step), b.lo, b.hi)
  return { min: at(start.min), eq: start.eq, max: at(start.max) }
}

export const sameRange = (a: RangeValue, b: RangeValue) =>
  a.min === b.min && a.eq === b.eq && a.max === b.max
