"use client"

import * as React from "react"
import { cn } from "../utils"
import { Slider, sliderTrackMetrics } from "./arrow-slider"
import { LevelMeter } from "./arrow-level-meter"
import { gateClasses } from "./arrow-overlay"

/**
 * AudioSlider — the arrow {@link Slider} for an audio channel: the same fader, with the channel's
 * live level metered on the track it is set against.
 *
 * A plain Slider can carry any value. This one is specifically a level control, so its track shows
 * what is actually coming through: you set a gain and see how close the result is to clipping,
 * against ONE scale, without a second control in the layout.
 *
 * It WRAPS `Slider` rather than reimplementing it — the drag, keyboard, wheel, stepping, log
 * scaling, gating and value callbacks are the family's, unchanged, and every Slider prop passes
 * straight through. The meter is drawn under the canvas and the canvas' own track is left
 * unpainted, so the metering IS the track and the triangle knob rides on top of it.
 *
 *   <AudioSlider direction="vert" min={-48} max={6} value={db}
 *                onValueChange={setDb} source={() => analyser.read()} />
 *
 * `source` may return one number or one per channel — see {@link LevelMeter} for how stereo is
 * handled today.
 */
export type AudioSliderProps = Omit<React.ComponentProps<typeof Slider>, "gradient" | "colors" | "trackColors"> & {
  /** Current linear level (0..1 unclipped, above 1 when hot); an array gives one per channel. */
  source: () => number | readonly number[]
  /** Colour of the healthy part of the meter scale. The handle follows `--primary` like every
   *  other control, so the scale reads as information and the handle reads as the thing you move. */
  accent?: string
  /** Fall time in ms from a peak back down to a quieter signal. Attack is always instant. */
  release?: number
  /**
   * How the meter reads the level: `db` (default) as sound against the fader's own dB range, or
   * `linear` as a plain amount, 0 at the start of the track to 1 at its end, whatever the fader's
   * range (a multiplier from 0 to 2 over an input from 0 to 1, say).
   */
  scale?: "db" | "linear"
}

/** The handle: the app's control colour, one solid shape (filled and outlined in that colour).
 *
 *  A controlled slider draws it as an element coloured by CSS, like the meter beside it, so it follows
 *  the theme the moment a token changes: the slider's canvas resolves its colours only when its own
 *  `colors` string changes or the document's class does, and a theme that is a few custom properties
 *  written on an ancestor is neither. The canvas stays for input and, uncontrolled (no `value` to place
 *  the element by), still paints the handle itself. */
const KNOB_FILL = "var(--primary)"
const KNOB_STROKE = KNOB_FILL

export function AudioSlider({
  source,
  accent = "var(--success)",
  release,
  scale = "db",
  className,
  direction = "horz",
  pointerSize,
  min = 0,
  max = 100,
  ...props
}: AudioSliderProps) {
  // The meter is drawn against the fader's OWN range, never a separate one: the whole point of
  // the control is that what you set and what you get are read off one scale.
  const vertical = direction === "vert"
  const boxRef = React.useRef<HTMLDivElement | null>(null)
  // The meter has to land on exactly the pixels the canvas would have painted its track on, so the
  // knob reads against the level rather than floating beside it. Both come from one shared helper.
  const [metrics, setMetrics] = React.useState({ padding: 0, trackThickness: 2 })

  React.useEffect(() => {
    const box = boxRef.current
    if (!box || typeof ResizeObserver === "undefined") return
    const measure = () => {
      const { width, height } = box.getBoundingClientRect()
      if (!width || !height) return
      const next = sliderTrackMetrics(width, height, vertical ? "vert" : "horz", pointerSize)
      setMetrics((prev) =>
        prev.padding === next.padding && prev.trackThickness === next.trackThickness
          ? prev
          : { padding: next.padding, trackThickness: next.trackThickness },
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [vertical, pointerSize])

  // The canvas paints no track at all — the meter below it IS the track. Not overridable: `colors`
  // is dropped from the prop type because an opaque track slot would paint straight over the meter.
  // The handle is the element below when a value places it; else the canvas paints it as before.
  const value = typeof props.value === "number" ? props.value : null
  const ownHandle = value !== null
  const sliderColors = ownHandle
    ? "transparent;transparent;transparent;transparent;transparent"
    : `transparent;transparent;${KNOB_FILL};${KNOB_STROKE};transparent`

  const thickness = `${metrics.trackThickness}px`
  const inset = `${metrics.padding}px`

  // Where the handle's tip sits along the track, as the canvas would place it: from the track's start
  // inset by one handle side, over the length left between the two insets.
  const ratio = (() => {
    if (value === null) return 0
    const { log } = props
    const clamped = Math.min(max, Math.max(min, value))
    if (log) {
      const lo = Math.max(min, Number.EPSILON)
      const hi = Math.max(max, lo + Number.EPSILON)
      return Math.log(Math.max(clamped, lo) / lo) / Math.log(hi / lo)
    }
    return max === min ? 0 : (clamped - min) / (max - min)
  })()
  const side = metrics.padding
  const depth = side * (Math.sqrt(3) / 2)
  const along = `calc(${inset} + (100% - ${inset} * 2) * ${vertical ? 1 - ratio : ratio})`

  return (
    <div
      ref={boxRef}
      data-slot="audio-slider"
      data-orientation={vertical ? "vertical" : "horizontal"}
      className={cn("relative flex", vertical ? "h-full w-6 justify-center" : "h-6 w-full items-center", className)}
    >
      <LevelMeter
        source={source}
        scale={scale}
        range={scale === "linear" ? [0, 1] : [min, max]}
        orientation={vertical ? "vertical" : "horizontal"}
        accent={accent}
        release={release}
        width={thickness}
        length={`calc(100% - ${inset} * 2)`}
        className="pointer-events-none absolute"
        style={vertical ? { top: inset, bottom: inset } : { left: inset, right: inset }}
      />
      <Slider
        {...props}
        min={min}
        max={max}
        direction={direction}
        pointerSize={pointerSize}
        colors={sliderColors}
        // Fill the wrapper exactly. Slider carries its own vertical `min-h-44`, which would keep the
        // canvas and its hit area at 11rem while a host shrinks the rail below that — the control
        // would overflow and cover whatever sits under it on a short screen.
        className="absolute inset-0 min-h-0"
      />
      {ownHandle && (
        <span
          aria-hidden="true"
          data-slot="audio-slider-handle"
          // Dimmed as the slider is when disabled or locked: it is a sibling of the Slider, so the
          // Slider's own gate opacity does not reach it.
          className={cn("pointer-events-none absolute", gateClasses({ disabled: props.disabled, locked: props.locked, readOnly: props.readOnly }))}
          style={{
            background: KNOB_FILL,
            // A triangle whose tip is at the value: up for a vertical track, right for a horizontal one.
            clipPath: vertical ? "polygon(50% 0, 0 100%, 100% 100%)" : "polygon(0 0, 100% 50%, 0 100%)",
            width: vertical ? side : depth,
            height: vertical ? depth : side,
            ...(vertical
              ? { left: "50%", top: along, transform: "translateX(-50%)" }
              : { top: "50%", left: along, transform: `translate(-100%, -50%)` }),
          }}
        />
      )}
    </div>
  )
}
