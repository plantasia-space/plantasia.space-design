// ─────────────────────────────────────────────────────────────────────────────
// peaks.ts — pure peak-array helpers for the Waveform: max-pool decimation and a small
// precomputed multi-level zoom pyramid. No React, no DOM — unit-tested offline.
//
// Why this exists: the orbiter audio face used to lean on Peaks.js, which auto-generates ~24
// zoom levels and decimates for you. The kit Waveform renders a peaks array directly; to stand
// in for Peaks on long audio it needs (a) cheap down-sampling so it never draws more points than
// pixels, and (b) a handful of pre-decimated levels so a zoomable view can pick one near its
// width instead of re-decimating the full array on every zoom tick. That's all this is.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Down-sample a peaks array to `targetCount` columns by max-pooling each bin. Max (not average)
 * is the standard for waveform overviews — it preserves transient peaks instead of smearing them.
 * Returns the input array BY REFERENCE when it is already ≤ `targetCount` (never up-samples, never
 * copies) — treat the result as read-only.
 */
export function decimatePeaks(peaks: number[], targetCount: number): number[] {
  const n = peaks.length
  if (n === 0 || targetCount < 1 || targetCount >= n) return peaks
  const out = new Array<number>(targetCount)
  for (let i = 0; i < targetCount; i++) {
    const start = Math.floor((i * n) / targetCount)
    const end = Math.max(start + 1, Math.floor(((i + 1) * n) / targetCount))
    let max = 0
    for (let j = start; j < end && j < n; j++) {
      const v = peaks[j]
      if (v > max) max = v
    }
    out[i] = max
  }
  return out
}

/**
 * The subset of the audiowaveform / Peaks.js v2 waveform-data JSON this kit reads: interleaved
 * signed min/max pairs. The orbiter (and any app dropping Peaks.js) already has a file in this
 * format — feed its `data` + `bits` here to get the normalized array the {@link Waveform} draws.
 */
export interface WaveformData {
  /** Sample resolution — 8-bit (`Int8`, ±128) or 16-bit (`Int16`, ±32768). Defaults to 8. */
  bits?: number
  /** Interleaved `[min, max, min, max, …]` signed amplitudes, two per pixel column. */
  data: number[]
}

/**
 * Convert audiowaveform / Peaks.js v2 waveform data (interleaved signed min/max pairs) to the
 * normalized [0,1] amplitudes the {@link Waveform} draws — one per column, taking the louder of
 * |min|,|max|. This is the bridge that lets the kit render the exact data Peaks.js used, so the
 * orbiter face can drop Peaks without recomputing anything.
 */
export function peaksFromWaveformData({ data, bits = 8 }: WaveformData): number[] {
  const full = bits >= 16 ? 32768 : 128
  const n = Math.floor(data.length / 2)
  const out = new Array<number>(n)
  for (let i = 0; i < n; i++) {
    const lo = Math.abs(data[2 * i] ?? 0)
    const hi = Math.abs(data[2 * i + 1] ?? 0)
    out[i] = Math.min(1, Math.max(lo, hi) / full)
  }
  return out
}

/** A pyramid of pre-decimated peak arrays, finest (full) first → coarsest last. */
export interface PeakLevels {
  levels: number[][]
}

export interface BuildPeakLevelsOptions {
  /** How many levels to build, counting the full array (default 5). */
  count?: number
  /** How much coarser each level is than the full array, geometrically (default ×4). */
  factor?: number
  /** Stop building once a level would have fewer than this many columns (default 16). */
  minCols?: number
}

/**
 * Pre-compute a small pyramid of decimated peak arrays so a zoomable waveform can pick a level
 * near its pixel width instead of re-decimating the full array on every zoom tick. Each level is
 * decimated from the original (not cascaded) for accuracy. Stops early once the next level would
 * fall below `minCols`. With the defaults a 8 192-sample source yields ≈ [8192, 2048, 512, 128, 32].
 */
export function buildPeakLevels(peaks: number[], options: BuildPeakLevelsOptions = {}): PeakLevels {
  const { count = 5, factor = 4, minCols = 16 } = options
  const levels: number[][] = [peaks]
  for (let i = 1; i < count; i++) {
    const len = Math.floor(peaks.length / Math.pow(factor, i))
    if (len < minCols) break
    levels.push(decimatePeaks(peaks, len))
  }
  return { levels }
}

/**
 * Pick the coarsest pre-computed level that still has at least `targetCols` points, so the
 * waveform keeps ≥1 point per pixel without drawing more than it must. Falls back to the finest
 * (full) level when even that is shorter than the target (the renderer then stretches it).
 */
export function selectPeakLevel(levels: PeakLevels, targetCols: number): number[] {
  const ls = levels.levels
  if (ls.length === 0) return []
  for (let i = ls.length - 1; i >= 0; i--) {
    if (ls[i].length >= targetCols) return ls[i]
  }
  return ls[0]
}
