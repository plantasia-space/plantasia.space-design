"use client"

import { DOUBLE_TAP_MS } from "./module-screen-model"
import * as React from "react"
import { cn } from "../utils"
import { type ArrowGateProps, isInteractive } from "../arrow/types"
import { MODULE_ACCENT, moduleFg as fg } from "./module-tokens"

/** One step of a pattern, as its ring draws it. */
export type PatternRingStep = {
  /** The step plays; a rest is drawn faint. */
  on: boolean
  /** How far its spoke reaches, 0 … 1 (the higher the note, the longer). */
  level: number
}

/** A pattern's place among the others. */
export type PatternPadState = "playing" | "queued" | "idle" | "empty"

export type PatternPadData = {
  /** 1-based. */
  number: number
  /** Its name; without one it reads "Pattern 7". */
  name?: string
  state: PatternPadState
  /** The playing pattern was edited since it was stored. */
  edited?: boolean
  /** One pass of its loop, a step each, from the top clockwise. Empty for an empty pattern. */
  steps: readonly PatternRingStep[]
}

const PAD_LOOK: Record<PatternPadState, React.CSSProperties> = {
  playing: { background: MODULE_ACCENT, color: "var(--background)", border: `1px solid ${MODULE_ACCENT}` },
  queued: { background: fg(8), color: "var(--foreground)", border: `2px solid ${MODULE_ACCENT}` },
  idle: { background: fg(10), color: "var(--foreground)", border: "1px solid transparent" },
  empty: { background: "transparent", color: fg(40), border: `1px dashed ${fg(22)}` },
}

/**
 * Where a playing pattern is in its loop, drawn as a short bright arc going round the pad's edge once
 * a loop (the browser's own animation: no frame work). `phase` is where it is now (0 … 1, 0 at the
 * top), `seconds` a loop's length. `key` names the run: a new one (a launch, a tempo) starts the arc
 * again from its phase; the same one keeps it going.
 */
export type PatternPadSweep = { key: string; seconds: number; phase: number }

/** The arc: a fading tail behind its head, a 2 px line just outside the pad (on the dark around it, not its fill). */
const SWEEP_ARC = "conic-gradient(from 0deg, transparent 0deg 290deg, var(--foreground) 360deg)"
const SWEEP_MASK = "radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 2px))"
const SWEEP_OUT = -4

function PadSweep({ seconds, phase }: { seconds: number; phase: number }) {
  // Where it starts is read once (the host keys a run, the loop's length too): the animation runs from there on its own.
  const [delay] = React.useState(() => -(((phase % 1) + 1) % 1) * seconds)
  return (
    <span
      aria-hidden="true"
      data-slot="pattern-pad-sweep"
      className="pointer-events-none absolute animate-spin rounded-full motion-reduce:hidden"
      style={{ inset: SWEEP_OUT, animationDuration: `${seconds}s`, animationDelay: `${delay}s`, background: SWEEP_ARC, mask: SWEEP_MASK, WebkitMask: SWEEP_MASK }}
    />
  )
}

/** A pattern's look by its state, for a host drawing its own cell (a numbered strip beside the pads). */
export const patternPadLook = (state: PatternPadState): React.CSSProperties => PAD_LOOK[state]

/** What a pattern reads as: its name, or "Pattern 7". */
export const patternPadName = (pad: Pick<PatternPadData, "number" | "name">) => pad.name?.trim() || `Pattern ${pad.number}`

/** The longest name a pattern takes. */
export const PATTERN_NAME_MAX = 12

/**
 * One pass of a pattern's loop as a ring: a spoke per step, from the top clockwise, longer the higher
 * its note and faint where it rests. Drawn in `currentColor`, in a 100 × 100 box that fills its parent.
 */
export const PatternRing = React.memo(function PatternRing({ steps, className }: { steps: readonly PatternRingStep[]; className?: string }) {
  const n = steps.length
  // A spoke never wider than its share of the inner circle, so neighbours stay apart at 32 steps.
  const width = n ? Math.min(6.5, ((2 * Math.PI * 22) / n) * 0.72) : 0
  const path = (want: boolean) => steps.map((step, i) => {
    if (step.on !== want) return ""
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n
    const r = 27 + Math.max(0, Math.min(1, step.level)) * 17
    const c = Math.cos(a)
    const s = Math.sin(a)
    return `M${(50 + 22 * c).toFixed(1)} ${(50 + 22 * s).toFixed(1)}L${(50 + r * c).toFixed(1)} ${(50 + r * s).toFixed(1)}`
  }).join("")
  return (
    <svg data-slot="pattern-ring" viewBox="0 0 100 100" aria-hidden="true" className={cn("block size-full", className)}>
      <circle cx="50" cy="50" r="19" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.4" />
      {n > 0 && <path d={path(false)} fill="none" stroke="currentColor" strokeWidth={width} opacity="0.22" />}
      {n > 0 && <path d={path(true)} fill="none" stroke="currentColor" strokeWidth={width} />}
    </svg>
  )
})

/** Ctrl+R or F2: the key that names a pattern (never ⌘R or Alt, which stay the browser's). */
const isNameKey = (event: React.KeyboardEvent) => event.key === "F2" || ((event.key === "r" || event.key === "R") && event.ctrlKey && !event.metaKey && !event.altKey)

/** A finger held this long on a pad names its pattern (as a Drum sequencer's beat takes its name). */
export const PATTERN_NAME_HOLD_MS = 550
/** A second tap within this long opens a pad that opens (`onOpen`) instead of pressing it: the module screens' double tap. */
export const PATTERN_OPEN_MS = DOUBLE_TAP_MS

export type PatternPadProps = {
  className?: string
  pad: PatternPadData
  /** With its name under it and its tag above ("edited", "next"). Off: the ring and its number only. */
  text?: boolean
  /** The widest its ring grows, px: it sizes to its cell below that, so circles never touch. */
  ring?: number
  onPress?: () => void
  /**
   * Two quick taps or clicks on the pad: open it (a clip in its editor), without a press. Given, a
   * single tap presses once the double tap's moment has passed (a key's press stays at once), and
   * naming moves to a double click on the name under the pad; a finger held on the pad still names it.
   */
  onOpen?: () => void
  /** Empty, it is a stop (a clip launcher's empty slot): a small square in place of its number, no name. */
  stop?: boolean
  /** Its number in the middle (default). Off where the host shows it already (a scene's row). */
  numbered?: boolean
  /** Where it plays in its loop, round its edge; none while it does not play. */
  sweep?: PatternPadSweep | null
  /** Its name is being typed (the host says so: the grid opens one at a time). */
  naming?: boolean
  /** Asked to be named: a finger held on it, or a double click (on its name when `onOpen` is given).
   *  Without it the pad takes no name; a stop never does. */
  onStartNaming?: () => void
  /** The field was left: the name to keep (empty: none), or null (Escape: as it was). */
  onFinishNaming?: (name: string | null) => void
  /**
   * A click on its name: select it, without a press (the host's own pick, for its edits: delete,
   * duplicate, copy, move). Given, the name is a button (an empty pad's and a stop's too: a place to
   * paste into); a double click on it still names the pad.
   */
  onSelect?: () => void
  /** The host's pick: a ring round the pad, clear of its sweep, and its name underlined. */
  selected?: boolean
} & ArrowGateProps

/**
 * A pattern as a round pad: its ring, its number in the middle, its name under it. It plays (filled),
 * waits for the launch grid (outlined, blinking), holds a pattern, or is empty (dashed).
 *
 * Naming, as a Drum sequencer's beat: a finger held on the pad (its pick then waits for the finger
 * to lift, so a hold never launches), or a double click (on its name, when a double tap opens the
 * pad). Enter keeps, Escape leaves. With `onSelect`, a click on the name selects the pad, never pressing it.
 */
export function PatternPad({ className, pad, text = true, ring = 104, onPress, onOpen, stop = false, numbered = true, sweep = null, naming = false, onStartNaming, onFinishNaming, onSelect, selected = false, readOnly = false, disabled = false, locked = false }: PatternPadProps) {
  const interactive = isInteractive({ readOnly, disabled, locked })
  const empty = pad.state === "empty"
  const name = patternPadName(pad)
  const tag = pad.state === "queued" ? "next" : pad.state === "playing" && pad.edited ? "edited" : ""
  const asStop = empty && stop
  const said = asStop ? `Stop (${name})` : `${name}${pad.state === "playing" ? ", plays" : pad.state === "queued" ? ", waiting" : empty ? ", empty" : ""}${tag === "edited" ? ", edited" : ""}`
  const canName = interactive && text && !!onStartNaming && !asStop
  const opens = interactive && !!onOpen
  // A tap waiting to learn whether a second one makes it an open (then it never presses).
  const tap = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const dropTap = () => {
    if (tap.current) clearTimeout(tap.current)
    tap.current = null
  }
  // A pad that stops taking presses (locked, read-only) lets a tap waiting go unpressed.
  React.useEffect(() => { if (!interactive) dropTap() }, [interactive])
  React.useEffect(() => dropTap, [])
  // A finger's press under way: held long enough, it named the pad, and its click is not a pick.
  const hold = React.useRef<{ held: boolean; timer: ReturnType<typeof setTimeout> } | null>(null)
  const left = React.useRef(false)
  const letGo = () => {
    if (hold.current) clearTimeout(hold.current.timer)
  }
  React.useEffect(() => letGo, [])
  // One answer per naming: Enter, Escape or leaving the field, whichever comes first.
  React.useEffect(() => { if (naming) left.current = false }, [naming])
  const finish = (value: string | null) => {
    if (left.current) return
    left.current = true
    onFinishNaming?.(value === null ? null : value.trim().slice(0, PATTERN_NAME_MAX).trim())
  }
  return (
    <div
      data-slot="pattern-pad"
      data-state={pad.state}
      data-selected={selected || undefined}
      className={cn("flex min-w-0 flex-col items-center justify-center gap-0.5 font-sans", text ? "p-1.5" : "p-0.5", className)}
      style={{ color: empty ? fg(40) : "var(--foreground)" }}
    >
      {text && <span aria-hidden="true" className="h-3 self-end text-[10px] leading-3">{tag}</span>}
      <button
        type="button"
        aria-label={said}
        aria-pressed={pad.state === "playing"}
        data-hint={text ? undefined : name}
        disabled={!interactive || (!onPress && !onOpen)}
        onPointerDown={event => {
          letGo()
          hold.current = null
          if (!canName || event.pointerType !== "touch") return
          const mine = { held: false, timer: setTimeout(() => { mine.held = true; dropTap(); onStartNaming?.() }, PATTERN_NAME_HOLD_MS) }
          hold.current = mine
        }}
        onPointerUp={letGo}
        onPointerCancel={() => { letGo(); hold.current = null }}
        onClick={event => {
          const held = hold.current?.held
          hold.current = null
          if (held) return
          // A key's press (no pointer count) and a pad that opens nothing press at once.
          if (!opens || event.detail === 0) return onPress?.()
          // The browser counts the clicks (the system's own double-click time): the second opens, a
          // third does nothing; the first presses once no second came in time.
          if (event.detail > 1) {
            const waiting = !!tap.current
            dropTap()
            if (event.detail === 2 || waiting) onOpen?.()
            return
          }
          dropTap()
          tap.current = setTimeout(() => { tap.current = null; onPress?.() }, PATTERN_OPEN_MS)
        }}
        onDoubleClick={opens ? undefined : canName ? onStartNaming : undefined}
        // A held finger names the pad: the browser's own long-press menu stays shut.
        onContextMenu={event => { if (hold.current) event.preventDefault() }}
        className={cn("relative box-border aspect-square w-full flex-none cursor-pointer touch-manipulation select-none rounded-full p-0 disabled:cursor-default", pad.state === "queued" && "animate-pulse")}
        style={{ maxWidth: ring, ...PAD_LOOK[pad.state], ...(selected ? { outline: "1.5px solid var(--foreground)", outlineOffset: 4 } : null) }}
      >
        <PatternRing steps={empty ? [] : pad.steps} />
        <span className={cn("absolute inset-0 flex items-center justify-center font-bold tabular-nums", text ? "text-[13px]" : "text-[10px]")}>
          {asStop ? <span aria-hidden="true" className="block size-[22%] bg-current" /> : numbered ? pad.number : null}
        </span>
        {sweep && sweep.seconds > 0 && <PadSweep key={`${sweep.key}|${sweep.seconds}`} seconds={sweep.seconds} phase={sweep.phase} />}
      </button>
      {text && (naming ? (
        <input
          autoFocus
          aria-label={`Name of pattern ${pad.number}`}
          defaultValue={pad.name ?? ""}
          maxLength={PATTERN_NAME_MAX}
          onBlur={event => finish(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key === "Enter") finish(event.currentTarget.value)
            else if (event.key === "Escape") finish(null)
            // Ctrl+R while typing a name must not reload the page and lose it.
            else if (isNameKey(event)) event.preventDefault()
            event.stopPropagation()
          }}
          className="w-full min-w-0 border-0 border-b bg-transparent p-0 text-center text-[11px] text-foreground outline-none"
          style={{ borderColor: MODULE_ACCENT }}
        />
      ) : onSelect && interactive ? (
        <button
          type="button"
          data-slot="pattern-pad-name"
          aria-label={`Select ${asStop ? `empty place ${pad.number}` : name}`}
          aria-pressed={selected}
          onClick={onSelect}
          onDoubleClick={canName ? onStartNaming : undefined}
          className="min-h-4 w-full max-w-full cursor-pointer overflow-hidden border-0 border-b bg-transparent p-0 text-[11px] text-ellipsis whitespace-nowrap"
          style={{ color: "inherit", borderColor: selected ? MODULE_ACCENT : "transparent" }}
        >
          {asStop ? "\u00a0" : empty && !pad.name ? "Empty" : name}
        </button>
      ) : (
        <span
          onDoubleClick={canName && opens ? onStartNaming : undefined}
          className={cn("max-w-full overflow-hidden border-0 border-b border-transparent text-[11px] text-ellipsis whitespace-nowrap", canName && opens && "cursor-text")}
        >
          {asStop ? "\u00a0" : empty && !pad.name ? "Empty" : name}
        </span>
      ))}
    </div>
  )
}

export type PatternPadsProps = {
  className?: string
  pads: readonly PatternPadData[]
  /** How many a row holds: 8 across a desktop surface, 4 on a phone and on a module's screen. */
  columns?: number
  /** Names and tags (default). Off, for a module's screen: rings and numbers, the name on hover. */
  text?: boolean
  /** The widest a ring grows, px. */
  ring?: number
  /** The pad picked last, 1-based: the one Ctrl+R or F2 names. */
  selected?: number | null
  /** A pad tapped. */
  onPick?: (number: number) => void
  /** A pad tapped twice: open it, no pick (naming moves to a double click on its name). */
  onOpen?: (number: number) => void
  /** A click on a pad's name: the host's pick, without a press (`PatternPad.onSelect`); given, `selected` draws its ring. */
  onSelect?: (number: number) => void
  /** A pattern's new name (empty: none), one commit. Without it no pad takes a name. */
  onRename?: (number: number, name: string) => void
} & ArrowGateProps

/**
 * A sequencer's patterns as a grid of round pads (2 × 8, or 4 × 4): tap one to launch it. A circle
 * sizes to its cell, so circles never touch at any width.
 *
 * A pattern is named as a Drum sequencer's beat is: a finger held on its pad, a double click (on its
 * name, with `onOpen`), or Ctrl+R / F2 for the pad picked last while the focus is inside the grid.
 */
export function PatternPads({ className, pads, columns = 8, text = true, ring, selected = null, onPick, onOpen, onSelect, onRename, readOnly, disabled, locked }: PatternPadsProps) {
  const interactive = isInteractive({ readOnly, disabled, locked })
  const [naming, setNaming] = React.useState<number | null>(null)
  const canName = interactive && text && !!onRename
  const finish = (pad: PatternPadData, name: string | null) => {
    setNaming(null)
    if (name !== null && name !== (pad.name ?? "")) onRename?.(pad.number, name)
  }
  return (
    <div
      data-slot="pattern-pads"
      role="group"
      aria-label="Patterns"
      onKeyDown={event => {
        if (!canName || !isNameKey(event)) return
        // Ctrl+R is a key here, not the browser's reload, while the focus is inside the grid: with no
        // pad picked yet it names nothing, and still reloads nothing.
        event.preventDefault()
        if (naming === null && selected !== null) setNaming(selected)
      }}
      className={cn("grid w-full", text ? "gap-1" : "gap-[3px]", className)}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {pads.map(pad => (
        <PatternPad
          key={pad.number}
          pad={pad}
          text={text}
          ring={ring ?? (text ? 104 : 48)}
          onPress={onPick && (() => onPick(pad.number))}
          onOpen={onOpen && (() => onOpen(pad.number))}
          onSelect={onSelect && (() => onSelect(pad.number))}
          selected={!!onSelect && selected === pad.number}
          naming={naming === pad.number}
          onStartNaming={canName ? () => setNaming(pad.number) : undefined}
          onFinishNaming={name => finish(pad, name)}
          readOnly={readOnly}
          disabled={disabled}
          locked={locked}
        />
      ))}
    </div>
  )
}
