"use client"

import * as React from "react"
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "../utils"
import { noteName } from "../note-name"
import { type ArrowGateProps, isInteractive } from "../arrow/types"
import { MODULE_ACCENT, moduleFg as fg, velocityShade } from "./module-tokens"
import { FlatButton, shiftPress } from "./shift-button"
import { bankLetter } from "./module-screen-controls"
import { powerHint } from "./driven-hint"
import { ModuleControlOverlay, ModuleKnob, ModulePowerButton, SIDE_RATIO, type ModulePanelControl, type ModulePanelSwitch } from "./module-panel"
import {
  DRUM_BEAT_BARS, DRUM_BEAT_NAME_LENGTH, DRUM_MAX_HITS, DRUM_STEPS_PER_BAR, drumBeat, drumBeatName, drumBeatNameOf, drumBeatSteps, drumEuclid, drumHitTotal, drumTrack,
  euclidTrack, mutateTrack, withBeatBars, withDrumBeat, withDrumBeatName, withDrumCell, withDrumTrack,
  type DrumBeat, type DrumHit, type DrumPattern,
} from "./drum-pattern"

/** The strips' effects, in their menu's order. */
export const DRUM_FX = ["beatRoll", "stutter", "skip", "reverse", "density", "velocity", "swing", "transpose"] as const
export type DrumFxType = (typeof DRUM_FX)[number]
const FX_NAMES: Record<DrumFxType, string> = {
  beatRoll: "Beat roll", stutter: "Stutter", skip: "Skip", reverse: "Reverse",
  density: "Density", velocity: "Velocity", swing: "Swing", transpose: "Transpose",
}
/** Roll rates, the `rollRate` index's names. */
export const DRUM_ROLL_RATES = ["1/4", "1/8", "1/16", "1/32"] as const
/** A hit's tune, at most, either way (semitones). */
export const DRUM_MAX_TUNE = 48

/**
 * A Tunings pad's tune, in semitones from the voice's `note`: `steps` along the scale away from it.
 * Step 0 is the voice's own pitch whether or not the scale holds it; every other step is a note of the
 * scale (`scale`: its pitch classes, 0 = C … 11). Without a scale, or with all twelve, a step is a
 * semitone.
 */
export function drumTuning(note: number, played: number, scale?: readonly number[] | null): number {
  // Whole steps only: a value a mapping left between two reads as the nearer.
  const steps = Math.round(played) || 0
  if (!steps) return 0
  const classes = scale ? [...new Set(scale.map(c => ((Math.round(c) % 12) + 12) % 12))].sort((a, b) => a - b) : []
  const size = classes.length
  if (!size || size >= 12) return steps
  const pc = ((note % 12) + 12) % 12
  // The scale's notes around the voice's: `above` is the first one over it; the voice's own place is
  // the one under that when the scale holds it, else it sits between the two.
  let above = classes.findIndex(c => c > pc)
  if (above < 0) above = size
  const index = (steps > 0 || classes.includes(pc) ? above - 1 : above) + steps
  const at = ((index % size) + size) % size
  return Math.floor(index / size) * 12 + classes[at] - pc
}

/** The surface's handle for hardware control: see {@link DrumSequencerProps.control}. */
export type DrumSequencerControl = { act: (id: string, value: number) => void }

/** What the pads do. */
export type DrumPadFunction = "voices" | "beats" | "steps" | "tunings" | "mutes"

/**
 * What the sequencer shows, apart from its values: the pad function, Bank B, the steps page, the
 * voice picked, the Euclid view, and the play surface's open tab. Each one changes what a pad press
 * does, so a host where several people watch one sequencer (a room) holds it for all of them.
 * Shift, Accent, Audition and the pads held stay with the hand that has them.
 */
export type DrumSequencerView = {
  fn: DrumPadFunction
  euclid: boolean
  bank: number
  page: number
  voice: number
  /** The play surface's Knobs · Generate · FX tab, or null with none open. */
  tab: "knobs" | "gen" | "fx" | null
}
/**
 * The pad functions: the beat's (Beats, Mutes), then the notes' (Sound, Steps, Tunings). `voices` reads
 * "Sound", the word a drum instrument's own body uses for a pad's sound: pick it, then step it, then tune it.
 */
const FUNCTIONS: ReadonlyArray<[DrumPadFunction, string]> = [["beats", "Beats"], ["mutes", "Mutes"], ["voices", "Sound"], ["steps", "Steps"], ["tunings", "Tunings"]]
/** Where the notes' group starts in {@link FUNCTIONS}. */
const NOTES_FROM = 2
/** What each pad function does, for the host's tooltips. */
const FUNCTION_HINTS: Record<DrumPadFunction, string> = {
  beats: "Beats: the pads pick the beat that plays (a new one starts on the launch grid)",
  mutes: "Mutes: the pads mute or unmute each voice (on the launch grid)",
  steps: "Steps: the pads set the selected voice's steps; hold one to edit it on the knobs",
  tunings: "Tunings: the pads play the selected voice higher or lower",
  voices: "Sound: the pads play each sound and pick it",
}

/** One voice as the editor shows it. */
export type DrumVoice = {
  name: string
  /** MIDI key, 0 … 127. */
  note: number
  /** Steps, 1 … 16. */
  gate: number
  /** 0 … 100 %. */
  level: number
  muted: boolean
  /** Its mute changes on the launch grid's next boundary. */
  mutePending?: boolean
  /** Its key reaches no sound of the instrument (a kit without that key): the pad dims. */
  silent?: boolean
}

export type DrumStrip = { type: DrumFxType; amount: number }

/** The value a soft knob or a voice edit writes. */
export type DrumSequencerField =
  | "swing" | "human" | "rollRate" | "tuneBase" | "tuneSpread"
  | "euclidHits" | "euclidRotate" | "euclidChance" | "euclidMutate"

/** Live Euclid: a voice's row played as a Euclid rhythm while it is on (nothing written until Apply). */
export type DrumEuclidState = {
  on: boolean
  /** 0-based. */
  voice: number
  /** 0 … 16. */
  hits: number
  /** 0 … 15. */
  rotate: number
  /** 0 … 100 %. */
  chance: number
  /** 0 … 100 %: live, and the Mutate button's amount. */
  mutate: number
}
export type DrumVoiceField = "note" | "gate" | "level"

/**
 * Everything both views show and edit: the host owns the values and the pattern and passes them in;
 * the views keep only what is theirs (the pad function, the page, the selected voice and step…).
 */
export type DrumSequencerProps = {
  className?: string
  /** 8 or 16, fixed when the module was made: 2 × pads voices and beats. */
  pads: 8 | 16
  pattern: DrumPattern
  /** An edit (a tap, Euclid, Mutate, Paste, Erase, a length, Undo): one commit each. */
  onPatternCommit?: (pattern: DrumPattern) => void
  /**
   * The beat playing, 1-based, and the one waiting for the launch grid (or null). The editor edits
   * the beat picked last: the queued one while it waits, else the one playing.
   */
  beat: number
  queuedBeat?: number | null
  /**
   * While a beat or a mute waits for the launch grid: the beats left until it switches, counted down
   * on the waiting pad as the play button counts in. Null: nothing waits (or the host can't tell).
   */
  queuedBeats?: number | null
  /**
   * A beat picked on the pads: the host switches it now or on the launch grid (tapping the queued one
   * again cancels). `shift` (passed only when Shift is on) inverts that: at once where a launch grid is
   * set, on the next bar where there is none.
   */
  onBeatPick?: (beat: number, shift?: boolean) => void
  voices: readonly DrumVoice[]
  onVoiceChange?: (voice: number, field: DrumVoiceField, value: number, commit: boolean) => void
  /**
   * A voice muted or unmuted (it switches on the launch grid), or every voice unmuted (`null`).
   * `shift` (passed only when Shift is on) inverts the wait, as for a beat.
   */
  onMuteChange?: (voice: number | null, muted: boolean, shift?: boolean) => void
  /** 50 … 75 %. */
  swing: number
  /** 0 … 100 %. */
  human: number
  roll: boolean
  onRollChange?: (roll: boolean) => void
  /**
   * Beat roll, the Roll switch in Beats and Mutes: the beat repeats a slice of the roll rate's length
   * from where it went on (the host writes where). Roll proper, in the notes' functions, repeats a held pad.
   */
  beatRoll?: boolean
  onBeatRollChange?: (on: boolean) => void
  /** An index into {@link DRUM_ROLL_RATES}. */
  rollRate: number
  /** Tunings: the step the middle pad plays (0: the voice's own pitch), and the steps from one pad to the next. */
  tuneBase: number
  tuneSpread: number
  /**
   * The scale the Tunings pads step through, as pitch classes (0 = C … 11). Absent, or all twelve: a
   * step is a semitone.
   */
  scale?: readonly number[] | null
  onValueChange?: (field: DrumSequencerField, value: number, commit: boolean) => void
  strips: readonly [DrumStrip, DrumStrip]
  /**
   * Each strip's Latch: let go, a latched strip keeps its amount (else it falls back to 0). The host
   * owns it, so every view of the sequencer shows the same; without it each view keeps its own.
   */
  latch?: readonly [boolean, boolean]
  onLatchChange?: (strip: 0 | 1, on: boolean) => void
  /**
   * What it shows ({@link DrumSequencerView}), when the host holds it: a field given here is the
   * host's, one left out the sequencer keeps itself. Each change is reported as the fields it moved.
   */
  view?: Partial<DrumSequencerView>
  onViewChange?: (change: Partial<DrumSequencerView>) => void
  onStripTypeChange?: (strip: 0 | 1, type: DrumFxType) => void
  /** 0 … 100: live while touched, `commit` once on release (back to 0 unless latched). */
  onStripAmountChange?: (strip: 0 | 1, amount: number, commit: boolean) => void
  /**
   * The Orbiter's launch grid: the Beats and Mutes soft knob is a second handle on it. `none` says the
   * choice shown is "no grid" (a tap acts at once); without it, the first choice is taken to be that.
   */
  launchGrid?: { labels: readonly string[]; index: number; none?: boolean; onChange?: (index: number) => void }
  /**
   * Shift as the host holds it (its key, its own button left on): one state for every surface. Given,
   * the editor follows it and a tap on its Shift button asks the host to flip it (`onShiftToggle`);
   * without it the editor keeps its own. A button or a mapped control held down adds to either.
   */
  shift?: boolean
  onShiftToggle?: () => void
  /** The Orbiter's transport, read-only. */
  transport?: { playing: boolean; tempo: number; position: string }
  /** The step playing in the beat (from the player's reading), or null. */
  playhead?: number | null
  /** The voices struck just now (the host times the flash). */
  lit?: readonly number[]
  /**
   * A pad played live (Voices, Tunings): down, then up. `id` pairs them; `voice` (0-based), `tune`
   * (semitones, Tunings) and `strike` (the hit's velocity, 1 … 127, before the voice's level) name
   * what it plays, so a recording host can write it as a hit. `velocity` (0 … 1) is what sounds now.
   * `key` is always the voice's own: which sound plays. The tune is how far from its pitch, apart, so
   * a host playing a drum kit keeps the drum and moves its pitch.
   */
  onPadNote?: (note: { id: string; key: number; velocity: number; down: boolean; voice: number; tune: number; strike: number }) => void
  /**
   * Armed to record: while the host's REC is on (`recording`) and the transport runs, what the pads
   * play (Voices, Tunings) goes into the playing beat (the host writes it). The host owns it and draws
   * its Arm (ModuleArmButton) beside the module's power.
   */
  armed?: boolean
  /** The host's REC is on: an armed sequencer records while the transport plays. */
  recording?: boolean
  /**
   * Hardware control, for the play surface: the host's attributes for a control it can map to MIDI
   * (an id and a learn mark), by the control's id: `pad.1` … `pad.16`, `fn.voices` … `fn.mutes`,
   * `roll`, `bank`, `shift`, `page.prev`, `page.next`, `soft.1` … `soft.4`, `softKey`, `swing`,
   * `fx1.type`, `fx1.amount`, `fx1.latch` (and fx2), `euclid`, `gen.hits`, `gen.rotate`, `gen.mutate`,
   * `apply`, `mutate`, `undo`. What a mapped control receives goes to `control`.
   */
  targetProps?: (id: string) => Record<string, string> | undefined
  /**
   * Filled with the surface's handle: `act(id, value)` plays a MIDI value (0 … 127) into the control
   * of that id as a press would. A pad strikes at the value and lets go at 0; a button acts on a press
   * (a value crossing 64 upward); a knob, a strip or Swing sweeps its range; an FX menu steps through
   * its effects. Each acts only where the pad function lets the control act.
   */
  control?: { current: DrumSequencerControl | null }
  /** Called after each render of the surface: the controls on screen may have changed (a tab, a pad function). */
  onTargetsRendered?: () => void
  /** Live Euclid's values (they move with the Generate knobs, through `onValueChange`). */
  euclid?: DrumEuclidState
  /** Live Euclid switched, for a voice (the one selected when it goes on). */
  onEuclidChange?: (on: boolean, voice: number) => void
  /**
   * The host's badge over a value control, as a ModulePanel's `controlOverlay` (the control's `id` is
   * its parameter's key: swing, human, rollRate, fx1Amount, fx2Amount, euclidHits …). Return nothing
   * to leave it bare.
   */
  controlOverlay?: (control: ModulePanelControl) => React.ReactNode
  /**
   * The same over a switch: `modes.id` is its parameter's key (roll, euclid, fx1Latch, fx2Latch, and
   * the Mutes pads' mute01 … mute32).
   */
  switchOverlay?: (target: ModulePanelSwitch) => React.ReactNode
  /** The parameters something else drives (an axis, a toggle): their controls lock and show its value. */
  driven?: readonly string[]
  /** A right-click on a value control that sets a parameter, as a ModulePanel's: the host's menu for it. */
  onControlMenu?: (control: ModulePanelControl, event: React.MouseEvent<HTMLElement>) => void
} & ArrowGateProps

const pad2 = (n: number) => String(n).padStart(2, "0")
const sgn = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n)
const fxReading = ({ type, amount }: DrumStrip) => {
  const v = amount / 100
  if (type === "beatRoll") return v > 0 ? BEAT_ROLL_SLICES[Math.min(3, Math.floor(v * 4 - 1e-9))] : "off"
  if (type === "stutter") return v > 0 ? `×${Math.min(8, 2 + Math.round(v * 6))}` : "off"
  if (type === "reverse") return v > 0.02 ? "on" : "off"
  if (type === "velocity") return `−${Math.round(v * 100)} %`
  if (type === "swing") return `+${Math.round(v * 25)} %`
  if (type === "transpose") return `+${Math.round(v * 12)} st`
  return `${Math.round(v * 100)} %`
}

/** Beat roll's slices, by quarter of its amount: half a bar down to a sixteenth. */
const BEAT_ROLL_SLICES = ["1/2", "1/4", "1/8", "1/16"]
const HOLD_MS = 350
/** A finger held this long on a Beats pad names its beat (as a kit's pads take their names). */
const NAME_HOLD_MS = 550
/** A beat as a screen's line names it: "03 Main groove", or "03" without a name. */
const beatTag = (pattern: DrumPattern, n: number) => { const name = drumBeatName(pattern, n - 1); return name ? `${pad2(n)} ${name}` : pad2(n) }
/** A beat as a status line names it: "3 Main groove", or "Beat 3". */
const beatTitle = (pattern: DrumPattern, n: number) => { const name = drumBeatName(pattern, n - 1); return name ? `${n} ${name}` : `Beat ${n}` }

type Soft = {
  label: string; reading: string; value: number; min: number; max: number; disabled?: boolean
  /** The parameter it sets, when it is one an axis can drive. */
  param?: string
  locked?: boolean
  set?: (value: number, commit: boolean) => void
} | null

const EUCLID_OFF: DrumEuclidState = { on: false, voice: 0, hits: 4, rotate: 0, chance: 100, mutate: 30 }

/**
 * One field of the view: the host's while it gives one, else the editor's own; a change is kept here
 * too, so a host that reports without holding still sees it move.
 */
function useViewField<K extends keyof DrumSequencerView>(props: DrumSequencerProps, key: K, initial: DrumSequencerView[K]) {
  const [own, setOwn] = React.useState<DrumSequencerView[K]>(initial)
  const held = props.view?.[key]
  const value = held !== undefined ? (held as DrumSequencerView[K]) : own
  const report = props.onViewChange
  // The latest value, not the render's: two presses before a render (MIDI) must compose, as with useState.
  const latest = React.useRef(value)
  latest.current = value
  const set = React.useCallback((next: DrumSequencerView[K] | ((was: DrumSequencerView[K]) => DrumSequencerView[K])) => {
    const was = latest.current
    const resolved = typeof next === "function" ? (next as (was: DrumSequencerView[K]) => DrumSequencerView[K])(was) : next
    if (resolved === was) return
    latest.current = resolved
    setOwn(resolved)
    report?.({ [key]: resolved } as Partial<DrumSequencerView>)
  }, [key, report])
  return [value, set] as const
}

/** The editor's own state and everything both views derive from the props. */
function useDrumEditor(props: DrumSequencerProps) {
  const { pads: P, pattern, beat, voices, strips, readOnly = false, disabled = false, locked = false } = props
  const interactive = isInteractive({ readOnly, disabled, locked })
  const [fn, setFn] = useViewField(props, "fn", "voices")
  const [euclid, setEuclid] = useViewField(props, "euclid", false)
  const [bank, setBank] = useViewField(props, "bank", 0)
  const [pageWanted, setPage] = useViewField(props, "page", 0)
  const [voice, setVoice] = useViewField(props, "voice", 0)
  const [sel, setSel] = React.useState<number | null>(null)
  const [accent, setAccent] = React.useState(false)
  const [audition, setAudition] = React.useState(true)
  // Shift flips what a tap does where a tap waits or auditions: held (the key, the button, a mapped
  // control) or latched by a tap on the button.
  const [shiftLatched, setShiftLatched] = React.useState(false)
  // Each source holds it on its own: letting one go leaves the others held.
  const [shiftKey, setShiftKey] = React.useState(false)
  const [shiftButtonHeld, setShiftButtonHeld] = React.useState(false)
  const [shiftControl, setShiftControl] = React.useState(false)
  const shiftDownAt = React.useRef(0)
  React.useEffect(() => {
    // Let go, `shiftKey` stays true while the other Shift key is still down.
    const key = (e: KeyboardEvent) => { if (e.key === "Shift") setShiftKey(e.type === "keydown" || e.shiftKey) }
    const blur = () => setShiftKey(false)
    window.addEventListener("keydown", key)
    window.addEventListener("keyup", key)
    window.addEventListener("blur", blur)
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("keyup", key); window.removeEventListener("blur", blur) }
  }, [])
  /** The beat being named (0-based), or null. */
  const [naming, setNaming] = React.useState<number | null>(null)
  /** The fingers down on Beats pads, by pad: each waits to pick its beat, or to name it. */
  const namePress = React.useRef(new Map<number, { beat: number; held: boolean; timer: ReturnType<typeof setTimeout> }>())
  const [ownLatch, setOwnLatch] = React.useState<readonly [boolean, boolean]>([false, false])
  const latch = props.latch ?? ownLatch
  const setLatch = (strip: 0 | 1, on: boolean) => {
    if (props.onLatchChange) props.onLatchChange(strip, on)
    else setOwnLatch(l => (strip === 0 ? [on, l[1]] : [l[0], on]))
  }
  const [held, setHeld] = React.useState<ReadonlySet<number>>(new Set())
  /** Holds that picked a step to edit on the knobs: a host that folds the knobs away opens them on one. */
  const [holds, setHolds] = React.useState(0)
  const undo = React.useRef<DrumPattern | null>(null)
  // Copy holds a whole beat (Beats) or a voice's row (the other functions), one of each.
  const clip = React.useRef<{ beat: DrumBeat | null; row: DrumHit[] | null }>({ beat: null, row: null })
  const [, setUndoShown] = React.useState(0)
  const press = React.useRef<{ pad: number; step: number; held: boolean; timer: ReturnType<typeof setTimeout> } | null>(null)

  // What each pad function can use: an action that would do nothing there is switched off.
  const allow = {
    /** A held pad repeats, a tap plays: where the pads play. */
    /** Roll in every function: Beat roll in Beats and Mutes, a held pad's roll in the others. */
    roll: true,
    accent: fn === "voices" || fn === "steps" || fn === "tunings",
    /** The pads reach bank B's voices or beats. */
    bank: fn === "voices" || fn === "beats" || fn === "mutes",
    page: fn === "steps",
    /** Generate writes a voice's row: one is picked (Voices) or shown (Steps). Live Euclid can always be stopped. */
    generate: fn === "voices" || fn === "steps",
    /** Copy, Paste, Erase: a whole beat (Beats) or a voice's row (Voices, Steps). */
    edit: fn === "voices" || fn === "beats" || fn === "steps",
    /** Arm takes what the pads play. */
    record: fn === "voices" || fn === "tunings",
    /** Shift has something to flip: a wait for the launch grid (Beats, Mutes) or Audition (Voices). */
    shift: fn === "beats" || fn === "mutes" || fn === "voices",
  }
  const shift = allow.shift && ((props.shift ?? (shiftLatched || shiftKey)) || shiftButtonHeld || shiftControl)
  const latchShift = () => (props.onShiftToggle ? props.onShiftToggle() : setShiftLatched(l => !l))
  // Held while pressed (captured: letting go outside the button still lets go), a short tap latches.
  const shiftButton = shiftPress(setShiftButtonHeld, latchShift, shiftDownAt)

  // The Roll switch: Beat roll where the pads are the beat's (Beats, Mutes), Roll where they are notes.
  const beatMode = fn === "beats" || fn === "mutes"
  const rollSwitch = beatMode
    ? { id: "beatRoll", label: "Beat roll", on: !!props.beatRoll, set: props.onBeatRollChange, title: "The beat repeats a slice of the roll rate, from now" }
    : { id: "roll", label: "Roll", on: props.roll, set: props.onRollChange, title: "A held pad repeats at the roll rate" }
  const edited = props.queuedBeat ?? beat
  const b = Math.max(0, edited - 1)
  const current = drumBeat(pattern, b)
  const L = drumBeatSteps(current)
  const pages = Math.max(1, L / P)
  const page = Math.min(pageWanted, pages - 1)
  const off = bank * P
  // Without a host's values, the Generate knobs keep their own (a demo, a harness): nothing plays live.
  const [ownGen, setOwnGen] = React.useState(EUCLID_OFF)
  const gen = props.euclid ?? ownGen
  const isDriven = (key: string) => !!props.driven?.includes(key)
  const v = Math.min(voice, 2 * P - 1)
  // Generate acts on live Euclid's voice while it plays, else on the selected one.
  const gv = gen.on ? Math.min(gen.voice, 2 * P - 1) : v
  const vp = voices[v]
  const track = React.useMemo(() => drumTrack(pattern, b, v), [pattern, b, v])
  const selHit = sel !== null ? track.get(sel) ?? null : null
  const voiceName = (i: number) => voices[i]?.name ?? `Vc ${i + 1}`
  // Tunings: pad k's steps along the scale from the voice's own pitch, and the semitones they come to.
  const tuneSteps = (k: number) => props.tuneBase + (k - P / 2) * props.tuneSpread
  const scaled = !!props.scale?.length && props.scale.length < 12
  // What Base and Spread count: semitones without a scale, else its steps.
  const stepUnit = (n: number) => (!scaled ? "st" : Math.abs(n) === 1 ? "step" : "steps")
  const semis = (k: number) => Math.max(-DRUM_MAX_TUNE, Math.min(DRUM_MAX_TUNE, drumTuning(vp?.note ?? 36, tuneSteps(k), props.scale)))

  const commit = (next: DrumPattern) => {
    if (!interactive || !props.onPatternCommit) return
    if (drumHitTotal(next) > DRUM_MAX_HITS) return
    undo.current = pattern
    setUndoShown(n => n + 1)
    props.onPatternCommit(next)
  }
  const toggleStep = (step: number) => {
    const hit = track.get(step)
    if (hit) {
      commit(withDrumCell(pattern, b, v, step, null))
      setSel(null)
    } else {
      commit(withDrumCell(pattern, b, v, step, [v, step, accent ? 127 : 100, 100, 1, 0]))
      setSel(step)
    }
  }
  const setStepField = (index: 2 | 3 | 4 | 5) => (value: number, done: boolean) => {
    if (!selHit || !done) return
    const next = selHit.slice() as DrumHit
    next[index] = Math.round(value)
    commit(withDrumCell(pattern, b, v, selHit[1], next))
  }
  // Apply writes the rhythm into the row (live Euclid, baked, goes off: the row now plays it).
  const applyEuclid = () => {
    if (!canGenerate) return
    commit(withDrumTrack(pattern, b, gv, euclidTrack(gv, current.bars, { hits: gen.hits, rotate: gen.rotate, chance: gen.chance, velocity: 100 })))
    // A toggle holding Euclid on keeps it: the toggle owns the switch.
    if (gen.on && !isDriven("euclid")) props.onEuclidChange?.(false, gv)
  }
  const toggleEuclid = () => props.onEuclidChange?.(!gen.on, gen.on ? gen.voice : v)
  // Mutate nudges the written row of Generate's voice; while live Euclid plays, its Mutate knob does it live.
  const canGenerate = allow.generate || gen.on
  const canMutate = !gen.on && allow.generate
  const mutate = () => { if (canMutate) commit(withDrumTrack(pattern, b, v, mutateTrack(track, L, gen.mutate / 100))) }
  const wholeBeat = fn === "beats"
  const copy = () => {
    if (!allow.edit) return
    if (wholeBeat) clip.current.beat = current
    else clip.current.row = [...track.values()]
    setUndoShown(n => n + 1)
  }
  const paste = () => {
    if (!allow.edit) return
    const { beat: beatClip, row } = clip.current
    if (wholeBeat) { if (beatClip) commit(withDrumBeat(pattern, b, beatClip)) }
    else if (row) commit(withDrumTrack(pattern, b, v, row))
    setSel(null)
  }
  const erase = () => {
    if (!allow.edit) return
    commit(wholeBeat ? withDrumBeat(pattern, b, { bars: current.bars, hits: [] }) : withDrumTrack(pattern, b, v, []))
    setSel(null)
  }
  const doUndo = () => {
    const previous = undo.current
    if (!previous || !interactive) return
    undo.current = null
    setSel(null)
    props.onPatternCommit?.(previous)
  }
  const cycleLength = () => {
    const i = DRUM_BEAT_BARS.indexOf(current.bars)
    commit(withBeatBars(pattern, b, DRUM_BEAT_BARS[(i + 1) % DRUM_BEAT_BARS.length]))
    setPage(0)
    setSel(null)
  }
  const startNaming = (beatIndex: number) => { if (interactive && props.onPatternCommit) setNaming(beatIndex) }
  /** The name typed (null: left as it was). One commit, so Undo takes it back. */
  const finishNaming = (name: string | null) => {
    const at = naming
    setNaming(null)
    if (at === null || name === null) return
    const next = drumBeatNameOf(name)
    if (next !== drumBeatName(pattern, at)) commit(withDrumBeatName(pattern, at, next))
  }
  const pickBeat = (n: number) => {
    if (shift) props.onBeatPick?.(n, true)
    else props.onBeatPick?.(n)
    setPage(0)
    setSel(null)
  }
  const setMute = (voice: number | null, muted: boolean) => {
    if (shift) props.onMuteChange?.(voice, muted, true)
    else props.onMuteChange?.(voice, muted)
  }
  /** Ctrl+R or F2 in Beats names the beat being edited (the focus is inside the sequencer). */
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (fn !== "beats" || naming !== null) return
    if (e.key === "F2" || ((e.key === "r" || e.key === "R") && e.ctrlKey && !e.metaKey && !e.altKey)) {
      e.preventDefault()
      startNaming(b)
    }
  }
  const nextVoice = () => { setVoice((v + 1) % (2 * P)); setSel(null) }
  const movePage = (d: number) => { setPage((page + d + pages) % pages); setSel(null) }
  const pickFunction = (next: DrumPadFunction) => { setFn(next); setEuclid(false) }

  const live = (key: number, velocity: number, down: boolean, pad: number, voice = 0, tune = 0, strike = 100) =>
    props.onPadNote?.({ id: `pad${pad}`, key: Math.max(0, Math.min(127, key)), velocity, down, voice, tune, strike })

  // The pads held down, read when they come up (a MIDI note's off can follow its on within a render).
  const heldNow = React.useRef(new Set<number>())
  /** A pad pressed: by a pointer (`touch`: a finger), or by a MIDI note with its velocity (`strike`, 1 … 127). */
  const padDown = (k: number, strike?: number, touch = false) => {
    if (!interactive) return
    if (fn === "voices" || fn === "tunings") {
      const target = fn === "voices" ? off + k : v
      if (fn === "voices") { setVoice(target); setSel(null) }
      heldNow.current.add(k)
      setHeld(new Set(heldNow.current))
      // Audition off keeps a tap silent (Shift flips it for the tap), unless it records now (armed, REC
      // on, playing): you hear what goes in.
      if (fn === "voices" && audition === shift && !(props.armed && props.recording && props.transport?.playing && allow.record)) return
      const tv = voices[target]
      const level = (tv?.level ?? 100) / 100
      const hit = accent ? 127 : strike ?? 100
      // A finger plays at the voice's level (Accent: full); a MIDI note at its velocity too.
      const velocity = accent ? 1 : strike !== undefined ? Math.max(1, Math.round(strike * level)) / 127 : Math.max(1, Math.round(level * 127)) / 127
      const tune = fn === "tunings" ? semis(k) : 0
      live(tv?.note ?? 36, velocity, true, k, target, tune, hit)
    } else if (fn === "beats") {
      // A finger held on the pad names the beat instead, so its pick waits for the finger to lift.
      if (touch) {
        const before = namePress.current.get(k)
        if (before) clearTimeout(before.timer)
        const mine = { beat: off + k + 1, held: false, timer: setTimeout(() => { mine.held = true; startNaming(mine.beat - 1) }, NAME_HOLD_MS) }
        namePress.current.set(k, mine)
      } else pickBeat(off + k + 1)
    } else if (fn === "mutes") {
      // A mute a toggle owns stays its (a MIDI pad included).
      if (isDriven(`mute${pad2(off + k + 1)}`)) return
      setMute(off + k, !voices[off + k]?.muted)
    } else {
      const step = page * P + k
      if (step >= L) return
      const timer = setTimeout(() => {
        if (press.current) { press.current.held = true; setSel(step); setHolds(n => n + 1) }
      }, HOLD_MS)
      press.current = { pad: k, step, held: false, timer }
    }
  }
  const padUp = (k: number) => {
    if (heldNow.current.delete(k)) {
      setHeld(new Set(heldNow.current))
      live(0, 0, false, k)
    }
    const p = press.current
    if (p && p.pad === k) {
      clearTimeout(p.timer)
      press.current = null
      if (!p.held) toggleStep(p.step)
    }
    const n = namePress.current.get(k)
    if (n) {
      clearTimeout(n.timer)
      namePress.current.delete(k)
      if (!n.held) pickBeat(n.beat)
    }
  }
  React.useEffect(() => () => {
    if (press.current) clearTimeout(press.current.timer)
    namePress.current.forEach(n => clearTimeout(n.timer))
  }, [])

  // The soft knobs follow the pad function (and Euclid, which takes them while it is on).
  const mode = euclid ? "euclid" : fn
  const knob = (label: string, value: number, min: number, max: number, reading: string, set?: (value: number, commit: boolean) => void, inert = false, param?: string): Soft =>
    ({ label, value, min, max, reading: inert ? "—" : reading, disabled: inert || !set, set, param, locked: !!param && isDriven(param) })
  const grid = props.launchGrid
  const gridKnob = grid ? knob("Launch", grid.index, 0, Math.max(0, grid.labels.length - 1), grid.labels[grid.index] ?? "", (x, done) => done || grid.onChange?.(Math.round(x))) : null
  const voiceSet = (field: DrumVoiceField) => (x: number, done: boolean) => props.onVoiceChange?.(v, field, Math.round(x), done)
  const valueSet = (field: DrumSequencerField) => (x: number, done: boolean) => props.onValueChange?.(field, Math.round(x), done)
  const GEN_FIELD = { hits: "euclidHits", rotate: "euclidRotate", chance: "euclidChance", mutate: "euclidMutate" } as const
  type GenKey = keyof typeof GEN_FIELD
  const genSet = (field: GenKey) => (x: number, done: boolean) => {
    if (props.euclid) props.onValueChange?.(GEN_FIELD[field], Math.round(x), done)
    else setOwnGen(g => ({ ...g, [field]: Math.round(x) }))
  }
  // The module's Generate knobs show the rhythm on the screen while they move; Apply or Mutate ends it.
  const genPreview = (field: GenKey) => (x: number, done: boolean) => { genSet(field)(x, done); setEuclid(true) }
  const genSoft = (label: string, field: GenKey, max: number, unit = "", set = genSet(field)): Soft => ({
    label, value: gen[field], min: 0, max, reading: `${gen[field]}${unit}`, param: GEN_FIELD[field], locked: isDriven(GEN_FIELD[field]), set,
    disabled: !canGenerate,
  })
  const applyAndShow = () => { applyEuclid(); setEuclid(false) }
  const mutateAndShow = () => { mutate(); setEuclid(false) }
  let softs: Soft[]
  let softKey: { label: string; press: () => void }
  let screenTitle: string
  if (mode === "voices") {
    softs = [
      knob("Note", vp?.note ?? 36, 0, 127, noteName(vp?.note ?? 36), voiceSet("note")),
      knob("Gate", vp?.gate ?? 1, 1, 16, `${vp?.gate ?? 1}/16`, voiceSet("gate")),
      knob("Level", vp?.level ?? 100, 0, 100, `${vp?.level ?? 100} %`, voiceSet("level")),
      null,
    ]
    softKey = { label: `Audition: ${audition ? "on" : "off"}`, press: () => setAudition(a => !a) }
    screenTitle = `${P} sounds`
  } else if (mode === "beats") {
    softs = [
      gridKnob,
      knob("Swing", props.swing, 50, 75, `${props.swing} %`, valueSet("swing"), false, "swing"),
      knob("Human", props.human, 0, 100, `${props.human} %`, valueSet("human"), false, "human"),
      knob("Roll", props.rollRate, 0, 3, DRUM_ROLL_RATES[props.rollRate] ?? "1/16", valueSet("rollRate"), false, "rollRate"),
    ]
    softKey = { label: `Length: ${current.bars} ${current.bars > 1 ? "bars" : "bar"}`, press: cycleLength }
    screenTitle = `${P} beats`
  } else if (mode === "steps") {
    const x = selHit ?? [v, 0, 0, 0, 1, 0]
    const none = !selHit
    softs = [
      knob("Velocity", x[2], 1, 127, String(x[2]), setStepField(2), none),
      knob("Chance", x[3], 0, 100, `${x[3]} %`, setStepField(3), none),
      knob("Ratchet", x[4], 1, 4, `×${x[4]}`, setStepField(4), none),
      knob("Offset", x[5], -50, 50, `${sgn(x[5])} %`, setStepField(5), none),
    ]
    softKey = { label: `Voice: ${voiceName(v)}`, press: nextVoice }
    screenTitle = `Bar ${Math.floor((page * P) / DRUM_STEPS_PER_BAR) + 1}/${current.bars}`
  } else if (mode === "tunings") {
    softs = [
      knob("Base", props.tuneBase, -24, 24, `${sgn(props.tuneBase)} ${stepUnit(props.tuneBase)}`, valueSet("tuneBase")),
      knob("Spread", props.tuneSpread, 1, 3, `${props.tuneSpread} ${stepUnit(props.tuneSpread)}`, valueSet("tuneSpread")),
      knob("Level", vp?.level ?? 100, 0, 100, `${vp?.level ?? 100} %`, voiceSet("level")),
      knob("Gate", vp?.gate ?? 1, 1, 16, `${vp?.gate ?? 1}/16`, voiceSet("gate")),
    ]
    softKey = { label: `Voice: ${voiceName(v)}`, press: nextVoice }
    screenTitle = `${P} tunings`
  } else if (mode === "mutes") {
    softs = [gridKnob, null, null, null]
    softKey = { label: "Unmute all", press: () => setMute(null, false) }
    screenTitle = `${P} mutes`
  } else {
    softs = [genSoft("Hits", "hits", 16), genSoft("Rotate", "rotate", 15), genSoft("Chance", "chance", 100, " %"), genSoft("Mutate", "mutate", 100, " %")]
    softKey = { label: `Apply to ${voiceName(gv)}`, press: applyAndShow }
    screenTitle = "Euclid"
  }

  const tuneNote = (k: number) => Math.max(0, Math.min(127, (vp?.note ?? 36) + semis(k)))
  const tuneRange = `${noteName(tuneNote(0))} … ${noteName(tuneNote(P - 1))}`
  const active = strips.map((s, i) => ({ s, i })).filter(o => o.s.amount > 0)
  const fxLine = active.map(o => `FX${o.i + 1} ${FX_NAMES[o.s.type]} ${fxReading(o.s)}`).join(" · ")
  const queued = props.queuedBeat ?? null
  // Waiting for the launch grid: outlined and blinking, the beats left counting down (as Play counts in).
  const left = props.queuedBeats ?? null
  const WAIT: Look = { ring: "sel", blink: true }
  const launchText = left !== null ? String(Math.max(1, left)) : "next"
  const bars = (n: number) => `${n} ${n > 1 ? "bars" : "bar"}`
  const infoLeft = `Bt ${beatTag(pattern, beat)}${queued !== null ? ` → ${beatTag(pattern, queued)} · ${launchText}` : ""} · ${bars(current.bars)}`
  // The surface's status: the beat playing and the one waiting, by name.
  const statusBeats = `${beatTitle(pattern, beat)} plays${queued !== null ? ` · ${beatTitle(pattern, queued)} ${left !== null ? `in ${Math.max(1, left)} ${left > 1 ? "beats" : "beat"}` : "next"}` : ""} · ${bars(current.bars)}`
  const infoRight = active.length ? fxLine
    : mode === "beats" ? `Swing ${props.swing} %`
    : mode === "tunings" ? `${voiceName(v)} ${tuneRange}`
    : `Vc ${(v < P ? "A" : "B") + pad2((v % P) + 1)} · ${voiceName(v)}`
  const lit = new Set(props.lit ?? [])
  const playing = !!props.transport?.playing
  // The playhead walks the beat playing: none while the editor shows the queued one.
  const playhead = playing && edited === beat ? props.playhead ?? null : null
  const pageText = `${P === 16 ? "Bar" : "Page"} ${page + 1}/${pages}`
  const functionName = FUNCTIONS.find(([id]) => id === fn)![1]
  const gridLabel = grid?.labels[grid.index]?.toLowerCase() ?? ""
  // Armed where this function records (its pads write hits); recording now takes REC on and playing.
  const armedHere = !!props.armed && allow.record
  const tapSounds = audition !== shift || (armedHere && !!props.recording && playing)
  const recordHint = !props.recording ? "Armed: records when REC is on" : playing ? `Recording into beat ${beat}` : "REC on: records while the transport plays"
  // What a tap does now, where Shift can flip it: a beat or a mute waits for the launch grid while the
  // transport runs (Shift: at once; with no grid, Shift waits for the next bar); a voice sounds by Audition.
  const gridSet = !!grid && !(grid.none ?? grid.index === 0)
  const when = !playing ? "now" : gridSet ? (shift ? "now" : `in ${gridLabel}`) : shift ? "next bar" : "now"
  const hints: Record<DrumPadFunction, string> = {
    voices: armedHere ? `${recordHint} · ${tapSounds ? "tap plays" : "tap silent"}` : tapSounds ? "Tap plays and selects" : "Tap selects, silent",
    beats: `Tap launches ${when}`,
    steps: "Tap to set · hold to edit on the knobs",
    tunings: armedHere ? `${recordHint} · ${voiceName(v)}, ${tuneRange}` : `${voiceName(v)} on every pad, ${tuneRange} · tap to play`,
    mutes: `Tap mutes ${when}`,
  }

  /** How a cell or pad looks: fill, text, its outline. */
  type Look = { bg?: string; fg?: string; ring?: "sel" | "dash" | "accent"; blink?: boolean; dim?: boolean }
  const velLook = (hit: DrumHit): Look => {
    const p = velocityShade(hit[2])
    return { bg: `color-mix(in oklab, var(--foreground) ${p}%, var(--background))`, fg: p > 55 ? "var(--background)" : "var(--foreground)" }
  }
  const LIT: Look = { bg: MODULE_ACCENT, fg: "var(--background)" }
  const INV: Look = { bg: "var(--foreground)", fg: "var(--background)" }
  const padAt = (k: number): { label: string; sub: string; title: string; look: Look; inert?: boolean; countdown?: boolean; beatIndex?: number } => {
    const i = off + k
    if (fn === "voices") {
      const look: Look = held.has(k) || lit.has(i) ? { ...LIT } : voices[i]?.muted ? { fg: fg(45), ring: "dash", bg: "transparent" } : {}
      if (i === v) look.ring = "sel"
      const note = noteName(voices[i]?.note ?? 36)
      const silent = !!voices[i]?.silent
      if (silent) look.dim = true
      // Before a synth a voice's name is its note: say it once.
      return {
        label: voiceName(i), sub: voiceName(i) === note ? "" : note,
        title: silent ? `${voiceName(i)} · the instrument has no sound on this key` : `${voiceName(i)} · tap to play`, look,
      }
    }
    if (fn === "beats") {
      const bl = drumBeat(pattern, i).bars
      // The pad shows the beat's name; its number moves under it. Without one it reads "Beat 7".
      const name = drumBeatName(pattern, i)
      const label = name || `Beat ${i + 1}`
      const full = name ? `Beat ${i + 1} · ${name}` : `Beat ${i + 1}`
      if (queued === i + 1) {
        return { label, sub: launchText, title: `${full} · waiting for the ${gridLabel || "launch grid"} · tap to stay on beat ${beat}`, look: { ...WAIT }, countdown: left !== null, beatIndex: i }
      }
      return { label, sub: name ? `${i + 1} · ${bars(bl)}` : bars(bl), title: `${full} · hold (or double-click, Ctrl+R) to name it`, look: i + 1 === beat ? { ...INV } : {}, beatIndex: i }
    }
    if (fn === "steps") {
      const step = page * P + k
      if (step >= L) return { label: "", sub: "", title: "", look: { bg: "transparent", ring: "dash" }, inert: true }
      const hit = track.get(step)
      let look: Look = hit ? velLook(hit) : {}
      if (playhead === step) look = hit ? { ...LIT } : { ...look, ring: "accent" }
      if (sel === step) look = { ...look, ring: "sel" }
      const sub = hit
        ? [hit[6] ? `${sgn(hit[6])} st` : "", hit[3] < 100 ? `${hit[3]} %` : "", hit[4] > 1 ? `×${hit[4]}` : "", hit[5] ? `${sgn(hit[5])} %` : ""].filter(Boolean).join(" ")
        : step % DRUM_STEPS_PER_BAR === 0 ? `bar ${step / DRUM_STEPS_PER_BAR + 1}` : ""
      return { label: String((step % DRUM_STEPS_PER_BAR) + 1), sub, title: `Step ${step + 1} · tap to set, hold to edit`, look }
    }
    if (fn === "tunings") {
      const t = semis(k)
      return { label: sgn(tuneSteps(k)), sub: noteName(tuneNote(k)), title: `${voiceName(v)} ${sgn(t)} st, ${noteName(tuneNote(k))} · tap to play`, look: held.has(k) ? { ...LIT } : {} }
    }
    const muted = voices[i]?.muted
    if (voices[i]?.mutePending) {
      return { label: voiceName(i), sub: launchText, countdown: left !== null, title: `${voiceName(i)} · ${muted ? "mutes" : "unmutes"} on the ${gridLabel || "launch grid"}`, look: { ...WAIT, fg: muted ? fg(60) : undefined } }
    }
    const look: Look = muted ? { bg: "transparent", fg: fg(45), ring: "dash" } : lit.has(i) ? { ...LIT } : {}
    return { label: voiceName(i), sub: muted ? "muted" : "on", title: `${voiceName(i)} · tap to mute or unmute`, look }
  }

  /** The screen's cells: 16 steps of the page's bar in Steps and Euclid, else one per pad. */
  const cells: { label: string; look: Look; press?: () => void; title?: string }[] = []
  if (mode === "steps" || mode === "euclid") {
    const onsets = drumEuclid(gen.hits, DRUM_STEPS_PER_BAR, gen.rotate)
    const bar = Math.floor((page * P) / DRUM_STEPS_PER_BAR)
    for (let j = 0; j < DRUM_STEPS_PER_BAR; j += 1) {
      const step = bar * DRUM_STEPS_PER_BAR + j
      const hit = track.get(step)
      let look: Look = {}
      if (mode === "euclid") look = onsets[j] ? INV : {}
      else {
        if (hit) look = velLook(hit)
        if (sel === step) look = { ...LIT }
        if (playhead === step) look = { ...look, ring: "accent" }
      }
      cells.push({ label: String(j + 1), look, press: mode === "euclid" ? undefined : () => (hit ? setSel(step) : toggleStep(step)) })
    }
  } else {
    for (let k = 0; k < P; k += 1) {
      const i = off + k
      if (mode === "voices") cells.push({ label: voiceName(i), look: i === v ? LIT : voices[i]?.muted ? { fg: fg(45), dim: true } : lit.has(i) ? { ring: "accent" } : {}, press: () => setVoice(i) })
      // Only the number fits a cell: the name shows on hover.
      else if (mode === "beats") cells.push({ label: `Bt ${pad2(i + 1)}`, title: drumBeatName(pattern, i) ? `${i + 1} · ${drumBeatName(pattern, i)}` : undefined, look: i + 1 === beat ? INV : queued === i + 1 ? WAIT : {}, press: () => pickBeat(i + 1) })
      else if (mode === "tunings") cells.push({ label: noteName(tuneNote(k)), look: held.has(k) ? LIT : {} })
      else cells.push({ label: voiceName(i), look: voices[i]?.muted ? { bg: fg(10), fg: fg(45), dim: true } : lit.has(i) ? { ring: "accent" } : {}, press: () => setMute(i, !voices[i]?.muted) })
    }
  }

  // Hardware: a value per control id, as a press, a turn or a strike would act.
  const lastMidi = React.useRef(new Map<string, number>())
  const settle = React.useRef(new Map<string, ReturnType<typeof setTimeout>>())
  React.useEffect(() => () => settle.current.forEach(clearTimeout), [])
  /** A knob turned from hardware: live while it moves, one commit once it rests. */
  const sweep = (id: string, x: number, set?: (value: number, commit: boolean) => void) => {
    if (!set) return
    set(x, false)
    clearTimeout(settle.current.get(id))
    settle.current.set(id, setTimeout(() => { settle.current.delete(id); set(x, true) }, 250))
  }
  const act = (id: string, value: number) => {
    const prev = lastMidi.current.get(id) ?? 0
    lastMidi.current.set(id, value)
    const pad = /^pad\.(\d+)$/.exec(id)
    if (pad) {
      const k = Number(pad[1]) - 1
      if (k >= P) return
      if (value > 0 && prev === 0) padDown(k, Math.max(1, Math.min(127, Math.round(value))))
      else if (value === 0 && prev > 0) padUp(k)
      return
    }
    if (!interactive) return
    const at = value / 127
    const soft = /^soft\.(\d)$/.exec(id)
    if (soft) {
      const sk = softs[Number(soft[1]) - 1]
      if (sk && !sk.disabled && !sk.locked) sweep(id, Math.round(sk.min + at * (sk.max - sk.min)), sk.set)
      return
    }
    const gen = /^gen\.(hits|rotate|chance|mutate)$/.exec(id)
    if (gen) {
      const field = gen[1] as GenKey
      if (canGenerate && !isDriven(GEN_FIELD[field])) sweep(id, Math.round(at * { hits: 16, rotate: 15, chance: 100, mutate: 100 }[field]), genSet(field))
      return
    }
    const fx = /^fx([12])\.(type|amount|latch)$/.exec(id)
    if (fx) {
      const i = (Number(fx[1]) - 1) as 0 | 1
      if (fx[2] === "type") {
        const type = DRUM_FX[Math.min(DRUM_FX.length - 1, Math.floor(at * DRUM_FX.length))]
        if (type !== strips[i].type) props.onStripTypeChange?.(i, type)
      } else if (fx[2] === "amount") {
        if (!isDriven(`fx${i + 1}Amount`)) sweep(id, Math.round(at * 100), (x, done) => props.onStripAmountChange?.(i, x, done))
      } else if (prev < 64 && value >= 64 && !isDriven(`fx${i + 1}Latch`)) {
        setLatch(i, !latch[i])
        if (latch[i] && strips[i].amount > 0) props.onStripAmountChange?.(i, 0, true)
      }
      return
    }
    if (id === "swing") {
      if (!isDriven("swing")) sweep(id, Math.round(50 + at * 25), valueSet("swing"))
      return
    }
    // Shift from hardware is held: on while the control is down.
    if (id === "shift") { setShiftControl(value >= 64); return }
    if (!(prev < 64 && value >= 64)) return
    const picked = /^fn\.(\w+)$/.exec(id)
    if (picked) {
      const next = FUNCTIONS.find(([f]) => f === picked[1])?.[0]
      if (next) pickFunction(next)
      return
    }
    if (id === "roll") { if (!isDriven(rollSwitch.id)) rollSwitch.set?.(!rollSwitch.on) }
    else if (id === "bank") { if (allow.bank) setBank(x => (x ? 0 : 1)) }
    else if (id === "page.prev" || id === "page.next") { if (allow.page && pages > 1) movePage(id === "page.prev" ? -1 : 1) }
    else if (id === "softKey") softKey.press()
    else if (id === "euclid") { if (canGenerate && !isDriven("euclid")) toggleEuclid() }
    else if (id === "apply") applyEuclid()
    else if (id === "mutate") mutate()
    else if (id === "undo") doUndo()
  }
  React.useLayoutEffect(() => {
    if (props.control) props.control.current = { act }
  })
  const tp = (id: string) => props.targetProps?.(id)

  return {
    tp,
    P, interactive, fn, pickFunction, allow, canGenerate, armedHere, rollSwitch, euclid, setEuclid, bank, setBank, page, pages, pageText, movePage, voice: v, voiceName,
    accent, setAccent, latch, setLatch, holds, gen, genVoice: gv, genSoft, genPreview, toggleEuclid, isDriven, softs, softKey, screenTitle, infoLeft, infoRight, fxActive: active.length > 0,
    fxLine, fxTags: active.map(o => `FX${o.i + 1}`), cells, padAt, padDown, padUp, hints, functionName, edited,
    shift, shiftButton, statusBeats, naming, startNaming, finishNaming, onKeyDown,
    applyEuclid, mutate, canMutate, applyAndShow, mutateAndShow, copy, paste, erase, doUndo, hasUndo: !!undo.current,
    wholeBeat, hasClip: !!(wholeBeat ? clip.current.beat : clip.current.row),
  }
}

type Editor = ReturnType<typeof useDrumEditor>
type Look = ReturnType<Editor["padAt"]>["look"]

/** A pad or cell's inline look: its fill, its text, its outline. */
const lookStyle = (look: Look, rest = fg(10)): React.CSSProperties => ({
  background: look.bg ?? rest,
  color: look.fg ?? "var(--foreground)",
  outline: look.ring === "sel" ? `2px solid ${MODULE_ACCENT}` : look.ring === "dash" ? `1px dashed ${fg(40)}` : look.ring === "accent" ? `1px solid ${MODULE_ACCENT}` : "none",
  outlineOffset: look.ring === "sel" ? -2 : -1,
  textDecoration: look.dim ? "line-through" : undefined,
})

/** A soft knob: the modules' knob (a soft disc, no compass rose), under the host's badge when it sets a parameter. */
function SoftKnob({ soft, size = 36, interactive, overlay, menu }: { soft: Soft; size?: number; interactive: boolean; overlay?: DrumSequencerProps["controlOverlay"]; menu?: DrumSequencerProps["onControlMenu"] }) {
  if (!soft) return <span style={{ width: size, height: size }} />
  const control: ModulePanelControl = {
    id: soft.param ?? soft.label, label: soft.label, value: soft.value, min: soft.min, max: soft.max, step: 1, precision: 0, locked: soft.locked,
    onValueChange: x => soft.set?.(x, false), onValueCommit: x => soft.set?.(x, true),
  }
  const knob = soft.param && menu
    ? <span className="flex" onContextMenu={e => menu(control, e)}><ModuleKnob control={control} size={size} disabled={!interactive || soft.disabled} /></span>
    : <ModuleKnob control={control} size={size} disabled={!interactive || soft.disabled} />
  return soft.param && overlay ? <ModuleControlOverlay overlay={overlay(control)}>{knob}</ModuleControlOverlay> : knob
}

/** A two-state switch (Roll, Euclid) as `switchOverlay` names it. */
const switchOf = (id: string, label: string, on: boolean): ModulePanelSwitch =>
  ({ kind: "modes", modes: { id, label, value: on ? "on" : "off", options: [{ value: "off", label: `${label} · off` }, { value: "on", label: `${label} · on` }] } })

/** A switch button under the host's badge. */
function SwitchOverlay({ props, id, label, on, children }: { props: DrumSequencerProps; id: string; label: string; on: boolean; children: React.ReactNode }) {
  const overlay = props.switchOverlay?.(switchOf(id, label, on))
  return <ModuleControlOverlay overlay={overlay} bleed={2}>{children}</ModuleControlOverlay>
}

/**
 * A strip held: the amount follows the pointer along it (across, or up) while it is down, and on
 * release commits what it reached when `latched()` says so then, else 0.
 */
function pressStrip(event: React.PointerEvent<HTMLElement>, across: boolean, change: (amount: number, commit: boolean) => void, latched: () => boolean) {
  event.preventDefault()
  const box = event.currentTarget.getBoundingClientRect()
  const amount = (e: { clientX: number; clientY: number }) => Math.round(100 * Math.max(0, Math.min(1, across ? (e.clientX - box.left) / box.width : 1 - (e.clientY - box.top) / box.height)))
  let last = amount(event)
  change(last, false)
  const move = (e: PointerEvent) => { last = amount(e); change(last, false) }
  const up = () => {
    window.removeEventListener("pointermove", move)
    window.removeEventListener("pointerup", up)
    window.removeEventListener("pointercancel", up)
    change(latched() ? last : 0, true)
  }
  window.addEventListener("pointermove", move)
  window.addEventListener("pointerup", up)
  window.addEventListener("pointercancel", up)
}

/** The real-time FX strips: an effect menu, a touch strip (vertical or across), Latch. */
function Strips({ props, ed, layout }: { props: DrumSequencerProps; ed: Editor; layout: "surface" | "phone" }) {
  const [menu, setMenu] = React.useState<number | null>(null)
  const box = React.useRef<HTMLSpanElement>(null)
  // An open menu closes on a press anywhere else, or Escape.
  React.useEffect(() => {
    if (menu === null) return
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setMenu(null) }
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(null) }
    window.addEventListener("pointerdown", down)
    window.addEventListener("keydown", key)
    return () => { window.removeEventListener("pointerdown", down); window.removeEventListener("keydown", key) }
  }, [menu])
  const across = layout === "phone"
  // A drag's release reads the latch as it is then (a toggle may flip it mid-gesture).
  const latched = React.useRef(ed.latch)
  latched.current = ed.latch
  const touch = (i: 0 | 1, event: React.PointerEvent<HTMLElement>) => {
    // The primary button only: a right-click is the host's menu, never a move.
    if (!ed.interactive || event.button !== 0 || ed.isDriven(`fx${i + 1}Amount`)) return
    // With Shift on (the key, or the host's Shift), a press turns the latch on or off, as on the screen.
    if ((event.shiftKey || !!props.shift) && !ed.isDriven(`fx${i + 1}Latch`)) {
      event.preventDefault()
      const next = !latched.current[i]
      ed.setLatch(i, next)
      if (!next && props.strips[i].amount > 0) props.onStripAmountChange?.(i, 0, true)
      return
    }
    pressStrip(event, across, (amount, commit) => props.onStripAmountChange?.(i, amount, commit), () => latched.current[i])
  }
  const h = layout === "surface" ? 32 : 40
  return (
    <>
      {props.strips.map((strip, n) => {
        const i = n as 0 | 1
        const fill = `color-mix(in oklch, ${MODULE_ACCENT} 50%, transparent)`
        const on = strip.amount > 0
        const assign = (
          <span className="relative flex" ref={menu === i ? box : undefined}>
            <FlatButton
              {...ed.tp(`fx${i + 1}.type`)}
              title={`FX ${i + 1}: pick its effect`}
              aria-haspopup="menu"
              aria-expanded={menu === i}
              className="w-full justify-between gap-0.5 overflow-hidden pr-0.5 pl-1"
              style={{ height: h, fontSize: 11.5, boxShadow: `inset 0 -1px 0 ${fg(35)}` }}
              disabled={!ed.interactive}
              onClick={() => setMenu(menu === i ? null : i)}
            >
              <span className="min-w-0 overflow-hidden text-ellipsis">{FX_NAMES[strip.type]}</span>
              <ChevronDown aria-hidden="true" className="flex-none" width={15} height={15} strokeWidth={2.2} style={{ transform: menu === i ? "rotate(180deg)" : undefined }} />
            </FlatButton>
            {menu === i && (
              <div role="menu" className={cn("absolute left-0 z-20 flex min-w-[140px] flex-col border bg-background py-1", across ? "bottom-full" : "top-full")} style={{ borderColor: fg(22) }}>
                {DRUM_FX.map(type => (
                  <button
                    key={type}
                    type="button"
                    role="menuitem"
                    className="cursor-pointer border-0 bg-transparent px-2.5 py-1.5 text-left text-[11px] whitespace-nowrap"
                    style={{ color: type === strip.type ? MODULE_ACCENT : "var(--foreground)" }}
                    onClick={() => { props.onStripTypeChange?.(i, type); setMenu(null) }}
                  >
                    {FX_NAMES[type]}
                  </button>
                ))}
              </div>
            )}
          </span>
        )
        const pct = `${strip.amount}%`
        const pad = (
          <span
            {...ed.tp(`fx${i + 1}.amount`)}
            role="slider"
            aria-label={`FX ${i + 1} amount`}
            data-hint={`FX ${i + 1}: press and slide to bend the notes by ${FX_NAMES[strip.type]}; let go and it falls back to 0 (unless Latch; Shift+press turns Latch on or off)`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={strip.amount}
            onPointerDown={e => touch(i, e)}
            onContextMenu={e => props.onControlMenu?.({ id: `fx${i + 1}Amount`, label: `FX ${i + 1} amount`, value: strip.amount, min: 0, max: 100 }, e)}
            className="relative flex-1 touch-none select-none overflow-hidden"
            style={{ background: fg(8), minHeight: across ? undefined : 80, height: across ? 40 : undefined, cursor: across ? "ew-resize" : "ns-resize" }}
          >
            <span className="absolute" style={across ? { top: 0, bottom: 0, left: 0, width: pct, background: fill } : { left: 0, right: 0, bottom: 0, height: pct, background: fill }} />
            {on && <span className="absolute" style={across ? { top: 0, bottom: 0, left: pct, width: 2, background: MODULE_ACCENT } : { left: 0, right: 0, bottom: pct, height: 2, background: MODULE_ACCENT }} />}
            <span className="absolute text-[10.5px] font-bold" style={across ? { left: 7, top: "50%", transform: "translateY(-50%)" } : { left: 5, top: 4 }}>FX{i + 1}</span>
            <span className="absolute text-[10.5px]" style={across ? { right: 7, top: "50%", transform: "translateY(-50%)" } : { left: 5, bottom: 4 }}>{fxReading(strip)}</span>
          </span>
        )
        const latchKey = `fx${i + 1}Latch`
        const latch = (
          <SwitchOverlay props={props} id={latchKey} label={`FX ${i + 1} latch`} on={ed.latch[i]}>
            <FlatButton
              {...ed.tp(`fx${i + 1}.latch`)}
              on={ed.latch[i]}
              title={`Let go, FX ${i + 1} keeps its amount`}
              disabled={!ed.interactive || ed.isDriven(latchKey)}
              className="w-full"
              style={{ height: h, fontSize: 12 }}
              onClick={() => {
                const next = !ed.latch[i]
                ed.setLatch(i, next)
                if (!next && strip.amount > 0) props.onStripAmountChange?.(i, 0, true)
              }}
            >
              Latch
            </FlatButton>
          </SwitchOverlay>
        )
        const key = `fx${i + 1}Amount`
        const overlay = props.controlOverlay?.({ id: key, label: `FX ${i + 1} amount`, value: strip.amount, min: 0, max: 100, locked: ed.isDriven(key) })
        const strip_ = overlay ? <ModuleControlOverlay overlay={overlay} className={across ? "min-w-0" : "min-h-0 flex-1"}>{pad}</ModuleControlOverlay> : pad
        return across ? (
          <div key={i} className="grid gap-[3px]" style={{ gridTemplateColumns: "80px minmax(0,1fr) 56px" }}>{assign}{strip_}{latch}</div>
        ) : (
          <div key={i} className="flex min-w-0 flex-1 flex-col gap-1">{assign}{strip_}{latch}</div>
        )
      })}
    </>
  )
}

/**
 * Shift: one modifier for the whole surface. While it is on, a tap does the other thing: a beat or a
 * mute skips the launch grid (or, with no grid, waits for the next bar), a voice flips Audition. Hold
 * it, or tap it to keep it on; the Shift key does the same. It rests where a tap has nothing to flip.
 */
function ShiftButton({ ed, className, target }: { ed: Editor; className?: string; target?: Record<string, string> }) {
  return (
    <FlatButton
      {...target}
      {...ed.shiftButton}
      on={ed.shift}
      disabled={!ed.interactive || !ed.allow.shift}
      title={ed.allow.shift ? "Shift flips what a tap does: hold it, or tap to keep it on (the Shift key too)" : "Shift works in Beats, Mutes and Sound"}
      className={cn("touch-none select-none", className)}
    >
      Shift
    </FlatButton>
  )
}

function Pads({ props, ed, cols, height, gap = 4, className }: { props: DrumSequencerProps; ed: Editor; cols: number; height?: number; gap?: number; className?: string }) {
  return (
    <div data-slot="drum-pads" className={cn("grid min-h-0", className)} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap, gridAutoRows: height ? height : "minmax(0, 1fr)" }}>
      {Array.from({ length: ed.P }, (_, k) => {
        const pad = ed.padAt(k)
        // The beat being named: its pad is a field until Enter, Esc or a tap elsewhere.
        if (pad.beatIndex !== undefined && ed.naming === pad.beatIndex) {
          return (
            <div key={k} data-slot="drum-pad-name" className="flex min-h-0 min-w-0 flex-col items-start justify-between gap-0.5 overflow-hidden px-[7px] py-1.5" style={{ background: fg(10), outline: `1px solid ${MODULE_ACCENT}`, outlineOffset: -1 }}>
              <input
                autoFocus
                maxLength={DRUM_BEAT_NAME_LENGTH}
                defaultValue={drumBeatName(props.pattern, pad.beatIndex)}
                placeholder={`Beat ${pad.beatIndex + 1}`}
                aria-label={`Name beat ${pad.beatIndex + 1}`}
                onFocus={e => e.currentTarget.select()}
                onKeyDown={e => {
                  e.stopPropagation()
                  if (e.key === "Enter") ed.finishNaming(e.currentTarget.value)
                  if (e.key === "Escape") ed.finishNaming(null)
                }}
                onBlur={e => ed.finishNaming(e.currentTarget.value)}
                className="box-border w-full min-w-0 px-0.5 py-px font-sans text-[11px] font-bold text-foreground outline-none"
                style={{ background: "var(--background)", border: `1px solid ${MODULE_ACCENT}` }}
              />
              <span className="max-w-full overflow-hidden text-[9.5px] whitespace-nowrap">{pad.beatIndex + 1}</span>
            </div>
          )
        }
        // A Mutes pad is its voice's mute switch: a toggle can flip it (and then owns it).
        const muteKey = ed.fn === "mutes" ? `mute${pad2(ed.bank * ed.P + k + 1)}` : null
        const button = (
          <button
            key={k}
            type="button"
            {...ed.tp(`pad.${k + 1}`)}
            data-hint={pad.title || undefined}
            aria-label={pad.title || undefined}
            disabled={!ed.interactive || pad.inert || (!!muteKey && ed.isDriven(muteKey))}
            onPointerDown={e => { if (!ed.interactive) return; e.currentTarget.setPointerCapture?.(e.pointerId); ed.padDown(k, undefined, e.pointerType === "touch") }}
            onDoubleClick={pad.beatIndex !== undefined ? () => ed.startNaming(pad.beatIndex!) : undefined}
            onPointerUp={() => ed.padUp(k)}
            onPointerCancel={() => ed.padUp(k)}
            onContextMenu={e => e.preventDefault()}
            className={cn("relative flex min-h-0 min-w-0 cursor-pointer touch-none select-none flex-col items-start justify-between gap-0.5 overflow-hidden border-0 px-[7px] py-1.5 text-left font-sans transition-[background] duration-75 disabled:cursor-default", pad.look.blink && "animate-pulse")}
            style={lookStyle(pad.look)}
          >
            <span className="max-w-full overflow-hidden text-[11px] font-bold text-ellipsis whitespace-nowrap">{pad.label}</span>
            <span className={cn("max-w-full overflow-hidden whitespace-nowrap", pad.countdown ? "text-[15px] leading-none font-bold" : "text-[9.5px]")} style={pad.countdown ? { color: MODULE_ACCENT } : undefined}>{pad.sub}</span>
          </button>
        )
        if (!muteKey) return button
        const overlay = props.switchOverlay?.(switchOf(muteKey, `${pad.label} mute`, !!props.voices[ed.bank * ed.P + k]?.muted))
        return overlay ? <ModuleControlOverlay key={k} overlay={overlay} className="min-h-0 min-w-0 [&>span>button]:size-full">{button}</ModuleControlOverlay> : button
      })}
    </div>
  )
}

/**
 * A screen cell's look in the module screens' language: black, the accent for what is on or picked,
 * the ink dimmed for what is set (a step by its velocity), an accent outline for the playhead or a
 * wait.
 */
const screenCell = (look: Look): React.CSSProperties => {
  const on = look.bg === MODULE_ACCENT || look.bg === "var(--foreground)"
  const set = !on && !!look.bg && look.bg !== "transparent"
  return {
    background: on ? MODULE_ACCENT : set ? `color-mix(in oklch, ${MODULE_ACCENT} 38%, transparent)` : fg(6),
    color: on ? "var(--background)" : look.dim ? fg(35) : set ? "var(--foreground)" : fg(62),
    outline: look.ring === "sel" || look.ring === "accent" ? `1px solid ${MODULE_ACCENT}` : look.ring === "dash" ? `1px dashed ${fg(35)}` : "none",
    outlineOffset: -1,
    textDecoration: look.dim ? "line-through" : undefined,
  }
}

/**
 * The module's right column, as the play surface lays it out: a module screen (the panels' and the
 * monitor's language: black, a muted header with the state in the accent, the pads' cells, the
 * readouts), its four dynamic knobs under it, and Generate at the bottom.
 */
function Screen({ props, ed, generate, onFold }: { props: DrumSequencerProps; ed: Editor; generate?: React.ReactNode; onFold: () => void }) {
  const muted = fg(55)
  return (
    <div data-slot="drum-screen" className="flex min-h-0 flex-none flex-col gap-2 overflow-hidden px-[11px] pt-2 pb-[9px]" style={{ width: 380, background: fg(4.5) }}>
      <span className="flex h-3.5 flex-none items-center gap-1">
        <span className="text-[10px] whitespace-nowrap" style={{ color: muted }}>{SIDE_TITLE}</span>
        <button type="button" aria-label={`Fold ${SIDE_TITLE.toLowerCase()}`} data-hint={`Fold ${SIDE_TITLE.toLowerCase()}`} onClick={onFold} className="ml-auto flex size-3.5 cursor-pointer items-center justify-center border-0 bg-transparent p-0" style={{ color: fg(60) }}>
          <ChevronRight width={10} height={10} strokeWidth={1.4} />
        </button>
      </span>
      <div data-slot="drum-screen-box" className="flex flex-none flex-col border bg-background" style={{ borderColor: "transparent" }}>
        <div className="flex items-baseline justify-between gap-2 px-2 pt-[5px] pb-[3px] text-[10px] leading-[1.3] tabular-nums whitespace-nowrap">
          <span className="overflow-hidden text-ellipsis" style={{ color: muted }}>{ed.infoLeft}</span>
          <span className="flex-none overflow-hidden text-ellipsis" style={{ color: ed.fxActive ? MODULE_ACCENT : muted }}>{ed.infoRight}</span>
        </div>
        <div className="grid grid-cols-8 gap-px px-2" style={{ gridAutoRows: 26 }}>
          {ed.cells.map((cell, i) => (
            <button
              key={i}
              type="button"
              disabled={!ed.interactive || !cell.press}
              onClick={cell.press}
              data-hint={cell.title}
              className={cn("flex min-w-0 cursor-pointer items-center justify-center overflow-hidden border-0 px-[3px] text-[10.5px] text-ellipsis whitespace-nowrap disabled:cursor-default", cell.look.blink && "animate-pulse")}
              style={screenCell(cell.look)}
            >
              {cell.label}
            </button>
          ))}
        </div>
        <div className="flex items-baseline justify-between gap-2 px-2 pt-[4px] pb-[5px] text-[10px] leading-[1.3] tabular-nums whitespace-nowrap">
          <button type="button" disabled={!ed.interactive} onClick={ed.softKey.press} className="cursor-pointer overflow-hidden border-0 bg-transparent p-0 text-left text-ellipsis whitespace-nowrap disabled:cursor-default" style={{ color: MODULE_ACCENT }}>
            {ed.softKey.label}
          </button>
          <span className="flex flex-none gap-2.5" style={{ color: muted }}>
            <span>{props.transport ? `${props.transport.tempo.toFixed(1)} BPM` : "—"}</span>
            <span>{props.transport?.position ?? "—"}</span>
            <span>{ed.screenTitle}</span>
          </span>
        </div>
      </div>
      <div className="grid flex-none grid-cols-4">
        {ed.softs.map((soft, i) => (
          <span key={i} className="flex min-w-0 flex-col items-center gap-0.5" style={{ opacity: soft?.disabled ? 0.45 : 1 }}>
            <SoftKnob soft={soft} size={32} interactive={ed.interactive} overlay={props.controlOverlay} menu={props.onControlMenu} />
            <span className="max-w-full overflow-hidden text-[9.5px] leading-tight text-ellipsis whitespace-nowrap" style={{ color: muted }}>{soft?.label ?? ""}</span>
            <span className="max-w-full overflow-hidden text-[11px] leading-tight text-ellipsis whitespace-nowrap tabular-nums">{soft?.reading ?? ""}</span>
          </span>
        ))}
      </div>
      {generate}
    </div>
  )
}

/** The drawer's folding right column: the pads' display, its knobs and Generate. */
const SIDE_TITLE = "Knobs · Generate"

/** The module's Generate knobs: label, field, max, unit. */
const gens: ReadonlyArray<[string, "hits" | "rotate" | "chance" | "mutate", number, string]> = [
  ["Hits", "hits", 16, ""], ["Rotate", "rotate", 15, ""], ["Chance", "chance", 100, " %"], ["Mutate", "mutate", 100, " %"],
]

/** A row of a group: its title (hidden in a short drawer) and its buttons. */
function Group({ title, titles, children }: { title: string; titles: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-auto flex-col overflow-hidden", titles ? "gap-1.5 px-[11px] pt-2 pb-[9px]" : "gap-1 px-[9px] py-1.5")} style={{ background: fg(4.5) }}>
      {titles && <span className="text-[10px] whitespace-nowrap" style={{ color: fg(45) }}>{title}</span>}
      <div className="flex items-center gap-1">{children}</div>
    </div>
  )
}

export type DrumSequencerModuleProps = DrumSequencerProps & {
  /** The drawer's height: under 300 px the group and pad titles hide. */
  drawerHeight?: number
  /**
   * The right column (the pads' display, its knobs and Generate) open, when the host keeps it (so it
   * stays as left across remounts); without it the module keeps its own, folded at first. It opens on
   * its own while the host lays mapping badges and when a held step pad picks a step to edit.
   */
  knobsOpen?: boolean
  onKnobsOpenChange?: (open: boolean) => void
}

/**
 * A drum sequencer's module body, for a ModulePanel's `children`: its screen (the real-time FX
 * strips, Swing, the beats and the grid), the pad function and edit groups over the pads, and a right
 * column (the pads' display, its four soft knobs and Generate) folded behind a "Knobs · Generate" tab
 * until opened (it opens on its own while mapping and for a held step pad).
 * Pads change job with the function: play voices, pick beats, set steps (hold to select), play
 * tunings, mute. It plays nothing: the host owns the values and the pattern, and every edit is one
 * commit.
 */
export function DrumSequencerModule({ className, drawerHeight = 368, knobsOpen, onKnobsOpenChange, ...props }: DrumSequencerModuleProps) {
  const ed = useDrumEditor(props)
  // The right column starts folded: the panel then fits the room it had before the screen came.
  const [ownOpen, setOwnOpen] = React.useState(false)
  const setSideOpen = (open: boolean) => { if (onKnobsOpenChange) onKnobsOpenChange(open); else setOwnOpen(open) }
  // A held step pad edits on the knobs: they open for it.
  const lastHolds = React.useRef(ed.holds)
  React.useEffect(() => {
    if (ed.holds === lastHolds.current) return
    lastHolds.current = ed.holds
    if (!(knobsOpen ?? ownOpen)) setSideOpen(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new hold opens it
  }, [ed.holds])
  // Mapping (the host's badges over controls), every control must be in view.
  const sideOpen = (knobsOpen ?? ownOpen) || !!props.controlOverlay || !!props.switchOverlay
  // The screen column's width, set in px from its height (as the panel sets every screen's): a width
  // drawn from an aspect ratio alone doesn't count when the panel sizes itself to its content.
  const column = React.useRef<HTMLDivElement>(null)
  const [columnWidth, setColumnWidth] = React.useState(Math.max(0, Math.round((drawerHeight - 40) * SIDE_RATIO)))
  React.useLayoutEffect(() => {
    const el = column.current
    if (!el) return
    const read = () => { const h = el.clientHeight; if (h > 0) setColumnWidth(Math.round(h * SIDE_RATIO)) }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const titles = drawerHeight >= 300
  const btn = "h-[26px] px-[9px] text-[11px]"
  const icon = "h-[26px] w-7 p-0"
  const editWhat = ed.wholeBeat ? `beat ${ed.edited}` : ed.voiceName(ed.voice)
  const generate = (
    <div data-slot="drum-generate" className="mt-auto flex flex-none flex-col gap-1.5 border-t pt-2" style={{ borderColor: fg(10) }}>
      {titles && <span className="text-[10px] whitespace-nowrap" style={{ color: fg(45) }}>{ed.canGenerate ? `Generate · ${ed.voiceName(ed.genVoice)}` : "Generate · in Sound or Steps"}</span>}
      <div className="flex items-center gap-1">
        <SwitchOverlay props={props} id="euclid" label="Euclid" on={ed.gen.on}>
          <FlatButton on={ed.gen.on} className={btn} title={`Play ${ed.voiceName(ed.genVoice)}'s row as the Euclid rhythm, live`} disabled={!ed.interactive || ed.isDriven("euclid") || !ed.canGenerate} onClick={ed.toggleEuclid}>Euclid</FlatButton>
        </SwitchOverlay>
        <span className="flex-1" />
        <FlatButton className={btn} title={`Write the rhythm into ${ed.voiceName(ed.genVoice)}'s row`} disabled={!ed.interactive || !ed.canGenerate} onClick={ed.applyAndShow}>Apply</FlatButton>
        <FlatButton className={btn} title={ed.canMutate ? `Nudge ${ed.voiceName(ed.voice)}'s hits by the Mutate amount` : ed.gen.on ? "Live Euclid mutates by the Mutate knob" : "Mutate works in Sound or Steps"} disabled={!ed.interactive || !ed.canMutate} onClick={ed.mutateAndShow}>Mutate</FlatButton>
      </div>
      <div className="grid grid-cols-4">
        {gens.map(([label, field, max, unit]) => {
          const soft = ed.genSoft(label, field, max, unit, ed.genPreview(field))!
          return (
            <span key={field} className="flex min-w-0 items-center gap-1" style={{ opacity: soft.disabled ? 0.45 : 1 }}>
              <SoftKnob soft={soft} size={28} interactive={ed.interactive} overlay={props.controlOverlay} menu={props.onControlMenu} />
              <span className="flex min-w-0 flex-col leading-none">
                <span className="text-[9px] whitespace-nowrap" style={{ color: fg(50) }}>{label}</span>
                <span className="text-[11px] whitespace-nowrap">{soft.reading}</span>
              </span>
            </span>
          )
        })}
      </div>
    </div>
  )
  return (
    <div data-slot="drum-sequencer" onKeyDown={ed.onKeyDown} className={cn("flex min-h-0 flex-1 gap-0.5 p-0.5 font-sans text-foreground tabular-nums", className)}>
      {/* The module's screen, as every module's in the drawer: a column at the left, 1.5 × its height. */}
      <div ref={column} data-slot="drum-sequencer-screen-column" className="flex-none self-stretch" style={{ width: columnWidth }}>
        <DrumSequencerScreen {...(ed.interactive ? props : { ...props, ...SCREEN_READS_ONLY })} latch={ed.latch} onLatchChange={ed.interactive ? ed.setLatch : undefined} bypassed={props.disabled} />
      </div>

      <div className="flex min-w-0 flex-none flex-col gap-0.5" style={{ width: 660 }}>
        <div className="flex flex-none gap-0.5">
          <Group title="Pad function" titles={titles}>
            {FUNCTIONS.map(([id, label], i) => (
              <FlatButton key={id} title={FUNCTION_HINTS[id]} on={ed.fn === id && !ed.euclid} className={cn(btn, i === NOTES_FROM && "ml-2")} onClick={() => ed.pickFunction(id)}>{label}</FlatButton>
            ))}
          </Group>
          <Group title="Pad options" titles={titles}>
            <SwitchOverlay props={props} id={ed.rollSwitch.id} label={ed.rollSwitch.label} on={ed.rollSwitch.on}>
              <FlatButton on={ed.rollSwitch.on} className={btn} title={ed.rollSwitch.title} disabled={!ed.interactive || ed.isDriven(ed.rollSwitch.id) || !ed.rollSwitch.set} onClick={() => ed.rollSwitch.set?.(!ed.rollSwitch.on)}>{ed.rollSwitch.label}</FlatButton>
            </SwitchOverlay>
            <FlatButton on={ed.accent} className={btn} title={ed.allow.accent ? "Accent: the pads play, and set steps, at full velocity" : "Accent works in Sound, Steps and Tunings"} disabled={!ed.allow.accent} onClick={() => ed.setAccent(a => !a)}>Accent</FlatButton>
            <FlatButton on={ed.bank === 1} className={btn} title={ed.allow.bank ? `Bank B: the pads reach ${ed.fn === "beats" ? "beats" : "voices"} ${ed.P + 1}–${2 * ed.P}` : "Bank B works in Beats, Mutes and Sound"} disabled={!ed.allow.bank} onClick={() => ed.setBank(b => (b ? 0 : 1))}>Bank B</FlatButton>
          </Group>
          <Group title="Page" titles={titles}>
            <FlatButton title="Previous page" aria-label="Previous page" className={icon} disabled={ed.pages < 2 || !ed.allow.page} onClick={() => ed.movePage(-1)}><ChevronLeft width={14} height={14} strokeWidth={1.4} /></FlatButton>
            <span className="flex h-[26px] min-w-[58px] items-center justify-center px-1 text-[11px] whitespace-nowrap" style={{ color: ed.allow.page ? undefined : fg(40) }}>{ed.allow.page ? ed.pageText : "—"}</span>
            <FlatButton title="Next page" aria-label="Next page" className={icon} disabled={ed.pages < 2 || !ed.allow.page} onClick={() => ed.movePage(1)}><ChevronRight width={14} height={14} strokeWidth={1.4} /></FlatButton>
          </Group>
        </div>
        <div className="flex flex-none gap-0.5">
          <Group title={ed.allow.edit ? `Edit · ${editWhat}` : "Edit"} titles={titles}>
            <FlatButton className={btn} title={`Copy ${editWhat}`} disabled={!ed.allow.edit} onClick={ed.copy}>Copy</FlatButton>
            <FlatButton className={btn} title={`Paste into ${editWhat}`} disabled={!ed.interactive || !ed.hasClip || !ed.allow.edit} onClick={ed.paste}>Paste</FlatButton>
            <FlatButton className={btn} title={`Erase ${editWhat}`} disabled={!ed.interactive || !ed.allow.edit} onClick={ed.erase}>Erase</FlatButton>
            <FlatButton className={btn} title="Undo the last edit" disabled={!ed.interactive || !ed.hasUndo} onClick={ed.doUndo}>Undo</FlatButton>
          </Group>
          {/* Shift and what a tap does now: beside Edit, where the row has room at every drawer height. */}
          <Group title="Tap" titles={titles}>
            <ShiftButton ed={ed} className={btn} />
            <span data-slot="drum-tap-readout" className="min-w-0 overflow-hidden pl-1 text-[11px] text-ellipsis whitespace-nowrap" style={{ color: ed.shift ? MODULE_ACCENT : fg(55) }}>{ed.allow.shift ? ed.hints[ed.fn] : "Shift rests here"}</span>
          </Group>
        </div>
        <div className={cn("flex min-h-0 flex-1 flex-col", titles ? "gap-1.5 px-[11px] pt-2 pb-[9px]" : "gap-1 px-[9px] py-1.5")} style={{ background: fg(4.5) }}>
          {titles && (
            <span className="flex gap-2 text-[10px]" style={{ color: fg(45) }}>
              <span className="whitespace-nowrap">
                {ed.functionName} · bank {ed.bank ? "B" : "A"}{ed.fn === "steps" ? ` · beat ${ed.edited} · ${ed.voiceName(ed.voice)} · ${ed.pageText.toLowerCase()}` : ""}
              </span>
              <span className="ml-auto overflow-hidden text-ellipsis whitespace-nowrap" style={ed.shift ? { color: MODULE_ACCENT } : undefined}>{ed.hints[ed.fn]}</span>
            </span>
          )}
          <Pads props={props} ed={ed} cols={8} className="flex-1" />
        </div>
      </div>

      {/* The right column folds to a tab, so the panel keeps the drawer's room with the screen at its left. */}
      {sideOpen ? (
        <Screen props={props} ed={ed} generate={generate} onFold={() => setSideOpen(false)} />
      ) : (
        <button type="button" data-slot="drum-side-tab" aria-label={`Show ${SIDE_TITLE.toLowerCase()}`} data-hint={`Show ${SIDE_TITLE.toLowerCase()}`} onClick={() => setSideOpen(true)} className="flex w-[34px] flex-none cursor-pointer flex-col items-center gap-2 border-0 pt-2 pb-[9px]" style={{ background: fg(4.5), color: fg(70) }}>
          <ChevronLeft width={10} height={10} strokeWidth={1.4} />
          <span className="text-[10px] whitespace-nowrap [writing-mode:vertical-rl]">{SIDE_TITLE}</span>
          {ed.gen.on && <span className="text-[8.5px] font-bold [writing-mode:vertical-rl]" style={{ color: MODULE_ACCENT }}>Euclid</span>}
        </button>
      )}
    </div>
  )
}

export type DrumSequencerSurfaceProps = DrumSequencerProps & {
  /** A phone: one row of seven buttons, pads 4 across, and Knobs · Generate · FX behind tabs. */
  device?: "desktop" | "phone"
  /**
   * The module's power, at the right end of the surface's top line (the status line on a phone): the
   * same face as the panel's (ModulePowerButton). It stays pressable while the surface is disabled, so
   * a bypassed module can be switched on again here; read-only, locked or driven (`lockedBy`: what
   * drives it) it takes no press, as the panel's power. MIDI learn and mapping reach it through
   * `switchOverlay` (the power switch).
   */
  power?: { on: boolean; onToggle: () => void; label?: string; hint?: string; lockedBy?: string }
}

/** The module's power, as `switchOverlay` names it (the panel's own power is the same switch). */
const POWER_SWITCH: ModulePanelSwitch = { kind: "power" }

/** Below this width the desktop layout stacks Generate under the pads, so the pads keep the width. */
const SURFACE_STACK_BELOW = 900

/**
 * A drum sequencer's play surface: the performance subset of the module, over the Orbiter's stage
 * (no panel background, translucent fills, borderless buttons). The same values as the module.
 */
export function DrumSequencerSurface({ className, device = "desktop", power, ...props }: DrumSequencerSurfaceProps) {
  const ed = useDrumEditor(props)
  const powerHeld = !!props.readOnly || !!props.locked || !!power?.lockedBy
  const powerButton = power && (
    <ModuleControlOverlay overlay={props.switchOverlay?.(POWER_SWITCH)} bleed={4}>
      <ModulePowerButton on={power.on} onToggle={power.onToggle} label={power.label ?? "Drum Sequencer"} disabled={powerHeld}
        hint={powerHint(power.label ?? "Drum Sequencer", power.lockedBy, power.hint)} />
    </ModuleControlOverlay>
  )
  // The desktop layout's own width: narrow, the FX strips slim down and Generate goes under the pads.
  const [stack, setStack] = React.useState(false)
  const [root, setRoot] = React.useState<HTMLDivElement | null>(null)
  React.useLayoutEffect(() => {
    if (!root || typeof ResizeObserver === "undefined") return
    const read = () => setStack(root.clientWidth > 0 && root.clientWidth < SURFACE_STACK_BELOW)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(root)
    return () => ro.disconnect()
  }, [root])
  React.useEffect(() => { props.onTargetsRendered?.() })
  const [tab, setTab] = useViewField(props, "tab", "fx")
  const swing: Soft = { label: "Swing", value: props.swing, min: 50, max: 75, reading: `${props.swing} %`, set: (x, done) => props.onValueChange?.("swing", Math.round(x), done) }
  const knobCell = (soft: Soft, i: number, column = false, target?: string) => (
    <span key={i} {...(target ? ed.tp(target) : undefined)} className={cn("flex min-w-0 items-center gap-1.5", column && "flex-col gap-0.5")} style={{ opacity: soft?.disabled ? 0.45 : 1, width: column ? undefined : 96 }}>
      {soft && (
        <>
          <SoftKnob soft={soft} interactive={ed.interactive} overlay={props.controlOverlay} menu={props.onControlMenu} />
          <span className={cn("flex min-w-0 flex-col gap-px", column && "items-center")}>
            <span className="text-[12.5px] whitespace-nowrap">{soft.reading}</span>
            <span className="text-[10px] whitespace-nowrap" style={{ color: fg(55) }}>{soft.label}</span>
          </span>
        </>
      )}
    </span>
  )
  const statusTitle = `${ed.euclid ? "Euclid" : ed.functionName} · ${ed.voiceName(ed.voice)}`
  const roll = <FlatButton {...ed.tp("roll")} on={ed.rollSwitch.on} title={ed.rollSwitch.title} disabled={!ed.interactive || ed.isDriven(ed.rollSwitch.id) || !ed.rollSwitch.set} className={device === "phone" ? "h-10 min-w-0 overflow-hidden px-0.5 text-[11px] text-ellipsis" : "h-9 px-3 text-xs"} onClick={() => ed.rollSwitch.set?.(!ed.rollSwitch.on)}>{ed.rollSwitch.label}</FlatButton>
  const bank = <FlatButton {...ed.tp("bank")} title={ed.allow.bank ? `Bank B: the pads reach ${ed.fn === "beats" ? "beats" : "voices"} ${ed.P + 1}–${2 * ed.P}` : "Bank B works in Beats, Mutes and Sound"} on={ed.bank === 1} disabled={!ed.allow.bank} className={device === "phone" ? "h-10 min-w-0 px-0.5 text-[11px]" : "h-9 px-3 text-xs"} onClick={() => ed.setBank(b => (b ? 0 : 1))}>Bank B</FlatButton>
  const shiftBtn = <ShiftButton ed={ed} target={ed.tp("shift")} className={device === "phone" ? "h-8 flex-none px-2.5 text-[11px]" : "h-9 px-3 text-xs"} />
  // In Beats the status names the beats; elsewhere it stays the screen's line.
  const info = ed.fn === "beats" ? ed.statusBeats : ed.infoLeft
  const paging = ed.fn === "steps" && (
    <span className="flex items-center gap-1">
      <FlatButton {...ed.tp("page.prev")} title="Previous page" aria-label="Previous page" className={device === "phone" ? "size-8 p-0" : "size-9 p-0"} disabled={ed.pages < 2} onClick={() => ed.movePage(-1)}><ChevronLeft width={16} height={16} strokeWidth={1.4} /></FlatButton>
      <span className="min-w-14 text-center text-xs font-bold whitespace-nowrap">{ed.pageText}</span>
      <FlatButton {...ed.tp("page.next")} title="Next page" aria-label="Next page" className={device === "phone" ? "size-8 p-0" : "size-9 p-0"} disabled={ed.pages < 2} onClick={() => ed.movePage(1)}><ChevronRight width={16} height={16} strokeWidth={1.4} /></FlatButton>
    </span>
  )
  const genBtn = (label: string, press: () => void, h: number, off = false, target?: string, hint?: string) => (
    <button {...(target ? ed.tp(target) : undefined)} data-hint={hint} type="button" disabled={!ed.interactive || off} onClick={press} className="flex cursor-pointer items-center justify-center border-0 px-2 font-sans text-xs whitespace-nowrap disabled:cursor-default" style={{ height: h, background: off ? fg(5) : fg(14), color: off ? fg(40) : "var(--foreground)" }}>
      {label}
    </button>
  )
  const dots = (
    <div className="grid h-2.5 gap-0.5" style={{ gridTemplateColumns: "repeat(16, minmax(0, 1fr))" }}>
      {drumEuclid(ed.gen.hits, DRUM_STEPS_PER_BAR, ed.gen.rotate).map((on, j) => (
        <span key={j} className="min-w-0 border" style={{ borderColor: on ? MODULE_ACCENT : fg(j % 4 === 0 ? 35 : 18), background: on ? MODULE_ACCENT : "transparent" }} />
      ))}
    </div>
  )
  const genKnob = (label: string, field: "hits" | "rotate" | "mutate", _min: number, max: number, unit = ""): Soft => ed.genSoft(label, field, max, unit)
  const euclidBtn = (h: number) => (
    <button {...ed.tp("euclid")} data-hint={`Play ${ed.voiceName(ed.genVoice)}'s row as the Euclid rhythm, live`} type="button" aria-pressed={ed.gen.on} disabled={!ed.interactive || ed.isDriven("euclid") || !ed.canGenerate} onClick={ed.toggleEuclid} className="flex cursor-pointer items-center justify-center border-0 px-2 font-sans text-xs whitespace-nowrap disabled:cursor-default" style={{ height: h, background: ed.gen.on ? MODULE_ACCENT : fg(14), color: ed.gen.on ? "var(--background)" : "var(--foreground)" }}>
      Euclid {ed.gen.on ? "on" : "off"}
    </button>
  )

  if (device === "phone") {
    return (
      <div data-slot="drum-sequencer-surface" data-device="phone" onKeyDown={ed.onKeyDown} className={cn("flex flex-col gap-1.5 px-2 pt-1 pb-2.5 font-sans text-foreground tabular-nums", className)}>
        <div className="grid gap-[3px]" style={{ gridTemplateColumns: "repeat(5, minmax(0, 1fr)) 0.8fr 0.9fr" }}>
          {FUNCTIONS.map(([id, label]) => <FlatButton key={id} {...ed.tp(`fn.${id}`)} title={FUNCTION_HINTS[id]} on={ed.fn === id} className="h-10 min-w-0 overflow-hidden px-0.5 text-[11px] text-ellipsis" onClick={() => ed.pickFunction(id)}>{label}</FlatButton>)}
          {roll}
          {bank}
        </div>
        <div className="flex h-8 items-center gap-1.5 text-[11px]">
          <span className="font-bold whitespace-nowrap">{statusTitle}</span>
          <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap" style={{ color: ed.fxActive ? MODULE_ACCENT : fg(70) }}>{ed.fxActive ? ed.fxLine : info}</span>
          <span className="flex-1" />
          {/* Shift takes the place the page arrows have in Steps: where one shows, the other rests. */}
          {ed.allow.shift && <span className="flex-none whitespace-nowrap" style={{ color: ed.shift ? MODULE_ACCENT : fg(55) }}>{ed.hints[ed.fn].replace(/^Tap /, "")}</span>}
          {ed.allow.shift && shiftBtn}
          {paging}
          {powerButton}
        </div>
        <Pads props={props} ed={ed} cols={4} height={ed.P === 16 ? 54 : 72} />
        <div className="grid grid-cols-3 gap-[3px] pt-1">
          {([["knobs", "Knobs", ""], ["gen", "Generate", ""], ["fx", "FX", ed.fxTags.join(" ")]] as const).map(([id, label, tag]) => (
            <button
              key={id}
              type="button"
              aria-expanded={tab === id}
              onClick={() => setTab(tab === id ? null : id)}
              className="flex h-[34px] cursor-pointer items-center justify-center gap-1.5 border-0 px-1.5 font-sans text-[11.5px]"
              style={{ fontWeight: tab === id ? 700 : 400, background: tab === id ? fg(16) : fg(6), color: "var(--foreground)" }}
            >
              <span>{label}</span>
              {tag && <span className="text-[9px] font-bold" style={{ color: MODULE_ACCENT }}>{tag}</span>}
              <ChevronDown width={9} height={9} strokeWidth={1.2} style={{ transform: tab === id ? "rotate(180deg)" : undefined }} />
            </button>
          ))}
        </div>
        {tab === "knobs" && (
          <>
            <div className="grid grid-cols-5 gap-0.5">
              {ed.softs.map((soft, i) => knobCell(soft, i, true, `soft.${i + 1}`))}
              {knobCell(swing, 4, true, "swing")}
            </div>
            <FlatButton {...ed.tp("softKey")} className="h-9 px-3 text-[11.5px]" disabled={!ed.interactive} onClick={ed.softKey.press}>{ed.softKey.label}</FlatButton>
          </>
        )}
        {tab === "gen" && (
          <>
            <div className="grid grid-cols-3 gap-0.5">
              {([["Hits", "hits", 16, ""], ["Rotate", "rotate", 15, ""], ["Mutate", "mutate", 100, " %"]] as const).map(([label, field, max, unit], i) => knobCell(genKnob(label, field, 0, max, unit), i, false, `gen.${field}`))}
            </div>
            {dots}
            <div className="grid grid-cols-4 gap-[3px]">
              {euclidBtn(40)}
              {genBtn("Apply Euclid", ed.applyEuclid, 40, !ed.canGenerate, "apply", `Write the rhythm into ${ed.voiceName(ed.genVoice)}'s row`)}
              {genBtn("Mutate", ed.mutate, 40, !ed.canMutate, "mutate", "Nudge the row's hits by the Mutate amount")}
              {genBtn("Undo", ed.doUndo, 40, !ed.hasUndo, "undo", "Undo the last edit")}
            </div>
          </>
        )}
        {tab === "fx" && <Strips props={props} ed={ed} layout="phone" />}
      </div>
    )
  }

  return (
    <div ref={setRoot} data-slot="drum-sequencer-surface" data-device="desktop" data-stack={stack || undefined} onKeyDown={ed.onKeyDown} className={cn("flex flex-col gap-3 font-sans text-foreground tabular-nums", className)}>
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
        <span className="flex gap-1">{FUNCTIONS.map(([id, label], i) => <FlatButton key={id} {...ed.tp(`fn.${id}`)} title={FUNCTION_HINTS[id]} on={ed.fn === id} className={cn("h-9 px-3 text-xs", i === NOTES_FROM && "ml-2.5")} onClick={() => ed.pickFunction(id)}>{label}</FlatButton>)}</span>
        <span className="flex gap-1">{roll}{bank}</span>
        <span className="flex gap-1">{shiftBtn}</span>
        {paging}
        <span className="flex-1" />
        {ed.softs.map((soft, i) => knobCell(soft, i, false, `soft.${i + 1}`))}
        <FlatButton {...ed.tp("softKey")} className="h-9 px-3 text-xs" disabled={!ed.interactive} onClick={ed.softKey.press}>{ed.softKey.label}</FlatButton>
        <span className="h-7 w-px" style={{ background: fg(14) }} />
        {knobCell(swing, 9, false, "swing")}
        {powerButton && <span className="h-7 w-px" style={{ background: fg(14) }} />}
        {powerButton}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1 text-[11.5px]">
        <span className="font-bold whitespace-nowrap">{statusTitle}</span>
        <span className="whitespace-nowrap">{info}</span>
        {ed.fxActive && <span className="whitespace-nowrap" style={{ color: MODULE_ACCENT }}>{ed.fxLine}</span>}
        <span data-slot="drum-tap-readout" className="ml-auto text-[10.5px]" style={{ color: ed.shift ? MODULE_ACCENT : fg(50) }}>{ed.hints[ed.fn]}</span>
      </div>
      {/* The pads take the width: narrow, the FX strips slim down and Generate is one row under them. */}
      <div className="grid items-stretch gap-2.5" style={{ gridTemplateColumns: stack ? "44px 44px minmax(0,1fr)" : "60px 60px minmax(0,1fr) 196px" }}>
        <Strips props={props} ed={ed} layout="surface" />
        <Pads props={props} ed={ed} cols={8} height={ed.P === 16 ? 96 : 140} gap={6} />
        <div className={cn("flex min-w-0 gap-2 p-2.5", stack ? "col-span-full flex-wrap items-center gap-x-2.5" : "flex-col")} style={{ background: fg(5) }}>
          <span className="flex gap-1.5 text-[11px] whitespace-nowrap">
            <span style={{ color: fg(55) }}>Generate</span>
            <span className="overflow-hidden font-bold text-ellipsis" style={{ color: ed.canGenerate ? undefined : fg(45) }}>{ed.canGenerate ? ed.voiceName(ed.genVoice) : "in Sound or Steps"}</span>
          </span>
          {stack ? <span className="flex w-24 [&>*]:flex-1">{euclidBtn(32)}</span> : euclidBtn(32)}
          <div className={stack ? "flex gap-2" : "grid grid-cols-2 gap-2"}>{knobCell(genKnob("Hits", "hits", 0, 16), 0, false, "gen.hits")}{knobCell(genKnob("Rotate", "rotate", 0, 15), 1, false, "gen.rotate")}</div>
          {stack ? <span className="flex w-28 [&>*]:flex-1">{dots}</span> : dots}
          {stack ? <span className="flex w-28 [&>*]:flex-1">{genBtn("Apply Euclid", ed.applyEuclid, 32, !ed.canGenerate, "apply", `Write the rhythm into ${ed.voiceName(ed.genVoice)}'s row`)}</span> : genBtn("Apply Euclid", ed.applyEuclid, 36, !ed.canGenerate, "apply", `Write the rhythm into ${ed.voiceName(ed.genVoice)}'s row`)}
          <div className={stack ? "flex items-center gap-2" : "grid grid-cols-2 items-center gap-2"}>
            {knobCell(genKnob("Mutate", "mutate", 0, 100, " %"), 0, false, "gen.mutate")}
            {stack ? <span className="flex w-24 [&>*]:flex-1">{genBtn("Mutate", ed.mutate, 32, !ed.canMutate, "mutate", "Nudge the row's hits by the Mutate amount")}</span> : genBtn("Mutate", ed.mutate, 36, !ed.canMutate, "mutate", "Nudge the row's hits by the Mutate amount")}
          </div>
          {stack ? <span className="flex w-24 [&>*]:flex-1">{genBtn("Undo", ed.doUndo, 32, !ed.hasUndo, "undo", "Undo the last edit")}</span> : genBtn("Undo", ed.doUndo, 32, !ed.hasUndo, "undo", "Undo the last edit")}
        </div>
      </div>
    </div>
  )
}

export type DrumSequencerScreenProps = Pick<
  DrumSequencerProps,
  | "className" | "pads" | "pattern" | "beat" | "queuedBeat" | "queuedBeats" | "voices" | "strips" | "latch" | "swing" | "playhead" | "lit" | "euclid" | "driven"
  | "onBeatPick" | "onMuteChange" | "onValueChange" | "onStripTypeChange" | "onStripAmountChange" | "onLatchChange"
  | "controlOverlay" | "switchOverlay" | "onControlMenu" | "shift"
> & {
  /**
   * Given, a tap on a cell sets or clears that hit in the playing beat (velocity 100, the rest at
   * rest), one commit each. Its rows then fill up with the first voices, so an empty beat can be
   * written too. Live Euclid's row stays its knobs'. Without it the cells only read.
   */
  onPatternCommit?: (pattern: DrumPattern) => void
  bypassed?: boolean
  /** Drawn over a scene (an app's play view): no fill of its own, see-through, as a bare ModuleScreen. */
  bare?: boolean
}

/** A screen's handlers taken away: it only reads (a module bypassed, read-only or locked). */
const SCREEN_READS_ONLY = {
  onBeatPick: undefined, onMuteChange: undefined, onValueChange: undefined, onStripTypeChange: undefined,
  onStripAmountChange: undefined, onLatchChange: undefined, onPatternCommit: undefined,
} satisfies Partial<DrumSequencerProps>

/** The screen's measures, px (the module screens' rails: 0.3 plot heights and at least 60 px). */
const SCREEN_WORDS_FROM = 120
const SCREEN_WORDS_ROW = 22
const SCREEN_EDGE = 8
const SCREEN_RAIL = 0.3
const SCREEN_RAIL_MIN = 60
/** The beat tiles' least width, px: the left rail widens to keep four of them across. */
const BEAT_TILE_MIN = 12
const BEAT_TILE_GAP = 2
/** Beats on show at once: a page of eight, the bank switch under them turns the page. */
const BEATS_PER_PAGE = 8

/** The screen's layout in a box of `w` × `h` px: where each corner's part and the grid go. */
export function drumScreenLayout(w: number, h: number) {
  // With captions (120 px and up) the beat tiles keep BEAT_TILE_MIN; under that they shrink with the box.
  const words = h >= SCREEN_WORDS_FROM
  const row = words ? SCREEN_WORDS_ROW : 0
  const py = row
  const ph = Math.max(0, h - 2 * row)
  const top = py + SCREEN_EDGE
  const bottom = py + ph - SCREEN_EDGE
  const rail = Math.max(SCREEN_RAIL * ph, SCREEN_RAIL_MIN)
  const part = rail - 2 * SCREEN_EDGE
  const stripW = Math.min(part, 34)
  // Left rail: FX 1's strip over Swing's meter (half its part tall).
  const meterTop = bottom - part / 2 - 6
  // Right rail: FX 2's strip over the beat block, the rail at least wide enough for four 12 px tiles.
  const right = Math.max(rail, 4 * BEAT_TILE_MIN + 3 * BEAT_TILE_GAP + 2 * SCREEN_EDGE)
  const across = right - 2 * SCREEN_EDGE
  // Each part keeps to its corner: the strips to the top half of their rail, Swing and the beats to the
  // bottom half. The beat block is never taller than wide, and rises past the middle only as far as
  // its tiles need to stay BEAT_TILE_MIN tall.
  const mid = py + ph / 2
  const tall = Math.max(0, Math.min(across, Math.max(bottom - (mid + 3), 2 * BEAT_TILE_MIN + BEAT_TILE_GAP + 3 + 10), bottom - top - 6 - 12))
  const blockTop = bottom - tall
  const bankH = Math.max(10, Math.min(16, tall * 0.2))
  const tileW = (across - 3 * BEAT_TILE_GAP) / 4
  const tileH = (tall - bankH - 3 - BEAT_TILE_GAP) / 2
  const rx = w - right + SCREEN_EDGE
  const inset = Math.max(6, ph * 0.07)
  const ruler = ph > 80
  return {
    words, row, py, ph, rail, right, part,
    tiles: Array.from({ length: BEATS_PER_PAGE }, (_, i) => ({ x: rx + (i % 4) * (tileW + BEAT_TILE_GAP), y: blockTop + Math.floor(i / 4) * (tileH + BEAT_TILE_GAP), w: tileW, h: tileH })),
    bank: { x: rx, y: bottom - bankH, w: across, h: bankH },
    meter: { x: SCREEN_EDGE, bottom, part },
    /** Swing's drag zone: the left rail under FX 1's strip. */
    swing: { x: 0, y: meterTop, w: rail, h: py + ph - meterTop },
    strips: [
      { x: rail / 2 - stripW / 2, y: top, w: stripW, h: Math.max(0, Math.min(mid - 3, meterTop - 4) - top) },
      { x: w - right / 2 - stripW / 2, y: top, w: stripW, h: Math.max(0, Math.min(mid - 3, blockTop - 6) - top) },
    ],
    grid: { x0: rail, x1: w - right, y0: py + inset, y1: py + ph - inset - (ruler ? 10 : 0) },
    ruler: ruler ? py + ph - inset : null,
  }
}

/** Swing's meter: the module screens' half ring of five ticks, the needle at the amount (0 … 1). */
function SwingMeter({ x, bottom, part, f, lit }: { x: number; bottom: number; part: number; f: number; lit: boolean }) {
  const r = part / 2.7
  const cx = x + r * 1.35
  const at = (a: number, k: number) => `${cx + r * k * Math.cos(a)},${bottom - r * k * Math.sin(a)}`
  const turn = Math.PI * (1 - Math.max(0, Math.min(1, f)))
  return (
    <g>
      {[0, 0.25, 0.5, 0.75, 1].map(t => <polyline key={t} points={`${at(Math.PI * (1 - t), 1.05)} ${at(Math.PI * (1 - t), 1.35)}`} stroke={fg(40)} strokeWidth={1} />)}
      <polyline points={`${cx},${bottom} ${at(turn, 1)}`} stroke={lit ? fg(90) : fg(40)} strokeWidth={1.3} />
      <circle cx={cx} cy={bottom} r={1.8} fill={lit ? MODULE_ACCENT : fg(40)} />
    </g>
  )
}

/**
 * A drum sequencer's screen, for the drawer's screen column and play's monitor: the playing beat's
 * voices across the 16 steps of the bar playing, with a control in each corner (the module screens'
 * law): the real-time FX strips at the top, FX 1 left and FX 2 right; Swing's meter at the bottom left;
 * the beats at the bottom right (eight at a time, the bank switch under them turns the page). A tap on a
 * cell sets or clears its hit, a tap on a voice's name mutes it. Under 120 px the corner captions go
 * and the parts stay. It fills its box; each control acts only when the host gives its handler.
 */
export function DrumSequencerScreen(props: DrumSequencerScreenProps) {
  const { className, pads, pattern, beat, queuedBeat = null, queuedBeats = null, voices, strips, latch, swing, playhead = null, lit, euclid, driven, bypassed = false, onPatternCommit, bare = false } = props
  const box = React.useRef<HTMLDivElement>(null)
  const [size, setSize] = React.useState<{ w: number; h: number } | null>(null)
  React.useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const read = () => setSize(s => (s && s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }))
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const beats = 2 * pads
  const pages = Math.max(1, Math.ceil(beats / BEATS_PER_PAGE))
  // The page shown: the playing beat's (the waiting one's, once one waits), until the bank switch turns it.
  const followed = Math.floor(((queuedBeat ?? beat) - 1) / BEATS_PER_PAGE)
  const [page, setPage] = React.useState(followed)
  React.useEffect(() => setPage(followed), [followed])
  const shownPage = Math.min(page, pages - 1)
  const isDriven = (key: string) => !!driven?.includes(key)

  const current = drumBeat(pattern, Math.max(0, beat - 1))
  const bar = playhead !== null ? Math.floor(playhead / DRUM_STEPS_PER_BAR) % current.bars : 0
  const at = playhead !== null ? playhead % DRUM_STEPS_PER_BAR : -1
  const e = euclid?.on && euclid.voice < 2 * pads ? euclid : null
  const onsets = e ? drumEuclid(e.hits, DRUM_STEPS_PER_BAR, e.rotate) : []
  const approximate = !!e && e.mutate > 0
  const struck = new Set(lit ?? [])
  const cells = React.useMemo(() => {
    const out = new Map<number, number>()
    const from = bar * DRUM_STEPS_PER_BAR
    for (const h of current.hits) if (h[1] >= from && h[1] < from + DRUM_STEPS_PER_BAR) out.set(h[0] * DRUM_STEPS_PER_BAR + h[1] - from, h[2])
    return out
  }, [current, bar])
  const velocityAt = (voice: number, j: number): number => (e && voice === e.voice ? (onsets[j] ? 100 : 0) : cells.get(voice * DRUM_STEPS_PER_BAR + j) ?? 0)

  const L = size ? drumScreenLayout(size.w, size.h) : null
  const gridW = L ? L.grid.x1 - L.grid.x0 : 0
  const gridH = L ? L.grid.y1 - L.grid.y0 : 0
  // As many rows as stay 10 px tall (a tap's room), at most eight: the voices with hits, then (editing) the first empty ones.
  const limit = Math.max(3, Math.min(8, Math.floor(gridH / 10)))
  const held = [...new Set([...current.hits.filter(h => h[0] < 2 * pads).map(h => h[0]), ...(e ? [e.voice] : [])])].sort((x, y) => x - y).slice(0, limit)
  const spare = onPatternCommit ? Array.from({ length: 2 * pads }, (_, v) => v).filter(v => !held.includes(v)).slice(0, limit - held.length) : []
  const rows = [...held, ...spare].sort((x, y) => x - y)
  const nameW = L && L.ph > 60 && gridW >= 160 ? Math.min(52, gridW * 0.2) : 0
  const cw = (gridW - nameW) / DRUM_STEPS_PER_BAR
  const rh = gridH / Math.max(rows.length, 3)
  const gap = Math.max(1, Math.min(2, rh * 0.15))
  // Swing moves the odd steps right, as it delays them.
  const swingOff = (j: number) => (j % 2 ? ((swing - 50) / 50) * cw : 0)

  // The strips: press and slide sets the amount, let go falls back to 0 unless latched; Shift+press (or a double tap) latches.
  const latched = React.useRef(latch ?? [false, false])
  latched.current = latch ?? [false, false]
  const lastTap = React.useRef<{ i: number; t: number }>({ i: -1, t: 0 })
  const touchStrip = (i: 0 | 1, event: React.PointerEvent<HTMLElement>) => {
    if (!props.onStripAmountChange || event.button !== 0 || isDriven(`fx${i + 1}Amount`)) return
    event.preventDefault()
    const now = event.timeStamp
    // Its latch on or off: a press with Shift on (the key, or the host's Shift: its button, held or
    // latched), or a double tap (touch). Not while an axis drives the latch.
    const latchable = !!props.onLatchChange && !isDriven(`fx${i + 1}Latch`)
    if (latchable && (event.shiftKey || !!props.shift || (lastTap.current.i === i && now - lastTap.current.t < 320))) {
      lastTap.current = { i: -1, t: 0 }
      const next = !latched.current[i]
      props.onLatchChange!(i, next)
      if (!next && strips[i].amount > 0) props.onStripAmountChange(i, 0, true)
      return
    }
    lastTap.current = { i, t: now }
    pressStrip(event, false, (amount, commit) => props.onStripAmountChange?.(i, amount, commit), () => latched.current[i])
  }
  // Swing's meter: a vertical drag, relative (4 px a percent); a double click sets it straight (50 %).
  const dragSwing = (event: React.PointerEvent<HTMLElement>) => {
    if (!props.onValueChange || event.button !== 0 || isDriven("swing")) return
    event.preventDefault()
    const y0 = event.clientY
    const from = swing
    let last = from
    const move = (ev: PointerEvent) => {
      const next = Math.round(Math.max(50, Math.min(75, from + (y0 - ev.clientY) / 4)))
      if (next === last) return
      last = next
      props.onValueChange?.("swing", last, false)
    }
    const up = () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
      // One undo step for a drag that changed it; a tap writes nothing.
      if (last !== from) props.onValueChange?.("swing", last, true)
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
  }
  // The cells: drawn again when the beat, the bar, the rows, Swing or the box change, never for the playhead.
  const rowsKey = rows.map(v => `${v}${voices[v]?.muted ? "m" : ""}${voices[v]?.name ?? ""}`).join(",")
  const euclidKey = e ? `${e.voice}:${e.hits}:${e.rotate}:${e.mutate}` : ""
  const grid = React.useMemo(() => !L ? null : rows.map((voice, r) => {
    const y = L.grid.y0 + r * rh
    const muted = !!voices[voice]?.muted
    const name = voices[voice]?.name ?? `Vc ${voice + 1}`
    const writable = !!onPatternCommit && voice !== e?.voice
    return Array.from({ length: DRUM_STEPS_PER_BAR }, (_, j) => {
      const velocity = velocityAt(voice, j)
      const outlined = approximate && voice === e?.voice && velocity > 0
      const p = Math.round(30 + (velocity / 127) * 60)
      const style: React.CSSProperties = {
        position: "absolute", left: L.grid.x0 + nameW + j * cw + swingOff(j) + gap / 2, top: y + gap / 2, width: cw - gap, height: rh - gap,
        background: outlined ? fg(5) : velocity ? `color-mix(in oklab, var(--foreground) ${muted ? 25 : p}%, var(--background))` : fg(j % 4 === 0 ? 12 : 6),
        outline: outlined ? `1px dashed ${MODULE_ACCENT}` : undefined, outlineOffset: -1,
      }
      if (!writable) return <span key={`${voice}:${j}`} data-cell="" style={style} />
      const step = bar * DRUM_STEPS_PER_BAR + j
      return (
        <button
          key={`${voice}:${j}`}
          type="button"
          data-cell=""
          aria-pressed={velocity > 0}
          aria-label={`${name} · step ${j + 1}`}
          className="cursor-pointer border-0 p-0"
          style={style}
          onClick={() => {
            const next = withDrumCell(pattern, Math.max(0, beat - 1), voice, step, velocity ? null : [voice, step, 100, 100, 1, 0])
            if (drumHitTotal(next) <= DRUM_MAX_HITS) onPatternCommit!(next)
          }}
        />
      )
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on what the cells show and the pattern a tap writes into
  }), [rowsKey, cells, euclidKey, pattern, beat, bar, onPatternCommit, size, swing])
  // Which beats hold hits, for the tiles: once per pattern.
  const written = React.useMemo(() => Array.from({ length: beats }, (_, n) => drumBeat(pattern, n).hits.length > 0), [pattern, beats])
  const nextType = (i: 0 | 1) => props.onStripTypeChange?.(i, DRUM_FX[(DRUM_FX.indexOf(strips[i].type) + 1) % DRUM_FX.length])

  const abs = (r: { x: number; y: number; w: number; h: number }): React.CSSProperties => ({ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h })
  const caption = (text: string, value: string, opts: { word?: string; lit?: boolean; onWord?: () => void } = {}) => (
    <>
      <span>{text}</span>
      {opts.word && (opts.onWord
        ? <button type="button" className="cursor-pointer border-0 bg-transparent p-0 underline underline-offset-2" style={{ color: opts.lit ? MODULE_ACCENT : "inherit", font: "inherit" }} data-hint={`${text}: tap for the next effect`} onClick={opts.onWord}>{opts.word}</button>
        : <span style={{ color: opts.lit ? MODULE_ACCENT : undefined }}>{opts.word}</span>)}
      <span style={{ color: fg(65) }}>{value}</span>
    </>
  )
  const beatText = `${beatTag(pattern, beat)}${queuedBeat !== null ? ` → ${beatTag(pattern, queuedBeat)}${queuedBeats !== null ? ` · ${Math.max(1, queuedBeats)}` : ""}` : ""}`
  // Latch, in its strip's caption: a word that toggles, under the host's switch badge.
  const latchWord = (i: 0 | 1) => {
    const on = !!latch?.[i]
    const key = `fx${i + 1}Latch`
    const word = (
      <button
        type="button"
        aria-pressed={on}
        aria-label={`FX ${i + 1} latch`}
        data-hint={`FX ${i + 1} latch: let go, the strip keeps its amount`}
        disabled={!props.onLatchChange || isDriven(key)}
        className="border-0 bg-transparent p-0 enabled:cursor-pointer"
        style={{ color: on ? MODULE_ACCENT : fg(45), font: "inherit" }}
        onClick={() => {
          props.onLatchChange?.(i, !on)
          if (on && strips[i].amount > 0) props.onStripAmountChange?.(i, 0, true)
        }}
      >
        Latch
      </button>
    )
    return <ModuleControlOverlay overlay={props.switchOverlay?.(switchOf(key, `FX ${i + 1} latch`, on))} bleed={2}>{word}</ModuleControlOverlay>
  }
  const pageOf = (n: number | null) => (n === null ? -1 : Math.floor((n - 1) / BEATS_PER_PAGE))

  return (
    <div ref={box} data-slot="drum-sequencer-screen" data-bare={bare || undefined} role="group" aria-label="Drum Sequencer" className={cn("relative h-full w-full min-w-[200px] overflow-hidden font-sans text-foreground tabular-nums select-none", !bare && "bg-background", className)}>
      {L && (
        <div className="absolute inset-0" style={{ opacity: bypassed ? 0.42 : 1 }}>
          {L.words && (
            <>
              <div className="absolute top-0 right-2 left-2 flex items-center justify-between gap-2 text-[10px] whitespace-nowrap" style={{ height: L.row }}>
                <span className="flex gap-1">{caption("FX 1", fxReading(strips[0]), { word: FX_NAMES[strips[0].type], lit: strips[0].amount > 0, onWord: props.onStripTypeChange && (() => nextType(0)) })}{latchWord(0)}</span>
                <span className="flex gap-1">{caption("FX 2", fxReading(strips[1]), { word: FX_NAMES[strips[1].type], lit: strips[1].amount > 0, onWord: props.onStripTypeChange && (() => nextType(1)) })}{latchWord(1)}</span>
              </div>
              <div className="absolute right-2 bottom-0 left-2 flex items-center justify-between gap-2 text-[10px] whitespace-nowrap" style={{ height: L.row }}>
                <span className="flex gap-1">{caption("Swing", `${Math.round(swing)} %`)}</span>
                <span className="flex min-w-0 gap-1 overflow-hidden">{caption("Beat", beatText)}</span>
              </div>
            </>
          )}

          {/* Bottom right: a page of beats, the playing one lit, the one waiting blinking; the bank switch under them. */}
          {L.tiles.map((r, k) => {
            const n = shownPage * BEATS_PER_PAGE + k + 1
            if (n > beats) return null
            const playing = n === beat
            const waiting = n === queuedBeat
            const hasHits = written[n - 1]
            return (
              <button
                key={k}
                type="button"
                aria-label={`Beat ${n}`}
                aria-pressed={playing}
                data-waiting={waiting || undefined}
                disabled={!props.onBeatPick}
                className="flex items-center justify-center border-0 p-0 text-[10px] leading-none enabled:cursor-pointer data-[waiting]:animate-pulse"
                style={{ ...abs(r), background: playing ? MODULE_ACCENT : hasHits ? fg(30) : fg(8), color: playing ? "var(--background)" : hasHits ? fg(90) : fg(35), boxShadow: waiting ? `inset 0 0 0 1.5px ${MODULE_ACCENT}` : undefined }}
                onClick={() => props.onBeatPick?.(n)}
              >
                {r.w >= 14 && r.h >= 11 ? n : null}
              </button>
            )
          })}
          {pages > 1 && (
            <div className="absolute flex" style={{ ...abs(L.bank), background: fg(14) }} role="radiogroup" aria-label="Beats shown">
              {Array.from({ length: pages }, (_, k) => {
                const away = k !== shownPage && (pageOf(beat) === k || pageOf(queuedBeat) === k)
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={k === shownPage}
                    aria-label={`Bank ${bankLetter(k)}: beats ${k * BEATS_PER_PAGE + 1}–${Math.min(beats, (k + 1) * BEATS_PER_PAGE)}`}
                    className="relative flex flex-1 cursor-pointer items-center justify-center border-0 p-0 text-[9px] leading-none font-bold"
                    style={{ background: k === shownPage ? fg(85) : "transparent", color: k === shownPage ? "var(--background)" : fg(70) }}
                    onClick={() => setPage(k)}
                  >
                    {bankLetter(k)}
                    {away && <span aria-hidden="true" className="absolute top-[2px] right-[2px] size-1 rounded-full" style={{ background: MODULE_ACCENT }} />}
                  </button>
                )
              })}
            </div>
          )}

          {/* Bottom left: Swing's meter, dragged up or down. */}
          <svg className="pointer-events-none absolute inset-0 overflow-visible" width={size!.w} height={size!.h} aria-hidden="true">
            <SwingMeter x={L.meter.x} bottom={L.meter.bottom} part={L.meter.part} f={(swing - 50) / 25} lit={swing > 50} />
            {L.ruler !== null && (
              <g stroke={fg(55)} strokeWidth={1}>
                <line x1={L.grid.x0 + nameW} x2={L.grid.x1} y1={L.ruler + 0.5} y2={L.ruler + 0.5} />
                {[0, 1, 2, 3, 4].map(b => { const x = L.grid.x0 + nameW + ((L.grid.x1 - L.grid.x0 - nameW) * b) / 4; return <line key={b} x1={x} x2={x} y1={L.ruler!} y2={L.ruler! - 5} /> })}
              </g>
            )}
          </svg>
          <span
            role="slider"
            aria-label="Swing"
            aria-valuemin={50}
            aria-valuemax={75}
            aria-valuenow={Math.round(swing)}
            className="absolute touch-none"
            style={{ ...abs(L.swing), cursor: props.onValueChange && !isDriven("swing") ? "ns-resize" : undefined }}
            onPointerDown={dragSwing}
            onDoubleClick={() => { if (props.onValueChange && !isDriven("swing") && swing !== 50) props.onValueChange("swing", 50, true) }}
          />

          {/* The strips, FX 1 on the left rail and FX 2 on the right, the module's own: a faint track, the amount filled, a 2 px accent line as its handle. */}
          {L.strips.map((r, n) => {
            const i = n as 0 | 1
            const strip = strips[i]
            const key = `fx${i + 1}Amount`
            const pct = `${strip.amount}%`
            const control = { id: key, label: `FX ${i + 1} amount`, value: strip.amount, min: 0, max: 100 }
            const pad = (
              <span
                role="slider"
                aria-label={`FX ${i + 1} amount`}
                data-hint={props.onStripAmountChange && !isDriven(key) ? `FX ${i + 1}: press and slide to bend the notes by ${FX_NAMES[strip.type]}; let go and it falls back to 0 unless latched${props.onLatchChange && !isDriven(`fx${i + 1}Latch`) ? ". Latch: Shift+press or a double tap" : ""}` : undefined}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={strip.amount}
                className="relative block h-full w-full touch-none overflow-hidden"
                style={{ background: fg(8), cursor: props.onStripAmountChange && !isDriven(key) ? "ns-resize" : undefined, boxShadow: latch?.[i] ? `inset 0 0 0 1px ${MODULE_ACCENT}` : undefined }}
                onPointerDown={ev => touchStrip(i, ev)}
                onContextMenu={ev => props.onControlMenu?.(control, ev)}
              >
                <span className="absolute right-0 bottom-0 left-0" style={{ height: pct, background: `color-mix(in oklch, ${MODULE_ACCENT} 50%, transparent)` }} />
                {strip.amount > 0 && <span className="absolute right-0 left-0" style={{ bottom: pct, height: 2, background: MODULE_ACCENT }} />}
                {r.h > 24 && <span className="absolute top-1 right-0 left-0 text-center text-[9.5px] font-bold">{`FX${i + 1}`}</span>}
              </span>
            )
            return (
              <div key={i} className="absolute flex" style={abs(r)}>
                <ModuleControlOverlay overlay={props.controlOverlay?.({ ...control, locked: isDriven(key) })} className="h-full w-full">{pad}</ModuleControlOverlay>
              </div>
            )
          })}

          {/* Centre: the grid; a tap on a cell sets or clears its hit, a tap on a name mutes its voice. */}
          {rows.map((voice, r) => {
            if (!nameW) return null
            const muted = !!voices[voice]?.muted
            const name = voices[voice]?.name ?? `Vc ${voice + 1}`
            const hot = struck.has(voice) || (!!e && voice === e.voice)
            return (
              <button
                key={voice}
                type="button"
                disabled={!props.onMuteChange}
                aria-pressed={muted}
                aria-label={`${name} · mute`}
                className="absolute overflow-hidden border-0 bg-transparent p-0 text-left leading-none whitespace-nowrap enabled:cursor-pointer"
                style={{ left: L.grid.x0, top: L.grid.y0 + r * rh, width: nameW - 4, height: rh, fontSize: Math.min(10, rh * 0.75), color: muted ? fg(30) : hot ? MODULE_ACCENT : fg(60), textDecoration: muted ? "line-through" : undefined }}
                onClick={() => props.onMuteChange?.(voice, !muted)}
              >
                {name}
              </button>
            )
          })}
          {grid}
          {/* The cells struck at the playhead, in the accent over the grid (which waits for the beat to change). */}
          {at >= 0 && rows.map((voice, r) => (velocityAt(voice, at) > 0 && struck.has(voice) && !voices[voice]?.muted
            ? <span key={voice} aria-hidden="true" className="pointer-events-none absolute" style={{ left: L.grid.x0 + nameW + at * cw + swingOff(at) + gap / 2, top: L.grid.y0 + r * rh + gap / 2, width: cw - gap, height: rh - gap, background: MODULE_ACCENT }} />
            : null))}
          {!rows.length && <span className="absolute text-center text-[10px]" style={{ left: L.grid.x0, width: gridW, top: (L.grid.y0 + L.grid.y1) / 2 - 6, color: fg(45) }}>Empty beat</span>}
          {at >= 0 && rows.length > 0 && (
            <span data-slot="drum-sequencer-playhead" aria-hidden="true" className="pointer-events-none absolute" style={{ left: L.grid.x0 + nameW + (at + 0.5) * cw + swingOff(at), top: L.grid.y0 - 2, width: 1, height: gridH + 4, background: MODULE_ACCENT }} />
          )}
        </div>
      )}
    </div>
  )
}
