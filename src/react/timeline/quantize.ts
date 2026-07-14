// Musical quantize grid — the canonical, framework-free grid model shared by the timeline
// kit (edit SNAP + GRID dropdown) and the headless clock's launch-quantize. A grid
// resolves to a step in BEATS (quarter-beats), matching the shared clock's launch grid
// (setLaunchGridBeats); `null` means "no quantize". Bar steps depend on the bar length;
// note steps are absolute (a quarter note = 1 beat).

/** Stable ids for the Ableton-style launch/snap grid. `T` = triplet. `auto` = zoom-adaptive
 *  snap: no fixed step — the app picks the resolution from the current zoom (snap surfaces only,
 *  not launch-quantize). */
export type QuantizeGridId =
  | 'auto'
  | 'none'
  | '8bar'
  | '4bar'
  | '2bar'
  | '1bar'
  | '1/2'
  | '1/2T'
  | '1/4'
  | '1/4T'
  | '1/8'
  | '1/8T'
  | '1/16'
  | '1/16T'
  | '1/32'

export interface QuantizePreset {
  id: QuantizeGridId
  label: string
  /** Bars per step (bar-relative grids); resolved against the bar length at use. */
  bars?: number
  /** Step in beats for note-value grids (quarter note = 1 beat); absolute. */
  noteBeats?: number
}

/** The grid options, in Ableton's order (coarse → fine). */
export const QUANTIZE_PRESETS: QuantizePreset[] = [
  { id: 'none', label: 'None' },
  { id: '8bar', label: '8 Bars', bars: 8 },
  { id: '4bar', label: '4 Bars', bars: 4 },
  { id: '2bar', label: '2 Bars', bars: 2 },
  { id: '1bar', label: '1 Bar', bars: 1 },
  { id: '1/2', label: '1/2', noteBeats: 2 },
  { id: '1/2T', label: '1/2T', noteBeats: 2 * (2 / 3) },
  { id: '1/4', label: '1/4', noteBeats: 1 },
  { id: '1/4T', label: '1/4T', noteBeats: 2 / 3 },
  { id: '1/8', label: '1/8', noteBeats: 0.5 },
  { id: '1/8T', label: '1/8T', noteBeats: 1 / 3 },
  { id: '1/16', label: '1/16', noteBeats: 0.25 },
  { id: '1/16T', label: '1/16T', noteBeats: 1 / 6 },
  { id: '1/32', label: '1/32', noteBeats: 0.125 },
]

/**
 * The zoom-adaptive snap option. Its step is NOT fixed — the app resolves it from the current
 * zoom (see `quantizeStepBeats`, which returns null for it, like `none`). Kept OUT of
 * {@link QUANTIZE_PRESETS} so launch-quantize (a fixed real-time trigger grid) never lists it.
 */
export const AUTO_PRESET: QuantizePreset = { id: 'auto', label: 'Auto' }

/**
 * The EDIT-SNAP grid vocabulary: adaptive Auto first, then the fixed grids. Pass this as the
 * `presets` of a {@link QuantizeMenu}/QuantizeSelect on a snap surface. Launch-quantize keeps
 * using {@link QUANTIZE_PRESETS} (no Auto) so the two concepts stay distinct.
 */
export const SNAP_PRESETS: QuantizePreset[] = [AUTO_PRESET, ...QUANTIZE_PRESETS]

const BY_ID = new Map(QUANTIZE_PRESETS.map((p) => [p.id, p]))

/**
 * The grid step in beats for a grid id, given the bar length (`barBeats` = beats per bar,
 * e.g. 4 in 4/4 — get it from `projection.barBeatToBeats(1, 0)`). Returns `null` for `none`
 * (snap off) AND for `auto` (adaptive — the app resolves the step from zoom); the caller
 * distinguishes the two by the id, since they mean opposite things (auto snaps, none doesn't).
 *
 * NOTE: triplet steps are irrational in beats (1/4T = 2/3, 1/8T = 1/3, …), so the returned
 * value can be a non-terminating float. It's a continuous grid STEP for `round(x/step)*step`
 * snapping (which tolerates that) — do NOT use it as an exact key or in `=== expectedBeats`
 * equality; compare with an epsilon if you must.
 */
export function quantizeStepBeats(id: QuantizeGridId, barBeats: number): number | null {
  const preset = BY_ID.get(id)
  if (!preset) return null
  if (preset.bars != null) return preset.bars * barBeats
  return preset.noteBeats ?? null
}
