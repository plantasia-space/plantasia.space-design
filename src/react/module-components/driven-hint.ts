/**
 * The words a held control's hint ends in: what drives it. Internal to the module components (not
 * re-exported): the panel's sets and modes, its power and a surface's power say it one way.
 */
export const drivenNote = (by: string) => ` · driven by ${by}`

/** A power button's hint while something drives it ("Power · driven by LFO 1"); else the host's own, if any. */
export const powerHint = (label: string, lockedBy?: string, hint?: string): string | undefined =>
  (lockedBy ? `${label}${drivenNote(lockedBy)}` : hint)
