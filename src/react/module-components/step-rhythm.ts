// A row of steps as a rhythm: the Euclid spread and the Mutate nudge, shared by every sequencer here
// (the Drum sequencer's voices, the Step sequencer's On row). Pure.

/** `hits` onsets spread as evenly as they go over `steps`, turned later by `rotate`. */
export function euclidRhythm(hits: number, steps: number, rotate: number): boolean[] {
  const out: boolean[] = []
  for (let i = 0; i < steps; i += 1) {
    const j = (((i - rotate) % steps) + steps) % steps
    out.push(hits > 0 && (j * hits) % steps < hits)
  }
  return out
}

/** How often Mutate moves an onset a step either way, and how often an empty step gains one, at amount 1. */
export const MUTATE_MOVE_ODDS = 0.4
export const MUTATE_ADD_ODDS = 0.06

/**
 * A row of onsets nudged: each moves a step either way at odds 0.4 × amount (when that step is free,
 * round the row's end), and an empty step gains one at odds 0.06 × amount. An edit made once: the
 * result is data, so `random` needs no seed.
 */
export function mutateOnsets(on: readonly boolean[], amount: number, random: () => number = Math.random): boolean[] {
  const steps = on.length
  const cells = [...on]
  for (let i = 0; i < steps; i += 1) {
    if (cells[i] && random() < amount * MUTATE_MOVE_ODDS) {
      const j = (i + (random() < 0.5 ? -1 : 1) + steps) % steps
      if (!cells[j]) {
        cells[j] = true
        cells[i] = false
      }
    } else if (!cells[i] && random() < amount * MUTATE_ADD_ODDS) {
      cells[i] = true
    }
  }
  return cells
}
