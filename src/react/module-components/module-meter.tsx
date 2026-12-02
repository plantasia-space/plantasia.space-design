"use client"

import * as React from "react"
import { cn } from "../utils"
import { addTicker } from "../arrow/frame-ticker"
import { MODULE_ACCENT, moduleFg as fg } from "./module-tokens"

export type ModuleMeterProps = {
  /**
   * The current LINEAR level (0..1, above 1 when hot), sampled every frame. One number drives both
   * bars; an array gives the left bar its first value and the right bar its second (a single value
   * drives both). Read it from an analyser, a worklet, or a fake in a demo.
   */
  source: () => number | readonly number[]
  /** dB axis, low to high (default −48…+6, like LevelMeter). */
  range?: readonly [number, number]
  /** Bar height in px (default 52). */
  height?: number
  /** Fall time in ms from a peak back down to a quieter signal. Attack is always instant. */
  release?: number
  /** How long the peak readout holds its highest reading before following the level, in ms. */
  hold?: number
  /** The accent, any CSS color (default: the module accent). */
  accent?: string
  /** What the meter measures, for assistive tech (default "Level"). */
  label?: string
} & Omit<React.HTMLAttributes<HTMLDivElement>, "children">

const DEFAULT_RANGE = [-48, 6] as const
const SILENCE_LINEAR = 0.0002
const REPAINT_EPSILON = 0.001
const toDb = (linear: number) => (linear <= SILENCE_LINEAR ? -Infinity : 20 * Math.log10(linear))

/** A peak reading as the meter prints it: "−6.0 dB", "+1.2 dB", "−∞" for silence. */
export function formatMeterPeak(db: number): string {
  if (!Number.isFinite(db)) return "−∞"
  const rounded = Math.round(db * 10) / 10
  const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : ""
  return `${sign}${Math.abs(rounded).toFixed(1)} dB`
}

/** The reading of bar `i` (0 left, 1 right): its own channel, or the only one there is. */
function channel(reading: number | readonly number[], i: number): number {
  if (typeof reading === "number") return reading
  return reading[Math.min(i, reading.length - 1)] ?? 0
}

/**
 * The level between two modules: two bars (left and right) and the peak under them. Presentation
 * only: `source` is sampled on the shared frame loop and painted straight to the DOM, so a live
 * signal never re-renders anything. Sits in a ModuleChain as a stage of its own, between the
 * modules it measures.
 */
export function ModuleMeter({
  source,
  range = DEFAULT_RANGE,
  height = 52,
  release = 300,
  hold = 1000,
  accent = MODULE_ACCENT,
  label = "Level",
  className,
  style,
  ...rest
}: ModuleMeterProps) {
  const fills = [React.useRef<HTMLSpanElement | null>(null), React.useRef<HTMLSpanElement | null>(null)]
  const peakRef = React.useRef<HTMLSpanElement | null>(null)
  // The loop reads these through refs, so a new source or range never restarts it.
  const sourceRef = React.useRef(source)
  sourceRef.current = source
  const rangeRef = React.useRef(range)
  rangeRef.current = range
  const releaseRef = React.useRef(release)
  releaseRef.current = release
  const holdRef = React.useRef(hold)
  holdRef.current = hold

  React.useEffect(() => {
    const smoothed = [0, 0]
    const painted = [-1, -1]
    let peakDb = -Infinity
    let peakAge = 0
    let printed = ""
    return addTicker((delta) => {
      const reading = sourceRef.current() ?? 0
      const releaseSeconds = Math.max(0.001, releaseRef.current / 1000)
      const [low, high] = rangeRef.current
      let loudest = 0
      for (let i = 0; i < 2; i += 1) {
        // A non-finite reading must not enter the smoother, where it would stick for good.
        const raw = channel(reading, i)
        const level = Number.isFinite(raw) ? Math.max(0, raw) : 0
        loudest = Math.max(loudest, level)
        smoothed[i] = level > smoothed[i] ? level : smoothed[i] + (level - smoothed[i]) * Math.min(1, delta / releaseSeconds)
        const fraction = Math.max(0, Math.min(1, (toDb(smoothed[i]) - low) / (high - low)))
        const fill = fills[i].current
        if (fill && Math.abs(fraction - painted[i]) >= REPAINT_EPSILON) {
          painted[i] = fraction
          // Clip a full-height gradient, so a colour always means the same level.
          fill.style.clipPath = `inset(${((1 - fraction) * 100).toFixed(2)}% 0 0 0)`
        }
      }
      // The peak holds its highest reading, then follows the loudest bar down.
      const db = toDb(loudest)
      if (db >= peakDb) {
        peakDb = db
        peakAge = 0
      } else {
        peakAge += delta * 1000
        if (peakAge > holdRef.current) peakDb = toDb(Math.max(smoothed[0], smoothed[1]))
      }
      const text = formatMeterPeak(peakDb)
      if (text !== printed && peakRef.current) {
        printed = text
        peakRef.current.textContent = text
      }
    })
    // The fill refs are stable objects; the loop runs for the meter's whole life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const gradient = `linear-gradient(to top, ${accent} 0%, ${accent} 68%, var(--ps-entity-track, ${fg(40)}) 100%)`
  return (
    <div
      data-slot="module-meter"
      role="img"
      aria-label={label}
      className={cn("flex flex-none flex-col items-center justify-center gap-1 px-2", className)}
      style={style}
      {...rest}
    >
      <span aria-hidden="true" className="flex items-end gap-0.5" style={{ height }}>
        {fills.map((ref, i) => (
          <span key={i} data-slot="module-meter-bar" className="relative block w-1" style={{ height, background: fg(9) }}>
            <span
              ref={ref}
              className="absolute inset-0 block"
              style={{ background: gradient, opacity: 0.85, clipPath: "inset(100% 0 0 0)" }}
            />
          </span>
        ))}
      </span>
      <span
        ref={peakRef}
        data-slot="module-meter-peak"
        aria-hidden="true"
        // A fixed width, so "−∞", "−6.0 dB" and "−12.3 dB" never resize the meter and move what follows.
        className="inline-block w-[8.5ch] flex-none text-center text-[8px] whitespace-nowrap tabular-nums"
        style={{ color: fg(45) }}
      >
        −∞
      </span>
    </div>
  )
}

/** The last note a MIDI meter shows: its name, its velocity (0…1) and how long ago it began (ms). */
export type ModuleMidiMeterReading = {
  /** The note's name as the app writes it ("E♭3"). */
  text: string
  velocity: number
  ageMs: number
}

export type ModuleMidiMeterProps = {
  /** The last note leaving the module, or null before any; sampled every frame. */
  source: () => ModuleMidiMeterReading | null
  /** Bar height in px (default 52, the level meter's). */
  height?: number
  /** How long a note's bar takes to fall back to empty after it begins, in ms (default 900). */
  fade?: number
  /** The accent, any CSS color (default: the module accent). */
  accent?: string
  /** What the meter shows, for assistive tech (default "Notes"). */
  label?: string
} & Omit<React.HTMLAttributes<HTMLDivElement>, "children">

/**
 * The notes between two MIDI modules, in the level meter's place and in its style: empty with no
 * note; a note fills the bar to its velocity and it falls back to empty as the note fades, with the
 * note's name under it ("—" once it has gone). Presentation only: `source` is sampled on the shared
 * frame loop and painted straight to the DOM.
 */
export function ModuleMidiMeter({
  source,
  height = 52,
  fade = 900,
  accent = MODULE_ACCENT,
  label = "Notes",
  className,
  style,
  ...rest
}: ModuleMidiMeterProps) {
  const fillRef = React.useRef<HTMLSpanElement | null>(null)
  const nameRef = React.useRef<HTMLSpanElement | null>(null)
  const sourceRef = React.useRef(source)
  sourceRef.current = source
  const fadeRef = React.useRef(fade)
  fadeRef.current = fade

  React.useEffect(() => {
    let painted = -1
    let printed = ""
    return addTicker(() => {
      const reading = sourceRef.current()
      // 1 as the note begins, 0 once it has faded: the bar falls with it, like a level.
      const life = reading ? Math.max(0, 1 - reading.ageMs / Math.max(1, fadeRef.current)) : 0
      const fraction = life * (reading ? Math.max(0, Math.min(1, reading.velocity)) : 0)
      if (fillRef.current && Math.abs(fraction - painted) >= REPAINT_EPSILON) {
        painted = fraction
        fillRef.current.style.clipPath = `inset(${((1 - fraction) * 100).toFixed(2)}% 0 0 0)`
      }
      const text = reading && life > 0 ? reading.text : "—"
      if (text !== printed && nameRef.current) {
        printed = text
        nameRef.current.textContent = text
      }
    })
  }, [])

  // The level meter's fill: the accent, the top fading into the track.
  const gradient = `linear-gradient(to top, ${accent} 0%, ${accent} 68%, var(--ps-entity-track, ${fg(40)}) 100%)`
  return (
    <div
      data-slot="module-midi-meter"
      role="img"
      aria-label={label}
      className={cn("flex flex-none flex-col items-center justify-center gap-1 px-2", className)}
      style={style}
      {...rest}
    >
      <span aria-hidden="true" className="flex items-end" style={{ height }}>
        <span data-slot="module-midi-meter-bar" className="relative block w-1" style={{ height, background: fg(9) }}>
          <span ref={fillRef} className="absolute inset-0 block" style={{ background: gradient, opacity: 0.85, clipPath: "inset(100% 0 0 0)" }} />
        </span>
      </span>
      <span
        ref={nameRef}
        data-slot="module-midi-meter-note"
        aria-hidden="true"
        // The level meter's width, so the chain doesn't move when a meter changes kind.
        className="inline-block w-[8.5ch] flex-none text-center text-[8px] whitespace-nowrap tabular-nums"
        style={{ color: fg(45) }}
      >
        —
      </span>
    </div>
  )
}
