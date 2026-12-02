// Pure logic for Keys, the on-screen MIDI keyboard.

import { clamp } from "./arrow-shared"
import { isBlackKey, noteName } from "../note-name"

/**
 * Computer keys, Ableton layout: the home row plays naturals and the row above
 * plays sharps — 18 semitones from the first C.
 */
export const COMPUTER_KEYS = ["a", "w", "s", "e", "d", "f", "t", "g", "y", "h", "u", "j", "k", "o", "l", "p", ";", "'"] as const

export { isBlackKey, noteName }
export type { KeyName } from "../note-name"

/** The lowest octave a view starts on: C-1, note 12. */
export const MIN_OCTAVE = -1

/** MIDI note of an octave's C, numbered as its name reads: octave 3 starts at C3 = 60. */
export const firstNote = (octave: number) => 12 * (octave + 2)

/** Highest octave whose `count` keys still fit under note 127. */
export const maxOctave = (count: number) => Math.max(MIN_OCTAVE, Math.floor((128 - count) / 12) - 2)

export interface KeySlot {
  note: number
  black: boolean
  /** For naturals, its position; for sharps, the natural boundary it sits on. */
  naturalIndex: number
}

/** The keys from `first`, and how many naturals there are. */
export function keyboardLayout(first: number, count: number): { keys: KeySlot[]; naturals: number } {
  const keys: KeySlot[] = []
  let n = 0
  for (let i = 0; i < count; i++) {
    const note = first + i
    const black = isBlackKey(note)
    keys.push({ note, black, naturalIndex: n })
    if (!black) n++
  }
  return { keys, naturals: n }
}

/** Whole octaves that fit a width at a natural-key width (+1 for the closing C). */
export function fillOctaves(width: number, keyWidth: number): number {
  return Math.max(1, Math.floor((width - 2 - keyWidth) / (7 * keyWidth)))
}

/** Velocity from where the key was pressed: top = 127, bottom = 24. */
export const velocityFromY = (y: number) => clamp(Math.round(127 - 103 * clamp(y, 0, 1)), 1, 127)

export interface KeysScale {
  /** Pitch class of the root, 0 = C. */
  root: number
  /** Semitones above the root, e.g. [0, 2, 4, 5, 7, 9, 11]. */
  intervals: number[]
}

export function inScale(note: number, scale: KeysScale | null | undefined): boolean {
  if (!scale) return true
  const pc = (((note - scale.root) % 12) + 12) % 12
  return scale.intervals.some(i => ((i % 12) + 12) % 12 === pc)
}

export type MidiEvent =
  | { type: "noteon"; note: number; velocity: number }
  | { type: "noteoff"; note: number }
  | { type: "bend"; value: number }
  | { type: "modulation"; value: number }

/** Decode one MIDI message (any channel). Unknown messages give null. */
export function parseMidi(data: ArrayLike<number>): MidiEvent | null {
  const cmd = data[0] & 0xf0
  if (cmd === 0x90 && data[2] > 0) return { type: "noteon", note: data[1], velocity: data[2] }
  if (cmd === 0x80 || cmd === 0x90) return { type: "noteoff", note: data[1] }
  if (cmd === 0xe0) return { type: "bend", value: (((data[2] << 7) | data[1]) - 8192) / 8192 }
  if (cmd === 0xb0 && data[1] === 1) return { type: "modulation", value: data[2] / 127 }
  return null
}
