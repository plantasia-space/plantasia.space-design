"use client"

import * as React from "react"
import { cn } from "../utils"
import { Button } from "../button"
import { Kbd } from "../kbd"
import { type ArrowGateProps, isInteractive } from "./types"
import { LockOverlay } from "./arrow-overlay"
import { clamp, colorSlots, startWindowDrag, type StopDrag } from "./arrow-shared"
import {
  COMPUTER_KEYS,
  type KeysScale,
  fillOctaves,
  firstNote,
  inScale,
  keyboardLayout,
  maxOctave,
  MIN_OCTAVE,
  noteName,
  parseMidi,
  type KeyName,
  velocityFromY,
} from "./keys-model"

export type { KeysScale } from "./keys-model"
export { noteName } from "./keys-model"

export type NoteSource = "pointer" | "keys" | "midi"

export interface HeldNote {
  note: number
  velocity: number
  source: NoteSource
}

const DEFAULT_COLORS = [
  "var(--highlight)",
  "var(--background)",
  "var(--foreground)",
  "var(--border)",
  "var(--muted-foreground)",
] as const

export type KeysProps = {
  className?: string
  /** Number of keys when fit="range". 25 = two octaves. */
  range?: number
  /** 'fill' shows as many whole octaves as fit the container at `keyWidth`. */
  fit?: "range" | "fill"
  /** Natural key width in px. 'stretch' fills the width (for mobile). Keys never stretch otherwise. */
  keyWidth?: number | "stretch"
  /** Octave of the first C, numbered as it reads: 3 starts at C3 = 60, −1 (C-1) is the lowest. Controlled; pair with onOctaveChange. */
  octave?: number
  /** Initial octave of the view when uncontrolled, and of the computer keys always. */
  defaultOctave?: number
  /** 'mono' releases the previous note when a new one starts. */
  mode?: "poly" | "mono"
  /** Held notes to display, for apps that own note state. Shown alongside the ones played here. */
  notes?: HeldNote[]
  /** Notes kept after their key was let go (an arpeggiator's Hold): a dashed outline on their keys. */
  latched?: readonly number[]
  /**
   * Notes an app plays from the held ones right now (the step an arpeggiator sounds): their keys
   * filled in the active colour. While set, a held key shows as a tint, so the two read apart.
   */
  playing?: readonly number[]
  /** Play with mouse or finger. Each pointer holds its own note. */
  pointer?: boolean
  /** Press height sets velocity (top 127, bottom 24). Off: every note uses defaultVelocity. */
  velocity?: boolean
  /** Used by computer keys and when velocity is off. */
  defaultVelocity?: number
  /**
   * Play from the computer keyboard (A W S E D … ; '), Z / X for octaves,
   * C / V for velocity. The key listener exists only while this is on, and
   * ignores typing in fields.
   */
  computerKeys?: boolean
  /** Show − / + and enable Z / X. */
  octaveControls?: boolean
  /** Request Web MIDI access — only while on. Incoming notes, pitch bend and CC1 show. */
  midiInput?: boolean
  /** Incoming notes outside the range: ignore on screen, or shift the octave to show them. */
  inputMode?: "visible" | "follow"
  /** Pitch-bend (springs back) and modulation (stays) strips. */
  wheels?: boolean
  /** Darkens out-of-scale keys (still playable) and marks the root. */
  scale?: KeysScale | null
  /** A square in the active colour at the foot of every key in the scale, so the scale reads at a glance. */
  scaleMarks?: boolean
  /**
   * Edits the scale instead of playing: a press on a key flips its pitch class in or out (the app
   * updates `scale`). The root's key does nothing. Notes held by the app still show.
   */
  onScaleToggle?: (pitchClass: number) => void
  /** Note names on the keys: only the Cs, every natural, or none. */
  labels?: "c" | "all" | "none"
  /** What a key is called where the host says otherwise (a kit's "Snare"): shown on every named key, whatever `labels` says (up a sharp), and read aloud. */
  keyNames?: (note: number) => KeyName | null
  /**
   * Semicolon-separated colors, any CSS color incl. `var(--token)`:
   * 0 active · 1 natural · 2 sharp · 3 divider · 4 label. The defaults follow
   * the mode: a piano in light, a harpsichord in dark.
   */
  colors?: string
  onNoteOn?: (note: number, velocity: number, source: NoteSource) => void
  onNoteOff?: (note: number, velocity: number, source: NoteSource) => void
  /** −1…1, live; a final 0 when the strip springs back. */
  onPitchBend?: (value: number) => void
  /** 0…1, live. */
  onModulation?: (value: number) => void
  onOctaveChange?: (octave: number) => void
  "aria-label"?: string
} & ArrowGateProps &
  Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "inputMode">

/**
 * On-screen MIDI keyboard. Every input source is an opt-in prop, and an off
 * feature mounts nothing. Keys only reports notes — the app decides what
 * sounds. readOnly turns it into a monitor: MIDI shows, the pointer does nothing.
 */
export function Keys({
  className,
  range = 25,
  fit = "range",
  keyWidth = 22,
  octave,
  defaultOctave = 2,
  mode = "poly",
  notes,
  latched,
  playing,
  pointer = true,
  velocity = true,
  defaultVelocity = 96,
  computerKeys = false,
  octaveControls = true,
  midiInput = false,
  inputMode = "visible",
  wheels = false,
  scale = null,
  scaleMarks = false,
  onScaleToggle,
  labels = "c",
  keyNames,
  colors,
  onNoteOn,
  onNoteOff,
  onPitchBend,
  onModulation,
  onOctaveChange,
  readOnly = false,
  disabled = false,
  locked = false,
  "aria-label": ariaLabel = "Keyboard",
  ...rest
}: KeysProps) {
  const interactive = isInteractive({ readOnly, disabled, locked })
  const gated = disabled || locked
  const [ACTIVE, NATURAL, SHARP, DIVIDER, LABEL] = colorSlots(colors, DEFAULT_COLORS)

  // ── How many keys ────────────────────────────────────────────────────────
  const bedRef = React.useRef<HTMLDivElement | null>(null)
  const [bedWidth, setBedWidth] = React.useState(0)
  const kw = keyWidth === "stretch" ? 0 : keyWidth
  const measuring = fit === "fill" && kw > 0
  React.useEffect(() => {
    if (!measuring || !bedRef.current || typeof ResizeObserver === "undefined") return
    const el = bedRef.current
    const measure = () => setBedWidth(Math.floor(el.getBoundingClientRect().width))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [measuring])
  const count = measuring && bedWidth > 0 ? fillOctaves(bedWidth, kw) * 12 + 1 : Math.max(1, range)

  // ── Octave (controlled or not) ───────────────────────────────────────────
  const [internalOctave, setInternalOctave] = React.useState(defaultOctave)
  const oct = clamp(octave ?? internalOctave, MIN_OCTAVE, maxOctave(count))
  const first = firstNote(oct)
  const layout = keyboardLayout(first, count)

  // ── Held notes ───────────────────────────────────────────────────────────
  // A note can be held by several owners at once — two fingers, a finger and a
  // computer key, a finger and MIDI. It sounds from its first owner and stops
  // when its last owner lets go, so lifting one finger never cuts another off.
  type Owner = string // "p<pointerId>" | "k<key>" | "midi"
  // `reported`: whether onNoteOn went out for this note. Its onNoteOff follows
  // that, not the current mode — so flipping readOnly while a note is held can
  // neither strand a sounding note nor send an unmatched note-off.
  type HeldEntry = HeldNote & { owners: Map<Owner, NoteSource>; reported: boolean }
  const [held, setHeld] = React.useState<Map<number, HeldEntry>>(() => new Map())
  const heldRef = React.useRef(held)
  heldRef.current = held
  const [vel, setVel] = React.useState(defaultVelocity)
  const velRef = React.useRef(vel)
  velRef.current = vel
  // Latest callbacks and gates for listeners that outlive a render.
  const cb = React.useRef({ onNoteOn, onNoteOff, onPitchBend, onModulation, onOctaveChange })
  cb.current = { onNoteOn, onNoteOff, onPitchBend, onModulation, onOctaveChange }
  const readOnlyRef = React.useRef(readOnly)
  readOnlyRef.current = readOnly
  // Read-only is a monitor: incoming MIDI shows on the keys, but it is not input,
  // so it reports nothing.
  const silent = (source: NoteSource) => source === "midi" && readOnlyRef.current
  // pointerId → note, and computer key → note, for what this keyboard is playing.
  const pointerNotes = React.useRef(new Map<number, number>())
  const keyNotes = React.useRef(new Map<string, number>())

  const commitHeld = (next: Map<number, HeldEntry>) => {
    heldRef.current = next
    setHeld(next)
  }

  const noteOff = React.useCallback((note: number, owner: Owner) => {
    const h = heldRef.current.get(note)
    const source = h?.owners.get(owner)
    if (!h || !source) return
    const owners = new Map(h.owners)
    owners.delete(owner)
    const next = new Map(heldRef.current)
    if (owners.size) {
      next.set(note, { ...h, owners, source: [...owners.values()].pop()! })
      commitHeld(next)
      return
    }
    next.delete(note)
    commitHeld(next)
    if (h.reported) cb.current.onNoteOff?.(note, 0, source)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const noteOn = React.useCallback((note: number, v: number, source: NoteSource, owner: Owner) => {
    if (note < 0 || note > 127) return
    if (mode === "mono" && source !== "midi") {
      for (const h of heldRef.current.values()) {
        if (h.note === note) continue
        for (const [o, src] of h.owners) if (src !== "midi") noteOff(h.note, o)
      }
    }
    const existing = heldRef.current.get(note)
    const owners = new Map(existing?.owners)
    owners.set(owner, source)
    // Report once per note: on its first reportable owner.
    const report = !existing?.reported && !silent(source)
    const next = new Map(heldRef.current)
    next.set(note, { note, velocity: v, source, owners, reported: !!existing?.reported || report })
    commitHeld(next)
    if (report) cb.current.onNoteOn?.(note, v, source)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, noteOff])

  /** Release everything this keyboard started (pointer + computer keys). */
  const releaseLocal = React.useCallback(() => {
    for (const h of heldRef.current.values()) {
      for (const [o, src] of h.owners) if (src !== "midi") noteOff(h.note, o)
    }
    pointerNotes.current.clear()
    keyNotes.current.clear()
  }, [noteOff])

  const setOctave = React.useCallback((o: number) => {
    const next = clamp(o, MIN_OCTAVE, maxOctave(count))
    if (next === oct) return
    releaseLocal()
    if (octave === undefined) setInternalOctave(next)
    cb.current.onOctaveChange?.(next)
  }, [count, oct, octave, releaseLocal])
  const setOctaveRef = React.useRef(setOctave)
  setOctaveRef.current = setOctave

  // The computer keys keep their own octave: Z / X move them over the whole range, whatever part
  // of it is on screen. They start at defaultOctave (C2 by default), even when the view shows more.
  const [keysOctave, setKeysOctave] = React.useState(() => clamp(defaultOctave, MIN_OCTAVE, maxOctave(COMPUTER_KEYS.length)))
  const keysFirst = firstNote(keysOctave)
  const keysFirstRef = React.useRef(keysFirst)
  keysFirstRef.current = keysFirst
  // When the view moves away from them (− / +, or the app's octave), they come back to it.
  React.useEffect(() => {
    if (keysFirst >= first && keysFirst < first + count) return
    setKeysOctave(clamp(oct, MIN_OCTAVE, maxOctave(COMPUTER_KEYS.length)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first, count])

  // ── Pointer: one note per pointer, released anywhere ─────────────────────
  const interactiveRef = React.useRef(interactive)
  interactiveRef.current = interactive && pointer
  const velocityRef = React.useRef(velocity)
  velocityRef.current = velocity
  const defaultVelocityRef = React.useRef(defaultVelocity)
  defaultVelocityRef.current = defaultVelocity
  const onKeyPointerDown = (e: React.PointerEvent<HTMLElement>, note: number) => {
    if (!interactive || e.button !== 0) return
    if (onScaleToggle) {
      e.preventDefault()
      const pc = (((note - (scale?.root ?? 0)) % 12) + 12) % 12
      if (pc !== 0) onScaleToggle(((note % 12) + 12) % 12)
      return
    }
    if (!pointer) return
    e.preventDefault()
    const r = e.currentTarget.getBoundingClientRect()
    const v = velocity ? velocityFromY((e.clientY - r.top) / r.height) : defaultVelocity
    const owner = `p${e.pointerId}`
    const prev = pointerNotes.current.get(e.pointerId)
    if (prev !== undefined) noteOff(prev, owner)
    pointerNotes.current.set(e.pointerId, note)
    noteOn(note, v, "pointer", owner)
  }
  // Release per pointer, anywhere on screen, so several fingers each hold their own note.
  React.useEffect(() => {
    if (!pointer) return
    const up = (e: PointerEvent) => {
      const n = pointerNotes.current.get(e.pointerId)
      if (n === undefined) return
      pointerNotes.current.delete(e.pointerId)
      noteOff(n, `p${e.pointerId}`)
    }
    const blur = () => {
      for (const [id, n] of pointerNotes.current) noteOff(n, `p${id}`)
      pointerNotes.current.clear()
    }
    // Glide: a held pointer that slides onto another key of this keyboard lets the old note go
    // and plays the new one, velocity from where it enters. Touch captures to the first key, so
    // the key under the pointer is found by position, not by the event's target.
    const move = (e: PointerEvent) => {
      const held = pointerNotes.current.get(e.pointerId)
      if (held === undefined || !interactiveRef.current) return
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-note]")
      if (!el || !bedRef.current?.contains(el)) return
      const note = Number(el.dataset.note)
      if (note === held) return
      const r = el.getBoundingClientRect()
      const v = velocityRef.current ? velocityFromY((e.clientY - r.top) / r.height) : defaultVelocityRef.current
      const owner = `p${e.pointerId}`
      noteOff(held, owner)
      pointerNotes.current.set(e.pointerId, note)
      noteOn(note, v, "pointer", owner)
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up, true)
    window.addEventListener("pointercancel", up, true)
    window.addEventListener("blur", blur)
    return () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up, true)
      window.removeEventListener("pointercancel", up, true)
      window.removeEventListener("blur", blur)
    }
  }, [pointer, noteOn, noteOff])

  // ── Computer keys: listener only while on ────────────────────────────────
  const firstRef = React.useRef(first)
  firstRef.current = first
  const countRef = React.useRef(count)
  countRef.current = count
  React.useEffect(() => {
    if (!computerKeys || !interactive) return
    const typing = (t: EventTarget | null) => {
      const el = t as HTMLElement | null
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)
    }
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return
      const k = e.key.toLowerCase()
      if (octaveControls && (k === "z" || k === "x")) {
        const next = clamp(keysOctave + (k === "z" ? -1 : 1), MIN_OCTAVE, maxOctave(COMPUTER_KEYS.length))
        if (next === keysOctave) return
        for (const [key, n] of keyNotes.current) noteOff(n, `k${key}`)
        keyNotes.current.clear()
        setKeysOctave(next)
        // Keep them on screen: the view follows when they leave it.
        const lo = firstNote(next)
        if (lo < firstRef.current || lo + COMPUTER_KEYS.length > firstRef.current + countRef.current) setOctaveRef.current(next)
        return
      }
      if (k === "c" || k === "v") {
        setVel(v => clamp(v + (k === "c" ? -20 : 20), 1, 127))
        return
      }
      const i = (COMPUTER_KEYS as readonly string[]).indexOf(k)
      if (i < 0 || keyNotes.current.has(k)) return
      e.preventDefault()
      const note = keysFirstRef.current + i
      if (note > 127) return
      keyNotes.current.set(k, note)
      noteOn(note, velRef.current, "keys", `k${k}`)
    }
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      const note = keyNotes.current.get(k)
      if (note === undefined) return
      keyNotes.current.delete(k)
      noteOff(note, `k${k}`)
    }
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      for (const [k, n] of keyNotes.current) noteOff(n, `k${k}`)
      keyNotes.current.clear()
    }
  }, [computerKeys, interactive, octaveControls, keysOctave, noteOn, noteOff])

  // ── Wheels ───────────────────────────────────────────────────────────────
  const [bend, setBend] = React.useState(0)
  const [mod, setMod] = React.useState(0)
  const wheelDrag = React.useRef<StopDrag | null>(null)
  React.useEffect(() => () => wheelDrag.current?.(), [])
  const onWheelDown = (e: React.PointerEvent<HTMLElement>, which: "bend" | "mod") => {
    if (!interactive || e.button !== 0) return
    e.preventDefault()
    const r = e.currentTarget.getBoundingClientRect()
    const at = (ev: { clientY: number }) => {
      const y = clamp((ev.clientY - r.top) / r.height, 0, 1)
      if (which === "bend") {
        const b = clamp(1 - 2 * y, -1, 1)
        setBend(b)
        cb.current.onPitchBend?.(b)
      } else {
        setMod(1 - y)
        cb.current.onModulation?.(1 - y)
      }
    }
    at(e)
    wheelDrag.current?.({ end: true })
    wheelDrag.current = startWindowDrag(at, () => {
      wheelDrag.current = null
      if (which === "bend") {
        setBend(0)
        cb.current.onPitchBend?.(0)
      }
    }, e.pointerId)
  }

  // A gate turning on ends whatever is being played here — notes and wheel drags.
  React.useEffect(() => {
    if (interactive) return
    releaseLocal()
    wheelDrag.current?.({ end: true })
  }, [interactive, releaseLocal])

  // ── MIDI in: access requested only while on ─────────────────────────────
  // Listeners are added beside any the app (or another Keys) installed and
  // removed by identity — never by clearing onmidimessage.
  React.useEffect(() => {
    if (!midiInput || gated || typeof navigator === "undefined" || !navigator.requestMIDIAccess) return
    let cancelled = false
    let access: MIDIAccess | null = null
    const attached = new Set<MIDIInput>()
    const onMessage = (m: Event) => {
      const data = (m as MIDIMessageEvent).data
      if (!data) return
      const ev = parseMidi(data)
      if (!ev) return
      if (ev.type === "noteon") {
        const lo = firstRef.current
        if (inputMode === "follow" && (ev.note < lo || ev.note >= lo + countRef.current)) {
          setOctaveRef.current(Math.floor(ev.note / 12) - 2)
        }
        noteOn(ev.note, ev.velocity, "midi", "midi")
      } else if (ev.type === "noteoff") noteOff(ev.note, "midi")
      else if (ev.type === "bend") {
        setBend(ev.value)
        if (!readOnlyRef.current) cb.current.onPitchBend?.(ev.value)
      } else {
        setMod(ev.value)
        if (!readOnlyRef.current) cb.current.onModulation?.(ev.value)
      }
    }
    const attach = () => access?.inputs.forEach(input => {
      if (attached.has(input)) return
      input.addEventListener("midimessage", onMessage)
      attached.add(input)
    })
    navigator.requestMIDIAccess().then(
      a => {
        if (cancelled) return
        access = a
        attach()
        a.addEventListener("statechange", attach)
      },
      () => {},
    )
    return () => {
      cancelled = true
      access?.removeEventListener("statechange", attach)
      for (const input of attached) input.removeEventListener("midimessage", onMessage)
      attached.clear()
      for (const h of heldRef.current.values()) if (h.owners.has("midi")) noteOff(h.note, "midi")
    }
  }, [midiInput, gated, inputMode, noteOn, noteOff])

  // ── Render ───────────────────────────────────────────────────────────────
  const shown = new Map<number, HeldNote>(held)
  for (const n of notes ?? []) if (!shown.has(n.note)) shown.set(n.note, n)

  const naturalOff = `color-mix(in oklab, ${NATURAL} 78%, ${SHARP})`
  const sharpOff = `color-mix(in oklab, ${SHARP} 55%, ${NATURAL})`
  const sharpDim = `color-mix(in oklab, ${SHARP} 30%, ${NATURAL})`
  const lineDim = `color-mix(in oklab, ${DIVIDER} 35%, ${NATURAL})`
  const playable = interactive && (pointer || !!onScaleToggle)
  // Editing, the root's key takes no press.
  const pressable = (note: number) => playable && !(onScaleToggle && scale && ((note - scale.root) % 12 + 12) % 12 === 0)
  const scaleMark = (note: number, black: boolean) =>
    scaleMarks && scale && inScale(note, scale) ? (
      <span
        aria-hidden="true"
        data-slot="keys-scale-mark"
        className="pointer-events-none absolute left-1/2 size-1 -translate-x-1/2"
        style={{ bottom: black ? 3 : 4, background: gated ? lineDim : ACTIVE }}
      />
    ) : null
  const rootPc = scale ? ((scale.root % 12) + 12) % 12 : -1
  const letterAt = (note: number) => {
    const i = note - keysFirst
    return computerKeys && interactive && i >= 0 && i < COMPUTER_KEYS.length ? COMPUTER_KEYS[i].toUpperCase() : ""
  }

  const keyFill = (h: HeldNote | undefined, note: number) => {
    if (gated) return null
    if (playing?.includes(note)) {
      return <span aria-hidden="true" data-slot="keys-playing" className="pointer-events-none absolute inset-0" style={{ background: ACTIVE }} />
    }
    if (!h) return null
    const pct = h.source === "midi" || velocity ? (h.velocity / 127) * 100 : 100
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0"
        style={{ height: `${pct}%`, background: ACTIVE, opacity: h.source === "midi" || playing?.length ? 0.45 : 1 }}
      />
    )
  }
  const keyOutline = (h: HeldNote | undefined, note: number) =>
    gated ? undefined : latched?.includes(note) && !h ? `2px dashed ${ACTIVE}` : h?.source === "midi" ? `2px solid ${ACTIVE}` : undefined
  const rootBar = (note: number) =>
    scale && ((note % 12) + 12) % 12 === rootPc ? (
      <span
        aria-hidden="true"
        data-slot="keys-root"
        className="pointer-events-none absolute left-1/4 right-1/4 top-1.5 h-0.5"
        style={{ background: gated ? lineDim : ACTIVE }}
      />
    ) : null

  // A keyboard of a fixed width (a px keyWidth, a set range) is as wide as its keys; one that fills
  // or stretches takes the container's width.
  const fixedWidth = keyWidth !== "stretch" && fit !== "fill"
  const naturals = layout.keys.filter(k => !k.black)
  const sharps = layout.keys.filter(k => k.black)
  const bedStyle: React.CSSProperties =
    keyWidth === "stretch" ? { width: "100%" } : { width: layout.naturals * kw + 2, maxWidth: "100%" }

  const keyA11y = (note: number, h: HeldNote | undefined) => ({
    "data-note": note,
    "data-held": h ? h.source : undefined,
    "aria-label": keyNames?.(note)?.name ?? noteName(note),
    title: keyNames?.(note)?.name,
    "aria-pressed": !!h,
  })

  return (
    <div
      data-slot="keys"
      data-locked={locked || undefined}
      data-readonly={readOnly || undefined}
      role="group"
      aria-label={ariaLabel}
      aria-disabled={gated || undefined}
      className={cn("flex flex-col gap-1.5 select-none", fixedWidth ? "w-fit max-w-full" : "w-full", gated && "cursor-not-allowed", className)}
      {...rest}
    >
      <div className="flex h-24 min-h-0 flex-auto items-stretch gap-2.5">
        {wheels && (
          <div data-slot="keys-wheels" className="flex flex-none gap-1.5">
            {(["bend", "mod"] as const).map(which => (
              <div key={which} className="flex flex-col items-center gap-1">
                <div
                  data-wheel={which}
                  role="slider"
                  aria-label={which === "bend" ? "Pitch bend" : "Modulation"}
                  data-hint={which === "bend" ? "Pitch bend: bends the notes up or down, and springs back when let go" : "Modulation: moves what the instrument maps to its mod wheel"}
                  aria-valuemin={which === "bend" ? -1 : 0}
                  aria-valuemax={1}
                  aria-valuenow={which === "bend" ? bend : mod}
                  className="relative w-[22px] flex-1 touch-none border"
                  style={{ borderColor: gated ? lineDim : DIVIDER, cursor: interactive ? "ns-resize" : undefined }}
                  onPointerDown={e => onWheelDown(e, which)}
                >
                  {which === "bend" ? (
                    <span className="absolute inset-x-0 top-1/2 h-px" style={{ background: DIVIDER }} />
                  ) : (
                    !gated && <span className="absolute inset-x-0 bottom-0" style={{ height: `${mod * 100}%`, background: ACTIVE, opacity: 0.3 }} />
                  )}
                  {!gated && (
                    <span
                      className="pointer-events-none absolute inset-x-[3px] h-1 -translate-y-1/2"
                      style={{ top: `${(which === "bend" ? (1 - (bend + 1) / 2) : 1 - mod) * 100}%`, background: ACTIVE }}
                    />
                  )}
                </div>
                <span className="text-[9.5px] text-muted-foreground">{which}</span>
              </div>
            ))}
          </div>
        )}
        <div ref={bedRef} className="flex min-w-0 flex-1">
          <div
            data-slot="keys-bed"
            className="relative flex h-full flex-none touch-none border"
            style={{ ...bedStyle, borderColor: gated ? lineDim : DIVIDER }}
          >
            {naturals.map((k, i) => {
              const h = shown.get(k.note)
              const on = inScale(k.note, scale)
              const letter = letterAt(k.note)
              const named = keyNames?.(k.note)
              const label = named ? named.short ?? named.name : labels === "all" || (labels === "c" && k.note % 12 === 0) ? noteName(k.note) : ""
              return (
                <div
                  key={k.note}
                  {...keyA11y(k.note, h)}
                  className="relative h-full min-w-0 flex-1 overflow-hidden"
                  style={{
                    background: on || gated ? NATURAL : naturalOff,
                    borderRight: i === naturals.length - 1 ? "none" : `1px solid ${gated ? lineDim : DIVIDER}`,
                    outline: keyOutline(h, k.note),
                    outlineOffset: -2,
                    cursor: pressable(k.note) ? "pointer" : undefined,
                  }}
                  onPointerDown={e => onKeyPointerDown(e, k.note)}
                >
                  {keyFill(h, k.note)}
                  {rootBar(k.note)}
                  {scaleMark(k.note, false)}
                  {letter && (
                    <span className="pointer-events-none absolute inset-x-0 bottom-[22px] text-center text-[9.5px]" style={{ color: `color-mix(in oklab, ${SHARP} 50%, transparent)` }}>
                      {letter}
                    </span>
                  )}
                  {label && (
                    <span className="pointer-events-none absolute inset-x-0 bottom-1.5 truncate px-px text-center text-[10px]" style={{ color: gated ? lineDim : LABEL, opacity: named?.silent ? 0.45 : undefined }}>
                      {label}
                    </span>
                  )}
                </div>
              )
            })}
            {sharps.map(k => {
              const h = shown.get(k.note)
              const on = inScale(k.note, scale)
              const letter = letterAt(k.note)
              const named = keyNames?.(k.note)
              return (
                <div
                  key={k.note}
                  {...keyA11y(k.note, h)}
                  className="absolute top-0 z-[2] h-[60%] -translate-x-1/2 overflow-hidden"
                  style={{
                    left: `${(k.naturalIndex / layout.naturals) * 100}%`,
                    width: `${62 / layout.naturals}%`,
                    background: gated ? sharpDim : on ? SHARP : sharpOff,
                    outline: keyOutline(h, k.note),
                    outlineOffset: -2,
                    cursor: pressable(k.note) ? "pointer" : undefined,
                  }}
                  onPointerDown={e => onKeyPointerDown(e, k.note)}
                >
                  {keyFill(h, k.note)}
                  {rootBar(k.note)}
                  {scaleMark(k.note, true)}
                  {named && (
                    // A sharp is too narrow for a word across it: the name reads up the key.
                    <span className="pointer-events-none absolute left-1/2 top-1 max-h-[calc(100%-22px)] -translate-x-1/2 truncate text-[8px] leading-none [writing-mode:vertical-rl] rotate-180" style={{ color: NATURAL, opacity: named.silent ? 0.45 : undefined }}>
                      {named.short ?? named.name}
                    </span>
                  )}
                  {letter && (
                    <span className="pointer-events-none absolute inset-x-0 bottom-1 text-center text-[9px]" style={{ color: NATURAL }}>
                      {letter}
                    </span>
                  )}
                </div>
              )
            })}
            <LockOverlay locked={locked} />
          </div>
        </div>
      </div>
      {(octaveControls || (computerKeys && interactive)) && (
        // Under the keys, as wide as they are: the range on the left, the computer keys on the right.
        <div data-slot="keys-footer" className="flex flex-wrap items-center gap-3">
          {octaveControls && (
            <div data-slot="keys-toolbar" className="flex items-center gap-3 text-xs text-muted-foreground">
              {octaveControls && (
                <span className="flex items-center gap-1.5">
                  <Button variant="ghost" size="sm" aria-label="Octave down" data-hint="Moves the keys an octave down" disabled={!interactive || oct <= MIN_OCTAVE} onClick={() => setOctave(oct - 1)}>
                    −
                  </Button>
                  <span className="min-w-[4.5rem] text-center tabular-nums text-foreground">
                    {noteName(first)} – {noteName(first + count - 1)}
                  </span>
                  <Button variant="ghost" size="sm" aria-label="Octave up" data-hint="Moves the keys an octave up" disabled={!interactive || oct >= maxOctave(count)} onClick={() => setOctave(oct + 1)}>
                    +
                  </Button>
                </span>
              )}
            </div>
          )}
          {computerKeys && interactive && (
            // What the computer keys do besides play, drawn as the keys themselves.
            <div data-slot="keys-hint" className="ml-auto flex flex-wrap items-center justify-end gap-3 text-[10px] text-muted-foreground">
              {octaveControls && (
                <span className="flex items-center gap-1">
                  <Kbd>Z</Kbd>
                  <Kbd>X</Kbd>
                  Octave
                </span>
              )}
              <span className="flex items-center gap-1 tabular-nums">
                <Kbd>C</Kbd>
                <Kbd>V</Kbd>
                Velocity {vel}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
