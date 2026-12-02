// How a MIDI key reads, the same in every component that shows one (the piano roll, Keys, the Drum
// Sequencer): C3 = 60 (Ableton's convention: 0 is "C-2", 127 "G8"), sharps only.

const NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]
const BLACK = new Set([1, 3, 6, 8, 10])

/** "C3" for 60, "C-2" for 0, "G8" for 127. */
export const noteName = (key: number): string => NAMES[((key % 12) + 12) % 12] + (Math.floor(key / 12) - 2)

/** True for the sharps. */
export const isBlackKey = (key: number): boolean => BLACK.has(((key % 12) + 12) % 12)

/**
 * What a key is called where the host says otherwise (a kit's "Snare"): the name, a short one for a
 * narrow place (a key column, a pad), and whether it reaches no sound. Absent: the note name.
 */
export type KeyName = { name: string; short?: string; silent?: boolean }
