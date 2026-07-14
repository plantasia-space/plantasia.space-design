// Pure time-formatting helpers for the timeline readouts. No React, no clock — just
// number → string. Kept separate so a consumer can import a formatter without pulling
// any component in.

/** Format seconds as `MM:SS.CS` (centiseconds), e.g. 14.2 → "00:14.20". */
export function formatTimecode(sec: number): string {
  const sign = sec < 0 ? '-' : ''
  // Work in integer centiseconds so float drift can't slip a digit (14.2 → 1420, not 1419).
  const totalCs = Math.round(Math.abs(sec) * 100)
  const cs = totalCs % 100
  const totalSec = Math.floor(totalCs / 100)
  const whole = totalSec % 60
  const m = Math.floor(totalSec / 60)
  return `${sign}${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

/** Format seconds as `MM:SS`, e.g. 52 → "00:52". */
export function formatClock(sec: number): string {
  const s = Math.max(0, sec)
  const m = Math.floor(s / 60)
  const whole = Math.floor(s % 60)
  return `${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}`
}

/**
 * Format a musical bar/beat as `bar.beat` (1-indexed). `beatInBar` may be fractional
 * (the live position is continuous) — it's floored to the whole beat so the readout
 * stays a clean two-number compass (e.g. 2.5833… → "3", not "3.5833333"). For sub-beat
 * precision use a dedicated tick readout.
 */
export function formatBarBeat(bar: number, beatInBar: number): string {
  const beat = Number.isFinite(beatInBar) ? Math.floor(beatInBar) : 0
  return `${Math.floor(bar) + 1}.${beat + 1}`
}
