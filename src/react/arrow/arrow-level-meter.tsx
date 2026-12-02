"use client"

import * as React from "react"
import { cn } from "../utils"
import { addTicker } from "./frame-ticker"

/**
 * LevelMeter — signal level on a dB scale, for audio surfaces.
 *
 * Presentation only, like the rest of the arrow family: it knows nothing about an audio graph.
 * The host passes `source`, a function returning the current LINEAR level, and the meter samples
 * it. Read that from an analyser, a worklet, or a fake in a demo.
 *
 * `source` may return one number (mono) or one per channel (stereo and up). Today every channel
 * is collapsed onto a single line showing the loudest of them, which is what a narrow rail can
 * honestly show; the per-channel values are already in the contract so splitting the line later
 * is a rendering change, not a contract change.
 *
 * The level never becomes React state. A meter that re-rendered its owner sixty times a second
 * would cost more than everything drawn around it, so the component renders once and a single
 * shared animation frame — ONE for every meter on the page — writes one style property per meter
 * per frame, and skips even that while the reading is not visibly moving.
 *
 * Colour is a function of level, not of how full the bar is: the gradient always spans the whole
 * track and the fill CLIPS it, so a given colour always means the same dB. (Stretching the
 * gradient across the fill instead would paint a quiet signal and a loud one the same.)
 *
 * For a fader and its metering on ONE rail, use {@link AudioSlider} rather than composing this
 * by hand.
 */
export interface LevelMeterProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Current linear level (0..1 unclipped, above 1 when hot); an array gives one per channel. */
  source: () => number | readonly number[]
  /** dB axis, low to high (on a linear scale: the level at each end). Must match the axis of any
   *  fader drawn on the same track. */
  range?: readonly [number, number]
  /**
   * `db` (default) reads the level as sound, on a dB axis, warning near full scale. `linear` reads it
   * as a plain amount along `range` (0..1 by default), one colour: for a level that is not audio, or
   * audio shown as how much of it there is (a light following the sound).
   */
  scale?: "db" | "linear"
  /** Which way the meter fills: bottom-up, or left-to-right. */
  orientation?: "vertical" | "horizontal"
  /** Thickness of the track, across the fill direction (CSS length). */
  width?: string
  /** Extent of the track, along the fill direction (CSS length). Percentages resolve on the parent. */
  length?: string
  /** Colour of the healthy part of the scale. Any CSS colour, including a custom property. */
  accent?: string
  /** Fall time in ms from a peak back down to a quieter signal. Attack is always instant. */
  release?: number
}

/** Where the scale changes colour, as a percentage along the axis. Accent holds flat below the first. */
const ACCENT_HOLD_PCT = 74
const CAUTION_PCT = 86
const SATURATION_PCT = 96
const CAUTION_COLOR = "var(--warning)"
const SATURATION_COLOR = "var(--destructive)"

const DEFAULT_RANGE = [-48, 6] as const
const LINEAR_RANGE = [0, 1] as const
/** Full scale. Above this the signal is clipping, whatever range the meter is drawn against. */
const CLIP_DB = 0
/** Below this a signal is silence as far as the axis is concerned. */
const SILENCE_LINEAR = 0.0002
/** Don't touch the DOM for a change this small — it is under a pixel on any real track. */
const REPAINT_EPSILON = 0.001

const toDb = (linear: number) => (linear <= SILENCE_LINEAR ? -Infinity : 20 * Math.log10(linear))

/** Loudest channel in the reading — what a single-line meter has to show. */
function peakOf(reading: number | readonly number[]): number {
  if (typeof reading === "number") return reading
  let peak = 0
  for (let i = 0; i < reading.length; i += 1) {
    if (reading[i] > peak) peak = reading[i]
  }
  return peak
}

export function LevelMeter({
  source,
  scale = "db",
  range = scale === "linear" ? LINEAR_RANGE : DEFAULT_RANGE,
  orientation = "vertical",
  width = "3px",
  length = "100%",
  accent = "var(--success)",
  release = 300,
  className,
  style,
  ...props
}: LevelMeterProps) {
  const vertical = orientation === "vertical"
  const fillRef = React.useRef<HTMLDivElement | null>(null)
  const capRef = React.useRef<HTMLDivElement | null>(null)

  // Everything the frame loop reads lives in refs, so swapping the source or the release time
  // never restarts the loop or discards the level the meter had reached.
  const sourceRef = React.useRef(source)
  sourceRef.current = source
  const rangeRef = React.useRef(range)
  rangeRef.current = range
  const releaseRef = React.useRef(release)
  releaseRef.current = release
  const verticalRef = React.useRef(vertical)
  verticalRef.current = vertical
  const linearRef = React.useRef(scale === "linear")
  linearRef.current = scale === "linear"

  React.useEffect(() => {
    let smoothed = 0
    let lastPainted = -1
    let capLit = false

    return addTicker((delta) => {
      const fill = fillRef.current
      if (!fill) return

      // A non-finite reading (a detached analyser, a bad source) must not enter the smoother: NaN
      // would stick in `smoothed` for the rest of the meter's life and freeze it.
      const raw = peakOf(sourceRef.current() ?? 0)
      const level = Number.isFinite(raw) ? Math.max(0, raw) : 0
      // Instant attack, gradual release: a meter that eased upward would under-read every
      // transient, which is the one thing it exists to show.
      const releaseSeconds = Math.max(0.001, releaseRef.current / 1000)
      smoothed =
        level > smoothed ? level : smoothed + (level - smoothed) * Math.min(1, delta / releaseSeconds)

      const [low, high] = rangeRef.current
      const db = toDb(smoothed)
      const along = linearRef.current ? smoothed : db
      const fraction = Math.max(0, Math.min(1, (along - low) / (high - low)))

      if (Math.abs(fraction - lastPainted) >= REPAINT_EPSILON) {
        lastPainted = fraction
        const hidden = ((1 - fraction) * 100).toFixed(2)
        // Reveal the leading `fraction` of a full-length gradient by clipping the rest away.
        fill.style.clipPath = verticalRef.current
          ? `inset(${hidden}% 0 0 0)`
          : `inset(0 ${hidden}% 0 0)`
      }

      const cap = capRef.current
      if (cap) {
        // 0 dBFS is full scale — above it the signal is being clipped, whatever the axis happens
        // to be showing. So the cap keys on the signal, not the scale, and never lights at rest.
        const lit = !linearRef.current && db >= CLIP_DB
        if (lit !== capLit) {
          capLit = lit
          cap.style.opacity = lit ? "1" : "0"
        }
      }
    })
  }, [])

  const gradient = scale === "linear" ? accent :
    `linear-gradient(to ${vertical ? "top" : "right"}, ${accent} 0%, ${accent} ${ACCENT_HOLD_PCT}%, ` +
    `${CAUTION_COLOR} ${CAUTION_PCT}%, ${SATURATION_COLOR} ${SATURATION_PCT}%)`

  return (
    <div
      data-slot="level-meter"
      data-orientation={orientation}
      className={cn("relative", className)}
      style={{ width: vertical ? width : length, height: vertical ? length : width, ...style }}
      {...props}
    >
      <div className="absolute inset-0 rounded-[2px] bg-white/15" />
      <div
        ref={fillRef}
        className="absolute inset-0 rounded-[2px]"
        style={{ background: gradient, clipPath: vertical ? "inset(100% 0 0 0)" : "inset(0 100% 0 0)" }}
      />
      <div
        ref={capRef}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute rounded-[2px] opacity-0 transition-opacity duration-100 ease-out",
          vertical ? "left-0 right-0 top-0 h-[5px]" : "bottom-0 right-0 top-0 w-[5px]"
        )}
        style={{ background: SATURATION_COLOR }}
      />
    </div>
  )
}
