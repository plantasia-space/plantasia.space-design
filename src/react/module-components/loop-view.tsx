"use client"

import * as React from "react"
import { cn } from "../utils"
import { MODULE_ACCENT, moduleFg as fg, velocityShade } from "./module-tokens"
import { isBlackKey, noteName } from "../note-name"

/** A drum hit in a loop: its step, its lane, its velocity 1 … 127. */
export type LoopHit = { step: number; lane: number; vel: number }
/** A note in a loop: its first step, its length in steps, its MIDI key, its velocity 1 … 127. */
export type LoopNote = { step: number; len: number; key: number; vel?: number }

const pct = (v: number) => `${v}%`

/** The steps' columns: a faint band per beat (4 steps; the last may be shorter), a firmer line per bar (16 steps). */
const StepColumns = React.memo(function StepColumns({ steps, left }: { steps: number; left: number }) {
  return (
    <>
      {Array.from({ length: Math.ceil(steps / 4) }, (_, b) => (
        <span key={b} className="absolute inset-y-0" style={{ left: `calc(${left}px + (100% - ${left}px) * ${(b * 4) / steps})`, width: `calc((100% - ${left}px) * ${Math.min(4, steps - b * 4) / steps})`, background: b % 2 ? "transparent" : fg(3), borderLeft: `1px solid ${b % 4 === 0 ? fg(22) : fg(9)}` }} />
      ))}
    </>
  )
})

/** The step playing as a column of the loop: whole, wrapped into it; null when none plays. */
const columnOf = (playhead: number | null, steps: number): number | null =>
  (playhead === null || !Number.isFinite(playhead) || playhead < 0 || steps <= 0 ? null : Math.floor(playhead) % steps)

/** The playhead's column, or nothing. */
function Playhead({ step, steps, left }: { step: number | null; steps: number; left: number }) {
  if (step === null || step < 0) return null
  return <span className="absolute inset-y-0" style={{ left: `calc(${left}px + (100% - ${left}px) * ${step / steps})`, width: `calc((100% - ${left}px) / ${steps})`, background: MODULE_ACCENT, opacity: 0.18 }} />
}

export type DrumLoopProps = {
  className?: string
  /** The lanes' names, top to bottom. */
  lanes: readonly string[]
  hits: readonly LoopHit[]
  /** Steps in the loop (32: two bars of sixteenths). */
  steps?: number
  /** The step playing, or null. */
  playhead?: number | null
  /** Room for the lanes' names at the left, px (0: none). */
  nameWidth?: number
}

/** A hit's cell: its step's column, its lane's row, shaded by its velocity, or the accent while it sounds. */
const hitStyle = (hit: LoopHit, rows: number, steps: number, left: number, lit: boolean): React.CSSProperties => ({
  left: `calc(${left}px + (100% - ${left}px) * ${hit.step / steps} + 1px)`,
  width: `calc((100% - ${left}px) / ${steps} - 2px)`,
  top: `calc(${(hit.lane / rows) * 100}% + 2px)`,
  height: `calc(${100 / rows}% - 4px)`,
  background: lit ? MODULE_ACCENT : `color-mix(in oklab, var(--foreground) ${velocityShade(hit.vel)}%, var(--background))`,
})

/**
 * A drum loop read as a drum sequencer's lanes: a row per lane, a cell per step, a hit shaded by its
 * velocity, the step playing lit. Read-only; it fills its parent. Hits outside the lanes or the steps
 * aren't drawn. The grid is drawn once per loop; the playhead redraws only its column.
 */
export function DrumLoop({ className, lanes, hits, steps = 32, playhead: at = null, nameWidth = 64 }: DrumLoopProps) {
  const rows = lanes.length
  const playhead = columnOf(at, steps)
  // The lanes by their names, so a host passing a new array of the same names keeps the grid.
  const laneKey = lanes.join("\u0000")
  const shown = React.useMemo(() => {
    const seen = new Set<string>()
    return hits.filter((h) => {
      const key = `${h.lane}:${h.step}`
      if (h.lane < 0 || h.lane >= rows || h.step < 0 || h.step >= steps || seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [hits, rows, steps])
  const grid = React.useMemo(() => (
    <>
      <StepColumns steps={steps} left={nameWidth} />
      {nameWidth > 0 && lanes.map((name, lane) => (
        <span key={lane} className="absolute flex items-center overflow-hidden pl-1.5 text-[11px] whitespace-nowrap" style={{ left: 0, width: nameWidth, top: pct((lane / rows) * 100), height: pct(100 / rows), color: fg(60) }}>{name}</span>
      ))}
      {shown.map((h) => <span key={`${h.lane}:${h.step}`} className="absolute" style={hitStyle(h, rows, steps, nameWidth, false)} />)}
    </>
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lanes by laneKey
  ), [shown, laneKey, rows, steps, nameWidth])
  if (steps <= 0 || rows <= 0) return <div data-slot="drum-loop" className={cn("relative size-full", className)} style={{ background: "var(--background)" }} />
  return (
    <div data-slot="drum-loop" className={cn("relative size-full min-h-0 min-w-0 overflow-hidden", className)} style={{ background: "var(--background)" }}>
      <Playhead step={playhead} steps={steps} left={nameWidth} />
      {grid}
      {playhead !== null && shown.filter((h) => h.step === playhead).map((h) => <span key={`lit${h.lane}`} className="absolute" style={hitStyle(h, rows, steps, nameWidth, true)} />)}
    </div>
  )
}

export type NoteLoopProps = {
  className?: string
  notes: readonly LoopNote[]
  steps?: number
  playhead?: number | null
  /** The keys shown, lowest and highest (default: the notes' own, two keys of room each side). */
  range?: readonly [number, number]
  /** Room for the C keys' names at the left, px (0: none). */
  nameWidth?: number
}

/**
 * A melody loop read as a piano roll: a row per key with the black keys shaded, each note a bar as long
 * as it lasts, the note playing lit. Read-only; it fills its parent.
 */
export function NoteLoop({ className, notes, steps = 32, playhead: at = null, range, nameWidth = 32 }: NoteLoopProps) {
  const keys = notes.map((n) => n.key)
  const lo = range?.[0] ?? (keys.length ? Math.min(...keys) - 2 : 58)
  const hi = range?.[1] ?? (keys.length ? Math.max(...keys) + 2 : 74)
  const rows = hi - lo + 1
  const playhead = columnOf(at, steps)
  const top = (key: number) => ((hi - key) / rows) * 100
  // Notes inside the keys and the steps, each ending at the loop's end.
  const shown = React.useMemo(() => notes
    .filter((n) => n.key >= lo && n.key <= hi && n.step >= 0 && n.step < steps && n.len > 0)
    .map((n) => ({ ...n, len: Math.min(n.len, steps - n.step) })), [notes, lo, hi, steps])
  // The keys and the notes, drawn once per loop: the playhead redraws only its column and the note it lights.
  const grid = React.useMemo(() => rows <= 0 || steps <= 0 ? null : (
    <>
      {Array.from({ length: rows }, (_, i) => {
        const key = hi - i
        const c = ((key % 12) + 12) % 12 === 0
        return (
          <React.Fragment key={key}>
            {isBlackKey(key) && <span className="absolute right-0" style={{ left: nameWidth, top: pct(top(key)), height: pct(100 / rows), background: fg(5) }} />}
            {c && <span className="absolute right-0" style={{ left: nameWidth, top: `calc(${top(key) + 100 / rows}% - 1px)`, height: 1, background: fg(12) }} />}
            {c && nameWidth > 0 && <span className="absolute flex items-center pl-1 text-[10px]" style={{ left: 0, width: nameWidth, top: pct(top(key)), height: pct(100 / rows), color: fg(55) }}>{noteName(key)}</span>}
          </React.Fragment>
        )
      })}
      <StepColumns steps={steps} left={nameWidth} />
      {shown.map((n, i) => <span key={i} className="absolute rounded-[1px]" style={noteStyle(n, top(n.key), rows, steps, nameWidth, false)} />)}
    </>
    // eslint-disable-next-line react-hooks/exhaustive-deps -- top() reads hi and rows
  ), [shown, hi, rows, steps, nameWidth])
  if (rows <= 0 || steps <= 0) return <div data-slot="note-loop" className={cn("relative size-full", className)} style={{ background: "var(--background)" }} />
  return (
    <div data-slot="note-loop" className={cn("relative size-full min-h-0 min-w-0 overflow-hidden", className)} style={{ background: "var(--background)" }}>
      {grid}
      <Playhead step={playhead} steps={steps} left={nameWidth} />
      {playhead !== null && shown.filter((n) => playhead >= n.step && playhead < n.step + n.len).map((n, i) => (
        <span key={`lit${i}`} className="absolute rounded-[1px]" style={noteStyle(n, top(n.key), rows, steps, nameWidth, true)} />
      ))}
    </div>
  )
}

/** A note's bar: from its step, as long as it lasts, on its key's row; shaded by velocity, or the accent while it sounds. */
const noteStyle = (n: LoopNote, top: number, rows: number, steps: number, left: number, lit: boolean): React.CSSProperties => ({
  left: `calc(${left}px + (100% - ${left}px) * ${n.step / steps} + 1px)`,
  width: `calc((100% - ${left}px) * ${n.len / steps} - 2px)`,
  top: `calc(${top}% + 1px)`,
  height: `max(2px, calc(${100 / rows}% - 2px))`,
  background: lit ? MODULE_ACCENT : `color-mix(in oklab, var(--foreground) ${Math.round(55 + (Math.max(0, Math.min(127, n.vel ?? 100)) / 127) * 40)}%, var(--background))`,
})
