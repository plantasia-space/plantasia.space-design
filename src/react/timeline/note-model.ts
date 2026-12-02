// Piano roll note model — pure, framework-free helpers for a clip of notes in BEATS. The piano roll
// edits with them, and an app can run the same edits headless (an agent writing a clip). Nothing
// here knows about time in seconds, a transport or a sound.

import { isBlackKey, noteName } from '../note-name'

/** One note of a clip, in beats from the clip start. */
export interface ClipNote {
  id: string
  /** MIDI key, 0 … 127. */
  pitch: number
  /** Beats ≥ 0 from the clip start. */
  start: number
  /** Beats > 0. */
  length: number
  /** 1 … 127. */
  velocity: number
  /** Release velocity 0 … 127 (default 64). */
  release?: number
  /** The chance the note plays on a pass, 0 … 100 (default 100). */
  chance?: number
  /** Kept and drawn as an outline; never plays. */
  muted?: boolean
}

/** A clip's loop and extent, in beats. */
export interface ClipLoop {
  start: number
  length: number
}

/** The value a note lane shows. */
export type NoteLaneField = 'velocity' | 'release' | 'chance'

/** Why the notes changed (the piano roll passes it with every change). */
export type NotesChangeReason = 'add' | 'move' | 'length' | 'delete' | 'lane' | 'action'

/** The edit actions of the Edit group. */
export type NoteAction = 'up' | 'down' | 'quantize' | 'legato' | 'reverse' | 'invert' | 'x2' | 'half' | 'humanize'

/** Safety ceiling for a clip: 1 024 bars of 4/4. */
export const CLIP_MAX_BEATS = 4096
/** The shortest note a gesture or an action leaves. */
export const MIN_NOTE_BEATS = 1 / 16
export const DEFAULT_RELEASE = 64
export const DEFAULT_CHANCE = 100

export { isBlackKey, noteName }
export type { KeyName } from '../note-name'
export const clampPitch = (pitch: number): number => Math.max(0, Math.min(127, Math.round(pitch)))

/** "1.1.1" for beat 0: bar.beat.sixteenth, one-based, in 4/4 unless `beatsPerBar` says otherwise. */
export function barBeatSixteenth(beat: number, beatsPerBar = 4): string {
  const bar = Math.floor(beat / beatsPerBar + 1e-9)
  const inBar = beat - bar * beatsPerBar
  const b = Math.floor(inBar + 1e-9)
  const sixteenth = Math.floor((inBar - b) * 4 + 1e-6)
  return `${bar + 1}.${b + 1}.${sixteenth + 1}`
}

/** "1.0.0" for one bar: a length as bars.beats.sixteenths, zero-based. */
export function barsBeatsLength(beats: number, beatsPerBar = 4): string {
  const bars = Math.floor(beats / beatsPerBar + 1e-6)
  const rest = beats - bars * beatsPerBar
  const b = Math.floor(rest + 1e-6)
  return `${bars}.${b}.${Math.round((rest - b) * 4)}`
}

/** Snap a beat to `step` (null: no snap). */
export const snapBeat = (beat: number, step: number | null): number => (step ? Math.round(beat / step) * step : beat)

/** The value a lane shows for a note (its default when unset). */
export function laneValue(note: ClipNote, field: NoteLaneField): number {
  if (field === 'release') return note.release ?? DEFAULT_RELEASE
  if (field === 'chance') return note.chance ?? DEFAULT_CHANCE
  return note.velocity
}

/** A lane's range. */
export const laneRange = (field: NoteLaneField): [number, number] => (field === 'chance' ? [0, 100] : field === 'velocity' ? [1, 127] : [0, 127])

/** A clip's extent: the loop's end (or the last note's), rounded up to whole bars, at least `minBars`. */
export function clipExtent(notes: readonly ClipNote[], loop: ClipLoop, beatsPerBar = 4, minBars = 4): number {
  const end = Math.max(loop.start + loop.length, ...notes.map((n) => n.start + n.length), minBars * beatsPerBar)
  return Math.min(CLIP_MAX_BEATS, Math.ceil(end / beatsPerBar - 1e-9) * beatsPerBar)
}

/** The notes an action or the Edit label targets: the selection, or every note when nothing is selected. */
export const editTargets = (notes: readonly ClipNote[], selection: readonly string[]): ClipNote[] =>
  selection.length ? notes.filter((n) => selection.includes(n.id)) : notes.slice()

let idCounter = 0
/** A fresh note id, unique in this session (an app with its own ids passes `makeId`). */
export const newNoteId = (): string => `n${Date.now().toString(36)}${(idCounter++).toString(36)}`

/**
 * One Edit action over `targets` (ids), returning the whole new note list. `step` is the grid in
 * beats (quantize, the shortest note), `random` a source in [0, 1) for humanize, so a test or a room
 * can pass a seeded one.
 */
export function applyNoteAction(
  notes: readonly ClipNote[],
  targets: readonly string[],
  action: NoteAction,
  { step = 0.25, maxBeats = CLIP_MAX_BEATS, random = Math.random }: { step?: number; maxBeats?: number; random?: () => number } = {},
): ClipNote[] {
  const tg = notes.filter((n) => targets.includes(n.id))
  if (!tg.length) return notes.slice()
  const s0 = Math.min(...tg.map((n) => n.start))
  const e0 = Math.max(...tg.map((n) => n.start + n.length))
  const p0 = Math.min(...tg.map((n) => n.pitch))
  const p1 = Math.max(...tg.map((n) => n.pitch))
  const starts = Array.from(new Set(tg.map((n) => n.start))).sort((a, b) => a - b)
  const edit: (n: ClipNote) => Partial<ClipNote> = {
    up: (n: ClipNote) => ({ pitch: clampPitch(n.pitch + 1) }),
    down: (n: ClipNote) => ({ pitch: clampPitch(n.pitch - 1) }),
    quantize: (n: ClipNote) => ({ start: Math.max(0, Math.round(n.start / step) * step) }),
    legato: (n: ClipNote) => {
      const next = starts.find((x) => x > n.start + 1e-6)
      return { length: next != null ? next - n.start : n.length }
    },
    reverse: (n: ClipNote) => ({ start: s0 + e0 - (n.start + n.length) }),
    invert: (n: ClipNote) => ({ pitch: p0 + p1 - n.pitch }),
    x2: (n: ClipNote) => {
      const start = s0 + (n.start - s0) * 2
      const length = n.length * 2
      return start + length <= maxBeats ? { start, length } : {}
    },
    half: (n: ClipNote) => ({ start: s0 + (n.start - s0) / 2, length: Math.max(MIN_NOTE_BEATS, n.length / 2) }),
    humanize: (n: ClipNote) => ({ velocity: Math.max(1, Math.min(127, n.velocity + Math.round(random() * 24 - 12))) }),
  }[action]
  const ids = new Set(tg.map((n) => n.id))
  return notes.map((n) => (ids.has(n.id) ? { ...n, ...edit(n) } : n))
}

/** Copies of `targets` placed right after the span they cover. Copies past `maxBeats` are dropped. */
export function duplicateAfter(
  notes: readonly ClipNote[],
  targets: readonly string[],
  opts: { maxBeats?: number; makeId?: () => string } = {},
): ClipNote[] {
  const tg = notes.filter((n) => targets.includes(n.id))
  if (!tg.length) return []
  const e0 = Math.max(...tg.map((n) => n.start + n.length))
  return pasteAt(tg, e0, opts)
}

/** Mute the targets, or unmute them when every one already is (so one key turns a mixed selection off). */
export function toggleMute(notes: readonly ClipNote[], targets: readonly string[]): ClipNote[] {
  const ids = new Set(targets)
  const mute = !notes.filter((n) => ids.has(n.id)).every((n) => n.muted)
  return notes.map((n) => (ids.has(n.id) ? { ...n, muted: mute } : n))
}

/** Copies of `copied` moved so the earliest starts at `at` (pitches kept). Copies past `maxBeats` are dropped. */
export function pasteAt(
  copied: readonly ClipNote[],
  at: number,
  { maxBeats = CLIP_MAX_BEATS, makeId = newNoteId }: { maxBeats?: number; makeId?: () => string } = {},
): ClipNote[] {
  if (!copied.length) return []
  const shift = Math.max(0, at) - Math.min(...copied.map((n) => n.start))
  return copied.filter((n) => n.start + shift + n.length <= maxBeats).map((n) => ({ ...n, id: makeId(), start: n.start + shift }))
}

/** Move notes by `dBeats` and `dPitch` (rows), keeping every note inside [0, maxBeats] and 0 … 127. */
export function moveNotes(originals: readonly ClipNote[], dBeats: number, pitchOf: (n: ClipNote) => number, maxBeats = CLIP_MAX_BEATS): ClipNote[] {
  const minStart = Math.min(...originals.map((o) => o.start))
  const d = Math.max(-minStart, dBeats)
  return originals.map((o) => ({ ...o, start: Math.min(maxBeats - o.length, o.start + d), pitch: clampPitch(pitchOf(o)) }))
}

/** A Step control's steps as notes: each active step one note at step × stepBeats (the reverse is lossy). */
export function stepsToNotes(
  steps: ReadonlyArray<{ pitch: number; velocity?: number; duration?: number; active?: boolean }>,
  stepBeats: number,
  makeId: () => string = newNoteId,
): ClipNote[] {
  const out: ClipNote[] = []
  steps.forEach((s, i) => {
    if (s.active === false) return
    out.push({ id: makeId(), pitch: clampPitch(s.pitch), start: i * stepBeats, length: Math.max(MIN_NOTE_BEATS, (s.duration ?? 1) * stepBeats), velocity: Math.max(1, Math.min(127, Math.round(s.velocity ?? 100))) })
  })
  return out
}

/** The rows a piano roll shows, top to bottom: the pitch range, or with `fold` only the pitches in use. */
export function visibleRows(notes: readonly ClipNote[], range: readonly [number, number], fold: boolean, keys: readonly number[] = []): number[] {
  if (fold) {
    const used = Array.from(new Set([...keys, ...notes.map((n) => n.pitch)])).sort((a, b) => b - a)
    if (used.length) return used
  }
  const rows: number[] = []
  for (let p = range[1]; p >= range[0]; p--) rows.push(p)
  return rows
}

/** True when `pitch` is in the scale (`root` 0 … 11, `intervals` above it). No scale: every pitch is in. */
export function inScale(pitch: number, scale: { root: number; intervals: readonly number[] } | null | undefined): boolean {
  if (!scale) return true
  return scale.intervals.includes((((pitch - scale.root) % 12) + 12) % 12)
}
