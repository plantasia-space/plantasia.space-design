// Pure value logic for Multislider: a row of bars you draw across.

import { clamp, snapTo } from "./arrow-shared"

export interface BarScale {
  min: number
  max: number
  step?: number
}

/** Value for a height t ∈ [0, 1] (0 = the bottom / left end). */
export function barValue(t: number, { min, max, step }: BarScale): number {
  return clamp(snapTo(min + clamp(t, 0, 1) * (max - min), min, step), min, max)
}

/** Bar under a position t ∈ [0, 1] along the row. */
export const barIndex = (t: number, count: number) =>
  clamp(Math.floor(clamp(t, 0, 1) * count), 0, Math.max(0, count - 1))

/** Where a bipolar bar fills from: the middle of the range. */
export const bipolarOrigin = ({ min, max }: BarScale) => (min + max) / 2

/**
 * Paint the bars from (i0, v0) to (i1, v1), interpolating the values in between
 * so a fast sweep or a Shift-click line leaves no gaps. Returns a new array.
 */
export function paintBars(values: readonly number[], i0: number, v0: number, i1: number, v1: number, scale: BarScale): number[] {
  const out = values.slice()
  const span = i1 - i0
  const lo = Math.min(i0, i1)
  const hi = Math.max(i0, i1)
  for (let i = lo; i <= hi; i++) {
    if (i < 0 || i >= out.length) continue
    const t = span === 0 ? 1 : (i - i0) / span
    out[i] = clamp(snapTo(v0 + (v1 - v0) * t, scale.min, scale.step), scale.min, scale.max)
  }
  return out
}

export const sameValues = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((v, i) => v === b[i])
