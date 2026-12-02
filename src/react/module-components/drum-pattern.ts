/**
 * A drum sequencer's pattern and the edits its editor makes: pure, immutable, no clock.
 *
 * A pattern is beats; a beat is 1, 2, 4 or 8 bars of 16 steps and a sparse list of hits, sorted by
 * voice then step, one per cell. Every edit returns a new pattern (the host commits it as one value),
 * so undo is keeping the previous one.
 */

import { MUTATE_ADD_ODDS, MUTATE_MOVE_ODDS, euclidRhythm } from './step-rhythm'

/**
 * One hit: voice 0 … 31, step 0 … 127, velocity 1 … 127, chance 0 … 100 (%), ratchet 1 … 4,
 * offset −50 … 50 (% of a step), and its tune in semitones from the voice's note (−48 … 48; absent: 0),
 * which a hit played from Tunings and recorded carries.
 */
export type DrumHit = [voice: number, step: number, velocity: number, chance: number, ratchet: number, offset: number, tune?: number]

export type DrumBeatBars = 1 | 2 | 4 | 8

export type DrumBeat = {
  bars: DrumBeatBars
  hits: DrumHit[]
  /** The name its author gave it, at most {@link DRUM_BEAT_NAME_LENGTH} characters; absent, it reads "Beat 7". */
  name?: string
}

/** `beats[0]` is beat 1; a beat past the end is empty, one bar. */
export type DrumPattern = {
  v: 1
  beats: DrumBeat[]
}

export const DRUM_STEPS_PER_BAR = 16
export const DRUM_BEAT_BARS: readonly DrumBeatBars[] = [1, 2, 4, 8]
/** A pattern's hits, at most: an edit past it is refused. */
export const DRUM_MAX_HITS = 16384
/** A beat's name, at most. */
export const DRUM_BEAT_NAME_LENGTH = 12

const EMPTY_BEAT: DrumBeat = { bars: 1, hits: [] }
/** A hit's copy, at `voice` and `step`: the tune only when it has one. */
const copyHit = (h: DrumHit, voice = h[0], step = h[1]): DrumHit =>
  h[6] ? [voice, step, h[2], h[3], h[4], h[5], h[6]] : [voice, step, h[2], h[3], h[4], h[5]]
const byCell = (a: DrumHit, b: DrumHit) => a[0] - b[0] || a[1] - b[1]

/** Beat `beat` (0-based) of a pattern, or an empty one-bar beat. */
export function drumBeat(pattern: DrumPattern, beat: number): DrumBeat {
  return pattern.beats[beat] ?? EMPTY_BEAT
}

/** A beat's length in steps. */
export const drumBeatSteps = (beat: DrumBeat) => beat.bars * DRUM_STEPS_PER_BAR

/** How many hits a pattern holds. */
export const drumHitTotal = (pattern: DrumPattern) => pattern.beats.reduce((sum, beat) => sum + beat.hits.length, 0)

/** A voice's hits in a beat, by step. */
export function drumTrack(pattern: DrumPattern, beat: number, voice: number): Map<number, DrumHit> {
  const track = new Map<number, DrumHit>()
  for (const hit of drumBeat(pattern, beat).hits) if (hit[0] === voice) track.set(hit[1], hit)
  return track
}

/** The hit in a cell, or null. */
export function drumCell(pattern: DrumPattern, beat: number, voice: number, step: number): DrumHit | null {
  return drumBeat(pattern, beat).hits.find(hit => hit[0] === voice && hit[1] === step) ?? null
}

/** Beat `beat`'s name (0-based), or "" when it has none. */
export const drumBeatName = (pattern: DrumPattern, beat: number): string => pattern.beats[beat]?.name ?? ""

/** The pattern with beat `beat` replaced (the beats before it filled with empty ones); a beat keeps its name unless `next` brings one. */
function withBeat(pattern: DrumPattern, beat: number, next: DrumBeat): DrumPattern {
  const beats = pattern.beats.slice()
  while (beats.length < beat) beats.push({ bars: 1, hits: [] })
  const name = next.name ?? beats[beat]?.name
  beats[beat] = name ? { bars: next.bars, hits: next.hits, name } : { bars: next.bars, hits: next.hits }
  return { v: 1, beats }
}

/**
 * A whole beat replaced by a copy of `next`: its length, every voice's hits, and its name when it has
 * one (a paste carries it; an erase, which brings none, keeps the beat's own).
 */
export function withDrumBeat(pattern: DrumPattern, beat: number, next: DrumBeat): DrumPattern {
  return withBeat(pattern, beat, { bars: next.bars, hits: next.hits.map(h => copyHit(h)).sort(byCell), ...(next.name ? { name: next.name } : {}) })
}

/** A name as a beat keeps it: trimmed, cut to {@link DRUM_BEAT_NAME_LENGTH}, no space left at its end. */
export const drumBeatNameOf = (name: string): string => name.trim().slice(0, DRUM_BEAT_NAME_LENGTH).trim()

/** A beat named (trimmed, cut to {@link DRUM_BEAT_NAME_LENGTH}); an empty name takes it away. */
export function withDrumBeatName(pattern: DrumPattern, beat: number, name: string): DrumPattern {
  const current = drumBeat(pattern, beat)
  const next = drumBeatNameOf(name)
  const beats = pattern.beats.slice()
  while (beats.length < beat) beats.push({ bars: 1, hits: [] })
  beats[beat] = next ? { bars: current.bars, hits: current.hits, name: next } : { bars: current.bars, hits: current.hits }
  return { v: 1, beats }
}

/** One cell set (a hit) or cleared (null). */
export function withDrumCell(pattern: DrumPattern, beat: number, voice: number, step: number, hit: DrumHit | null): DrumPattern {
  const current = drumBeat(pattern, beat)
  const hits = current.hits.filter(h => !(h[0] === voice && h[1] === step))
  if (hit) hits.push(copyHit(hit, voice, step))
  return withBeat(pattern, beat, { bars: current.bars, hits: hits.sort(byCell) })
}

/** A voice's whole track in a beat replaced by `hits` (their voice is set to `voice`). */
export function withDrumTrack(pattern: DrumPattern, beat: number, voice: number, hits: readonly DrumHit[]): DrumPattern {
  const current = drumBeat(pattern, beat)
  const kept = current.hits.filter(h => h[0] !== voice)
  const own = hits.map(h => copyHit(h, voice))
  return withBeat(pattern, beat, { bars: current.bars, hits: [...kept, ...own].sort(byCell) })
}

/** A beat's length. Hits past a shorter one are kept (a longer one brings them back). */
export function withBeatBars(pattern: DrumPattern, beat: number, bars: DrumBeatBars): DrumPattern {
  return withBeat(pattern, beat, { bars, hits: drumBeat(pattern, beat).hits })
}

/** The Euclid spread, under the name the Drum sequencer has always used (`step-rhythm.ts`). */
export const drumEuclid = euclidRhythm

/** A Euclid rhythm in every bar of a beat of `bars` bars, at one velocity and chance. */
export function euclidTrack(
  voice: number,
  bars: number,
  { hits, rotate, chance, velocity }: { hits: number; rotate: number; chance: number; velocity: number },
): DrumHit[] {
  const onsets = drumEuclid(hits, DRUM_STEPS_PER_BAR, rotate)
  const out: DrumHit[] = []
  for (let bar = 0; bar < bars; bar += 1) {
    onsets.forEach((on, j) => {
      if (on) out.push([voice, bar * DRUM_STEPS_PER_BAR + j, velocity, chance, 1, 0])
    })
  }
  return out
}

/**
 * A track nudged: each hit moves a step either way at odds 0.4 × amount (when that cell is free),
 * and empty cells gain a ghost note at odds 0.06 × amount (velocity 70 … 119). An edit made once:
 * the result is data, so `random` needs no seed.
 */
export function mutateTrack(track: ReadonlyMap<number, DrumHit>, steps: number, amount: number, random: () => number = Math.random): DrumHit[] {
  const cells: (DrumHit | null)[] = Array.from({ length: steps }, (_, i) => track.get(i) ?? null)
  for (let i = 0; i < steps; i += 1) {
    const hit = cells[i]
    if (hit && random() < amount * MUTATE_MOVE_ODDS) {
      const j = (i + (random() < 0.5 ? -1 : 1) + steps) % steps
      if (!cells[j]) {
        cells[j] = copyHit(hit, hit[0], j)
        cells[i] = null
      }
    } else if (!hit && random() < amount * MUTATE_ADD_ODDS) {
      cells[i] = [0, i, 70 + Math.floor(random() * 50), 100, 1, 0]
    }
  }
  // Hits past the beat's length stay as they were.
  const beyond = [...track.values()].filter(h => h[1] >= steps)
  return [...cells.filter((h): h is DrumHit => !!h), ...beyond]
}
