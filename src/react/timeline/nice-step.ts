// Space-based ("nice number") interval selection for the timeline rulers. The rulers position
// their labels through the shared viewport, so they re-space as you pan/zoom — but the label
// INTERVAL must also coarsen when zoomed out, or a long track floods the axis with an unreadable
// wall of labels. Given the current zoom (pixels per unit) and a target minimum gap between
// labels, pick the smallest "nice" step whose on-screen gap clears the target.
//
// Pure math, no React/DOM — kept importable on its own.

/** Comfortable minimum pixel gap between labeled ticks. Below this, labels crowd/overlap. */
export const DEFAULT_LABEL_GAP_PX = 72

/** Nice second intervals for a clock ruler: 1 → 2 → 5 → 10 → 15 → 30 → 1m → 2m → 5m → 10m → 15m → 30m → 1h. */
export const TIME_STEP_LADDER_SEC: readonly number[] = [
  1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600,
]

/** Nice beat intervals for a musical ruler: every beat → 2 → 1 bar (4) → 2 → 4 → 8 → 16 → 32 bars. */
export const BEAT_STEP_LADDER: readonly number[] = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512]

/**
 * Smallest ladder value ≥ `minStep`. If `minStep` runs past the ladder, keep multiplying the
 * largest rung by 10 until it covers it (so an hours-long track or an extreme zoom-out still
 * resolves to a finite, sensibly-round step rather than falling back to the densest rung).
 */
export function pickNiceStep(minStep: number, ladder: readonly number[]): number {
  const first = ladder[0]
  if (!(minStep > 0) || !Number.isFinite(minStep)) return first
  for (const step of ladder) {
    if (step >= minStep) return step
  }
  let step = ladder[ladder.length - 1]
  while (step < minStep) step *= 10
  return step
}

/**
 * Choose a labeling step from a ladder so labels sit at least `targetGapPx` apart at the current
 * zoom. `unitPx` is the on-screen size of ONE ladder unit (px per second for the clock ruler, px
 * per beat for the musical ruler). Falls back to the densest rung when the zoom is unknown.
 */
export function chooseLabelStep(
  unitPx: number,
  ladder: readonly number[],
  targetGapPx: number = DEFAULT_LABEL_GAP_PX,
): number {
  if (!(unitPx > 0) || !Number.isFinite(unitPx)) return ladder[0]
  return pickNiceStep(targetGapPx / unitPx, ladder)
}
