"use client"

import * as React from "react"
import { cn } from "../utils"
import { type ArrowGateProps, isInteractive } from "../arrow/types"
import { LockOverlay, gateClasses } from "../arrow/arrow-overlay"
import { MODULE_ACCENT } from "./module-tokens"
import { CornerCaption, CrosshairLines, RowCorner, ScreenControls, type ModuleScreenCorners, type ModuleScreenCrosshair, type ModuleScreenSlider } from "./module-screen-controls"
import { clamp, colorSlots, makeDoublePress, snapTo, startWindowDrag, type StopDrag } from "../arrow/arrow-shared"
import {
  LOG_FREQUENCY,
  areaPath,
  PLOT_HEIGHT,
  PLOT_PAD,
  type MarkerScale,
  type ScreenRange,
  curvePath,
  gridColumns,
  markerPlotValue,
  markerValueAt,
  plotHalf,
  pxToScene,
  sampleX,
  sceneToPx,
  rectToPx,
  inRect,
  scenePaths,
  TAP_SLOP_PX,
  yOf,
} from "./module-screen-model"

export type { MarkerScale, ScreenRange } from "./module-screen-model"

export type ModuleScreenLayer = {
  /**
   * reference = the "before" (the dry input, a flat response) · push = the input
   * driven before the module shapes it · signal = what you hear · part = one of
   * several faint component curves under the signal (an EQ's bands) · spectrum = a
   * quiet fill from the floor, under every line (the output while audio runs).
   * Drawn spectrum, parts, then reference, push, signal, whatever the array order.
   * reference, push, signal and spectrum draw their first layer only; every part draws.
   */
  role: "reference" | "push" | "signal" | "part" | "spectrum"
  /**
   * Evenly spaced across the plot width, in range units. At least 2. Treated as immutable: its path
   * is kept per array, so a changed curve comes as a new array, never an edited one.
   */
  samples: readonly number[]
  /** Draw as held samples (flat steps) — for sampled signals, not smooth curves. */
  step?: boolean
  /** Sample indices marked with a small square (held samples). */
  dots?: readonly number[]
  /** part only: accent = the selected component, dashed in the accent. */
  tone?: "accent"
}

export type ModuleScreenLineMarker = {
  /** Stable key. */
  id: string
  /** y = a horizontal line with a left-edge handle; x = a vertical line with a bottom handle. */
  axis: "x" | "y"
  /** Parameter units (dB, Hz…). */
  value: number
  min: number
  max: number
  /** Value resolution a drag snaps to. */
  step?: number
  /** What double-click resets to. No default → no reset. */
  default?: number
  /**
   * How the value maps onto the plot. db-amplitude draws a dB value at its linear
   * amplitude (10^(dB/20)), so a threshold sits exactly on a linear waveform.
   * log spreads x from min to max logarithmically.
   */
  scale?: MarkerScale
  /** y only: also draw the line at −value (a symmetric threshold). */
  mirror?: boolean
  /** Fill the area beyond the line while the marker is active. */
  zone?: "beyond" | null
  /** Shaping the sound right now: accent and solid, otherwise quiet and dashed. */
  active?: boolean
  /**
   * x only: where something is right now (a cutoff under modulation), a thin accent line with no
   * handle that is never grabbed, so a handle under it stays draggable.
   */
  live?: boolean
  /**
   * x only: a short tag at the line's top: a live line's ("L", "R"), or a handle's name when several
   * share the plot ("Start", "End", "Loop").
   */
  tag?: string
  /** Which side of the line its tag sits on: "end" puts it left of the line (an End handle). Default right. */
  tagSide?: "start" | "end"
  /**
   * A live line in grey instead of the accent, its tag too: something read-only that isn't the
   * value being shaped (a playhead, a fixed guide such as a normal speed).
   */
  tone?: "muted"
  /** Which line of tags it sits on, from the top (0 by default), so two tags never overlap. */
  tagRow?: number
  /** Accessible name of the handle. Falls back to the id. */
  label?: string
  /** Accessible text for the value (e.g. "−6.0 dB"). */
  format?: (value: number) => string
  /** Live, on every step of a drag. Without it the marker is display-only. */
  onValueChange?: (value: number) => void
  /** Once, when the drag or key press ends with a changed value. */
  onValueCommit?: (value: number) => void
}

/** One axis of a point marker. */
export type ModuleScreenPointAxis = {
  /** Parameter units. On y these are the plot's range units, unless the point is `yRel`. */
  value: number
  min: number
  max: number
  step?: number
  /**
   * log spreads the value logarithmically: across the plot on x; on a `yRel` y, over the
   * relative drag and the arrow keys.
   */
  scale?: "linear" | "log"
}

/** A numbered point's width, in octaves, drawn as two brackets beside it while it is selected. */
export type ModuleScreenPointWidth = {
  value: number
  min: number
  max: number
  onValueChange?: (octaves: number) => void
  onValueCommit?: (octaves: number) => void
}

/**
 * A point handle that moves two parameters at once — e.g. a filter's cutoff (x)
 * and resonance (y). Drag it anywhere; Left/Right nudge x, Up/Down nudge y.
 *
 * With `text` it is a numbered point, one of several (an EQ's bands): the text is drawn
 * inside it, and it can be selected, off, a diamond, and carry a width and a mapped travel.
 * A point without `text` keeps the plain handle.
 */
export type ModuleScreenPointMarker = {
  id: string
  axis: "xy"
  x: ModuleScreenPointAxis
  y: ModuleScreenPointAxis
  /**
   * Also draw a vertical line through the point. A numbered point draws it only while
   * selected, unless this is false.
   */
  line?: boolean
  active?: boolean
  /** Accessible name of the handle. Falls back to the id. */
  label?: string
  format?: (value: { x: number; y: number }) => string
  onValueChange?: (value: { x: number; y: number }) => void
  onValueCommit?: (value: { x: number; y: number }) => void
  /** Drawn inside the point, e.g. its band number. Makes this a numbered point. */
  text?: string
  /** The point being edited: filled in the accent, ringed, with its line to the axis. */
  selected?: boolean
  /** Not in the sound: hollow, with a dim number. Still selectable and draggable. */
  off?: boolean
  /** circle = its height is y (a gain) · diamond = its height means something else (a Q). */
  shape?: "circle" | "diamond"
  /** Where it is drawn, in range units, when y isn't in plot units (a cut sits on its corner). */
  plotY?: number
  /** Vertical drag is relative over y's own axis, so the point never jumps to the pointer. */
  yRel?: boolean
  /**
   * Its width in octaves (a bell's Q), as two brackets beside it while it is selected. Drag a
   * bracket, or Alt-drag the point up and down (up is narrower). Log-frequency x only.
   */
  width?: ModuleScreenPointWidth
  /** An automation axis's reach, drawn on the curve: y as a vertical bar, x as a horizontal one. */
  travel?: { x?: readonly [number, number]; y?: readonly [number, number]; tag?: string }
  /** Fires on press, before a drag: the point becomes the edited one. */
  onSelect?: () => void
  /** A double press (e.g. switching the point's band on and off). */
  onDouble?: () => void
}

export type ModuleScreenMarker = ModuleScreenLineMarker | ModuleScreenPointMarker

const isPoint = (m: ModuleScreenMarker): m is ModuleScreenPointMarker => m.axis === "xy"
const isLive = (m: ModuleScreenMarker): boolean => !isPoint(m) && m.axis === "x" && !!m.live
/** A band's bar: px above the plot's bottom for row 0, and between rows. */
const BAND_BOTTOM = 4
const BAND_ROW = 7

/**
 * How far something can move a value along x (a modulator's reach on a cutoff): a thin bar along
 * the bottom with end ticks and a faint wash over its span. In x units: Hz on the log-frequency
 * grid, else 0…1 across the plot.
 */
export type ModuleScreenBand = {
  from: number
  to: number
  /** Which bar line, from the bottom (0 by default), when several share the plot. */
  row?: number
  /** A short name beside the bar ("LFO"). */
  label?: string
}

/**
 * A zone across the plot (a part of the range that works differently, a spread): a wash from
 * `from` to `to`, 0…1 across the plot, the full height unless `y0` / `y1` bound it (in range units).
 */
export type ModuleScreenSpan = {
  from: number
  to: number
  y0?: number
  y1?: number
  /** muted: a faint grey wash. Default: an accent wash with an accent outline. */
  tone?: "muted"
  /** A short name at its top left ("Reverse"). */
  label?: string
}

/**
 * One sound born from a track (a grain), where it is now: a small square at `x1` (0…1 across),
 * `y` in range units, with a faint trail back to where it started (`x0`). Hollow when it plays
 * backwards.
 */
export type ModuleScreenGrain = {
  x0: number
  x1: number
  y: number
  rev?: boolean
}

/** A square on the art (see ModuleScreenArt): `x`, `y` 0…1 of the plot, `r` its half-size in px (default 2). */
export type ModuleScreenArtMark = {
  x: number
  y: number
  r?: number
}

/** A word on the art: `x`, `y` 0…1 of the plot (y is its baseline), in the ink, or the accent. */
export type ModuleScreenArtTag = {
  x: number
  y: number
  t: string
  /** Which end of the word sits at `x` (default start). */
  anchor?: "start" | "middle" | "end"
  accent?: boolean
  /** Its size, px (default 8), on the same baseline. */
  size?: number
  /**
   * An icon in place of the word (the host's own glyph for a thing, as its other surfaces draw it):
   * `size` px square (default 12), its middle at `y`. Like every word of the art it is hidden from
   * assistive text (the readouts say what the picture shows); `t` still names what it stands for.
   */
  icon?: React.ReactNode
}

/**
 * A line drawing over the plot, made by the module (the Sampler's hyphae wave and zone row): SVG
 * path data in 0…1000 units on both axes, stretched to the plot with unscaled strokes, one path
 * per tone: faint · body · strong in the ink, accentSoft · accent in the accent. `nodes` are
 * hollow squares, `dots` filled accent squares, both at their size in px whatever the plot's
 * shape. Treated as immutable: rebuild only what changes.
 */
export type ModuleScreenArt = {
  faint?: string
  body?: string
  strong?: string
  accentSoft?: string
  accent?: string
  nodes?: readonly ModuleScreenArtMark[]
  dots?: readonly ModuleScreenArtMark[]
  tags?: readonly ModuleScreenArtTag[]
  /** The tags show only on a plot at least this tall, px (default always). */
  tagsMinPlot?: number
}

/** The plot an art function draws for, px (its width 0 before the first measure). */
export type ModuleScreenArtPlot = {
  width: number
  height: number
  /**
   * In a Module Panel whose group lays its controls in `columns`: each row's middle (its knob's, or
   * its switch's), px down from the plot's top, as drawn now, so a picture puts each part level with
   * its control. Absent before the first measure or without such a group.
   */
  rows?: readonly number[]
}

/** Two measures of `columns` rows alike: a render that finds them unmoved keeps the old array. */
function sameRows(a: readonly number[] | undefined, b: readonly number[] | undefined): boolean {
  return a === b || (!!a && !!b && a.length === b.length && a.every((y, i) => y === b[i]))
}

/** The Module Panel around a screen, and its `columns` grid (built, so the component index keeps this file's own slot). */
const PANEL_SELECTOR = `[data-slot=${"module-panel"}]`
const COLUMNS_SELECTOR = `[data-slot=${"module-panel-columns"}]`

/** Each `columns` row's middle in the panel holding `plot`, px down from the plot's top. */
function columnRows(plot: HTMLElement): number[] | undefined {
  const grid = plot.closest(PANEL_SELECTOR)?.querySelector(COLUMNS_SELECTOR)
  if (!grid) return undefined
  const top = plot.getBoundingClientRect().top
  const rows: number[] = []
  for (const cell of Array.from(grid.querySelectorAll<HTMLElement>("[data-row]"))) {
    const row = Number(cell.dataset.row)
    const mark = cell.querySelector('[data-slot="knob"]') ?? cell
    const box = mark.getBoundingClientRect()
    // A knob's row is where its knob is; a row of switches only, where its switch is.
    if (rows[row] === undefined || cell.querySelector('[data-slot="knob"]')) rows[row] = Math.round(box.top + box.height / 2 - top)
  }
  return rows.length && rows.every(y => Number.isFinite(y)) ? rows : undefined
}

/**
 * A scene item's colour: the ink, the accent, the ink faint, the background, or nothing; or a
 * colour of its own, any CSS colour (`var(--token)` included), for a picture whose parts each show
 * a different live colour.
 */
export type ModuleScreenSceneInk = "fg" | "accent" | "muted" | "bg" | "none" | (string & {})

/**
 * One piece of a small line drawing on the screen (see `scene`). Units are the plot's height, the
 * origin is the bottom centre and y goes up, so a picture keeps its shape at any width. One of:
 * a line through `pts` (straight, or smoothed through its middles with `curve`; closed with `close`),
 * a dot at `c` of radius `r` px, or a box `rect` = [x0, y0, x1, y1].
 */
export type ModuleScreenSceneItem = {
  pts?: readonly (readonly [number, number])[]
  close?: boolean
  curve?: boolean
  c?: readonly [number, number]
  /** A dot's radius, px (default 2). */
  r?: number
  rect?: readonly [number, number, number, number]
  /** The stroke (default fg). */
  ink?: ModuleScreenSceneInk
  /** The fill (default none). */
  fill?: ModuleScreenSceneInk
  /** Stroke width, px (default 1). */
  w?: number
  /** Stroke opacity (default 1, 0.4 for muted). */
  op?: number
  /** Fill opacity (default 1, 0.3 for muted). */
  fillOp?: number
  dash?: string
  /**
   * The stroke's opacity fading along x instead of `op`: `op0` up to `x0`, `op1` from `x1` on, and a
   * continuous gradient between (what a filter's slope takes away). Items with the same fade share
   * one gradient.
   */
  fade?: readonly [x0: number, x1: number, op0: number, op1: number]
}

/**
 * Where a scene is drawn, for a picture that spans the screen: `half` is half the plot's width in
 * scene units (the plot's height is 1), `unit` is px per unit. A 240 px panel is about ±1.05 wide; a
 * picture column at a drawer's full height can be narrower than its height (±0.62 at 360 px).
 */
export type ModuleScreenSceneFrame = {
  half: number
  unit: number
  /** A tap being held and dragged (see ModuleScreenTap `onDrop`), for the scene to draw: none while there is none. */
  drag?: ModuleScreenDrag | null
}

/**
 * A tap lifted by a hold and dragged: `from` and `over` are indices into the taps (`over` the tap
 * under the pointer that takes a drop, or null), `at` the pointer in scene units. `done` for a moment
 * after a drop on `over`, so both can flash once.
 */
export type ModuleScreenDrag = {
  from: number
  over: number | null
  at: readonly [number, number] | null
  done?: boolean
}

/**
 * A press target over a point of the scene (a cell a module lets you flip): `c` in scene units, `r`
 * its half-size in px (default 10), `label` its accessible name. Only while the screen takes input.
 */
export type ModuleScreenTap = {
  c: readonly [number, number]
  r?: number
  /**
   * The target as a box in scene units, `[x0, y0, x1, y1]`, in place of the square `r` makes round
   * `c`: a drawn shape that is pressed (a tall block) is its own target, all of it.
   */
  rect?: readonly [number, number, number, number]
  label: string
  onTap: () => void
  /**
   * Hold it (≈ 350 ms) to lift it, drag it onto another tap that has one too, and let go: called with
   * that tap's index (a kit's pads exchange their sounds). A short press still taps. While a tap is
   * lifted the frame carries the drag, so the scene draws it following the pointer. With `onAlt` too,
   * the hold is the second action's, so a press that slides lifts it at once.
   */
  onDrop?: (target: number) => void
  /**
   * The tap's second action (a kit's pad muted): a Shift-click, or a press held still (≈ 500 ms),
   * which then doesn't tap.
   */
  onAlt?: () => void
  /**
   * The tap plays (a kit's pad): it takes the touch where its host lets only a screen's own controls
   * through (play's monitor), as the corners do.
   */
  plays?: boolean
}

export type ModuleScreenReadout = {
  label?: string
  /** Pre-formatted text. */
  value: string
  /** accent = the value being shaped right now. */
  tone?: "accent"
}

export type ModuleScreenProps = {
  className?: string
  /** What the plot shows, top left. */
  label?: string
  /** Tone only: engaged → accent state word; bypassed → the plot dims. */
  state?: "neutral" | "engaged" | "bypassed"
  /** The state word, top right (the module supplies it). */
  stateLabel?: string
  layers?: readonly ModuleScreenLayer[]
  /** Handles over the plot (see ModuleScreenMarker), or made from the screen's frame like `scene` (a handle on a drawn part). */
  markers?: readonly ModuleScreenMarker[] | ((frame: ModuleScreenSceneFrame) => readonly ModuleScreenMarker[])
  /** Up to two, bottom left and right. */
  readouts?: readonly ModuleScreenReadout[]
  /**
   * The screen's four corners, one control each (see ModuleScreenCorner): their captions take the
   * label row and the readouts row in place of `label`, `stateLabel` and `readouts`, and each corner's
   * rail half takes its input.
   */
  corners?: ModuleScreenCorners
  /**
   * A screen without rails (its plot is the value, edge to edge): each corner is its caption, in the
   * label and readouts rows, dragged or keyed there, with a thin bar for its value. Nothing over the plot.
   */
  cornersInRows?: boolean
  /** Points over the figure that move two values each (see ModuleScreenCrosshair). */
  crosshairs?: readonly ModuleScreenCrosshair[]
  /** Handles on the figure, each moving one value along a line (see ModuleScreenSlider), or made from the screen's frame like `scene`. */
  sliders?: readonly ModuleScreenSlider[] | ((frame: ModuleScreenSceneFrame) => readonly ModuleScreenSlider[])
  /** y values drawn as short ticks on the right edge (e.g. quantisation levels). */
  ticks?: readonly number[]
  /** Reach bars along the bottom (see ModuleScreenBand). */
  bands?: readonly ModuleScreenBand[]
  /** Zones across the plot, under the curves (see ModuleScreenSpan). */
  spans?: readonly ModuleScreenSpan[]
  /**
   * A still waveform under everything: levels 0…1, evenly spaced across the plot, drawn mirrored
   * about the plot's zero line as a faint fill (a whole track at a glance). Treated as immutable,
   * like a layer's samples.
   */
  wave?: readonly number[]
  /** The sounds a module is making right now, over the curves (see ModuleScreenGrain). */
  grains?: readonly ModuleScreenGrain[]
  /**
   * A line drawing over the plot, stretched to it (see ModuleScreenArt); or made from the plot's size,
   * for a drawing that spaces its rows by the real height (a signal-flow diagram whose words must
   * never overlap on a short plot). Made once per function and size: pass a function that stays the
   * same while its drawing does. Its first call, before the plot is measured, has width 0.
   */
  art?: ModuleScreenArt | null | ((plot: ModuleScreenArtPlot) => ModuleScreenArt | null)
  /**
   * A small line drawing instead of a plot (see ModuleScreenSceneItem), over everything else and at
   * its true proportions. Items of the same look are drawn as one path, so a scene costs a few
   * elements however many items it has. The grid dots hide while there is one.
   */
  scene?: readonly ModuleScreenSceneItem[] | ((frame: ModuleScreenSceneFrame) => readonly ModuleScreenSceneItem[])
  /** Press targets over the scene (see ModuleScreenTap), or made from the screen's frame like `scene`. */
  taps?: readonly ModuleScreenTap[] | ((frame: ModuleScreenSceneFrame) => readonly ModuleScreenTap[])
  /**
   * The wheel (or a trackpad pinch) over the plot zooms: `steps` > 0 in, < 0 out (one notch is
   * about 1), `at` the pointer's place across the plot, 0…1. The page doesn't scroll meanwhile,
   * unless it returns false (nothing to zoom: at a limit the wheel stays the page's).
   * The module draws the zoomed view; the screen keeps its size.
   */
  onZoom?: (steps: number, at: number) => boolean | void
  /** y domain of the plot, in the curves' units. */
  range?: ScreenRange
  /** linear: eighths × quarters. log-frequency: 20 Hz–20 kHz decades, for response plots. */
  grid?: "linear" | "log-frequency"
  /** Plot height: s = 64 px, m = 84 px. */
  size?: "s" | "m"
  /**
   * No frame: no border, no background and no grid dots, so the plot sits on whatever is behind it
   * (a screen shown over a scene, rather than in a panel).
   */
  bare?: boolean
  /** The picture alone: no label, state or readouts (a generator's screen in a monitor, over the scene). */
  textless?: boolean
  /** The plot's height in px, overriding `size`: a module in a drawer gets what the drawer leaves. */
  plotHeight?: number
  /**
   * A picture of the module's own, drawn in the plot's box in place of a plot (a type sample, a
   * small panel in a look's colours): it fills the box, which keeps its frame, label and height.
   */
  children?: React.ReactNode
  /**
   * Semicolon-separated colors, any CSS color incl. `var(--token)`:
   * 0 accent (default: the preset's --highlight, pulled toward --foreground on light
   * surfaces by --highlight-weight) · 1 ink (default --foreground).
   */
  colors?: string
} & ArrowGateProps &
  Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">

// The accent is mixed here, on the component, so a preset written to any subtree's
// --highlight / --foreground reaches it (a token computed on :root would not follow).
const DEFAULT_COLORS = [
  MODULE_ACCENT,
  "var(--foreground)",
] as const
const DEFAULT_RANGE: ScreenRange = { min: -1.1, max: 1.1 }
const ROLES = ["reference", "push", "signal"] as const
// Drawing width for the SVG; it stretches to the box with non-scaling strokes.
// The height is the real plot height, so vertical maths stays in pixels.
const VB = 1000
/** Pointer distance, px, within which a marker is grabbed. */
const HIT = 14
/** How much nearer a selected point counts, px, so it wins a near-tie with its neighbour. */
const SELECTED_BIAS = 4
/** A numbered point's radius, px (a diamond reaches 1.5 px further), and while dragged. */
const POINT_R = 6.5
const POINT_R_DRAG = 7.5
/** A Q bracket: half its height, how far it sits outside the point at least, and its reach, px. */
const BRACKET_HALF = 5
const BRACKET_GAP = 5
const BRACKET_REACH = 12
/** Alt-drag on a point: px of vertical travel per doubling of its width. */
const ALT_PX_PER_OCTAVE = 30

const mix = (color: string, pct: number) => `color-mix(in oklab, ${color} ${pct}%, transparent)`
const isNumbered = (m: ModuleScreenMarker): boolean => isPoint(m) && m.text !== undefined
/** A numbered point's outer radius: a diamond's corners reach further than a circle. */
const radiusOf = (m: ModuleScreenPointMarker, dragging: boolean) =>
  (dragging ? POINT_R_DRAG : POINT_R) + (m.shape === "diamond" ? 1.5 : 0)
/** An axis value ↔ its 0…1 place, linear or log. */
const normOf = (a: ModuleScreenPointAxis, v: number) =>
  a.scale === "log" && a.min > 0 ? Math.log(v / a.min) / Math.log(a.max / a.min) : (v - a.min) / (a.max - a.min)
const denormOf = (a: ModuleScreenPointAxis, t: number) => {
  const u = clamp(t, 0, 1)
  return a.scale === "log" && a.min > 0 ? a.min * Math.pow(a.max / a.min, u) : a.min + u * (a.max - a.min)
}

/** How long a tap is held before it lifts, ms, and how far a press may move before it counts as a drag of the page. */
const HOLD_MS = 350
/** How long both ends of a drop stay marked `done`, ms. */
const DROP_FLASH_MS = 300
/** How long the click a drag ends with may take to arrive, ms: a click later than that is a new tap. */
const SWALLOW_MS = 400
/** How long a press is held for a tap's second action (`onAlt`), ms. */
const ALT_HOLD_MS = 500

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now())

/**
 * Hold, drag and drop between taps that have `onDrop`: a press held still for HOLD_MS lifts its tap
 * (one with `onAlt` too lifts as soon as the press slides, and a press held still is its second action);
 * the drag follows the pointer (scene units, one update an animation frame) and finds the tap under
 * it; letting go on another tap drops there. A press released before the hold is an ordinary tap; one
 * that moves first is left to the page. The pointer is captured from the press, so a pointer that
 * leaves the tap still ends it. Returns the handlers for tap `i`, `plain` for a tap without `onDrop`,
 * and `swallow()`, true once for the click a drag ends with (until the next press, at most SWALLOW_MS).
 */
function useTapHold({ taps, plotRef, plotWidth, sceneUnit, H, setTapDrag }: {
  taps: readonly ModuleScreenTap[]
  plotRef: React.RefObject<HTMLDivElement | null>
  plotWidth: number
  sceneUnit: number
  H: number
  setTapDrag: (drag: ModuleScreenDrag | null) => void
}) {
  const latest = React.useRef({ taps, plotWidth, sceneUnit, H })
  latest.current = { taps, plotWidth, sceneUnit, H }
  // `held`: a tap with a second action held still past ALT_HOLD_MS, which takes it when let go unmoved.
  const press = React.useRef<{ id: number; from: number; x: number; y: number; timer: ReturnType<typeof setTimeout> | null; lifted: boolean; over: number | null; held: boolean } | null>(null)
  const swallowUntil = React.useRef(0)
  const flash = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  // A drag's latest move, drawn on the next animation frame.
  const pending = React.useRef<ModuleScreenDrag | null>(null)
  const raf = React.useRef<number | null>(null)
  const cancelMove = () => {
    if (raf.current !== null) cancelAnimationFrame(raf.current)
    raf.current = null
    pending.current = null
  }
  React.useEffect(() => () => {
    if (press.current?.timer) clearTimeout(press.current.timer)
    if (flash.current) clearTimeout(flash.current)
    cancelMove()
  }, [])
  const moveTo = (drag: ModuleScreenDrag) => {
    pending.current = drag
    if (raf.current !== null) return
    if (typeof requestAnimationFrame === "undefined") {
      setTapDrag(drag)
      pending.current = null
      return
    }
    raf.current = requestAnimationFrame(() => {
      raf.current = null
      const next = pending.current
      pending.current = null
      if (next) setTapDrag(next)
    })
  }
  const toScene = (e: { clientX: number; clientY: number }): [number, number] | null => {
    const plot = plotRef.current
    if (!plot) return null
    const rect = plot.getBoundingClientRect()
    const { plotWidth: w, sceneUnit: u, H: h } = latest.current
    return pxToScene(e.clientX - rect.left, e.clientY - rect.top, w, u, h)
  }
  /** The tap under a scene point that takes a drop, other than the lifted one. */
  const overAt = (at: readonly [number, number], from: number): number | null => {
    const { taps: all, sceneUnit: u } = latest.current
    let best: number | null = null
    let bestD = Infinity
    all.forEach((t, j) => {
      if (j === from || !t.onDrop) return
      // A box tap takes the drop anywhere inside it, before any round one nearby.
      const inside = t.rect ? inRect(t.rect, at) : Math.hypot((t.c[0] - at[0]) * u, (t.c[1] - at[1]) * u) <= (t.r ?? 10) * 1.2
      const d = t.rect && inside ? 0 : Math.hypot((t.c[0] - at[0]) * u, (t.c[1] - at[1]) * u)
      if (inside && d < bestD) { best = j; bestD = d }
    })
    return best
  }
  /** Whether a scene point is on tap `i` itself. */
  const onOwn = (at: readonly [number, number], i: number): boolean => {
    const { taps: all, sceneUnit: u } = latest.current
    const t = all[i]
    return !!t && (t.rect ? inRect(t.rect, at) : Math.hypot((t.c[0] - at[0]) * u, (t.c[1] - at[1]) * u) <= (t.r ?? 10))
  }
  /** The press ends: dropped (`drop`), its second action taken (`alt`), or neither; `tap` lets its click through. */
  const end = ({ drop = false, alt = false, tap = false } = {}) => {
    const p = press.current
    press.current = null
    if (!p) return
    if (p.timer) clearTimeout(p.timer)
    cancelMove()
    if (alt) latest.current.taps[p.from]?.onAlt?.()
    // The click this press ends with is no tap, unless it came back to its own tap unmoved in effect.
    if ((p.lifted || alt) && !tap) swallowUntil.current = now() + SWALLOW_MS
    if (!p.lifted) return
    if (drop && p.over !== null) {
      latest.current.taps[p.from]?.onDrop?.(p.over)
      setTapDrag({ from: p.from, over: p.over, at: null, done: true })
      if (flash.current) clearTimeout(flash.current)
      flash.current = setTimeout(() => setTapDrag(null), DROP_FLASH_MS)
    } else setTapDrag(null)
  }
  const handlers = (i: number) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation()
      // A second finger while a press runs neither starts a press nor spares that press's drop click.
      if (e.button !== 0 || press.current) return
      swallowUntil.current = 0
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* the pointer is gone */ }
      const p = { id: e.pointerId, from: i, x: e.clientX, y: e.clientY, timer: null as ReturnType<typeof setTimeout> | null, lifted: false, over: null as number | null, held: false }
      // With a second action the hold is that action's, taken when let go (a press that pauses and
      // then slides still lifts); without one a hold lifts.
      p.timer = latest.current.taps[i]?.onAlt
        ? setTimeout(() => {
          p.timer = null
          p.held = true
        }, ALT_HOLD_MS)
        : setTimeout(() => {
          p.timer = null
          p.lifted = true
          setTapDrag({ from: i, over: null, at: null })
        }, HOLD_MS)
      press.current = p
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      const p = press.current
      if (!p || p.id !== e.pointerId) return
      if (!p.lifted) {
        const slid = Math.hypot(e.clientX - p.x, e.clientY - p.y) > TAP_SLOP_PX
        // A tap with a second action lifts as it slides: the hold is the second action's.
        if (latest.current.taps[p.from]?.onAlt && slid) {
          if (p.timer) clearTimeout(p.timer)
          p.timer = null
          p.held = false
          p.lifted = true
        } else if (slid) {
          // Moved before the hold: a scroll or a slip, not a lift. Let the pointer go, so letting go
          // off the tap is no click on it.
          try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* not captured */ }
          end()
        }
        if (!p.lifted) return
      }
      const at = toScene(e)
      if (!at) return
      p.over = overAt(at, p.from)
      moveTo({ from: p.from, over: p.over, at })
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      const p = press.current
      if (p?.id !== e.pointerId) return
      if (!p.lifted) return end({ alt: p.held })
      // It drops where it is let go, whatever the last move found: past every pad it drops nowhere.
      const at = toScene(e)
      if (at) p.over = overAt(at, p.from)
      // A slide that came back to its own tap (a finger's roll) is still a tap.
      const back = !!at && p.over === null && !!latest.current.taps[p.from]?.onAlt && onOwn(at, p.from)
      end({ drop: true, tap: back })
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => { if (press.current?.id === e.pointerId) end() },
    // Capture lost any other way (the tap removed, the browser took the pointer): the press ends.
    onLostPointerCapture: (e: React.PointerEvent<HTMLButtonElement>) => { if (press.current?.id === e.pointerId) end() },
    // A long press opens no menu: it lifts.
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })
  // Holds for a tap's second action, one per finger: its timer, and where the press started.
  const altPresses = React.useRef(new Map<number, { x: number; y: number; timer: ReturnType<typeof setTimeout> | null; fired: boolean }>())
  const altEnd = (id: number) => {
    const p = altPresses.current.get(id)
    if (!p) return
    altPresses.current.delete(id)
    if (p.timer) clearTimeout(p.timer)
    if (p.fired) swallowUntil.current = now() + SWALLOW_MS
  }
  React.useEffect(() => () => { altPresses.current.forEach(p => { if (p.timer) clearTimeout(p.timer) }) }, [])
  const alt = (i: number) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation()
      if (e.button !== 0) return
      swallowUntil.current = 0
      altEnd(e.pointerId)
      const p = { x: e.clientX, y: e.clientY, timer: null as ReturnType<typeof setTimeout> | null, fired: false }
      p.timer = setTimeout(() => {
        p.timer = null
        p.fired = true
        latest.current.taps[i]?.onAlt?.()
      }, ALT_HOLD_MS)
      altPresses.current.set(e.pointerId, p)
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      const p = altPresses.current.get(e.pointerId)
      if (p?.timer && Math.hypot(e.clientX - p.x, e.clientY - p.y) > TAP_SLOP_PX) {
        clearTimeout(p.timer)
        p.timer = null
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => altEnd(e.pointerId),
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => altEnd(e.pointerId),
    onPointerLeave: (e: React.PointerEvent<HTMLButtonElement>) => altEnd(e.pointerId),
    // A long press opens no menu: it is the second action.
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })
  return Object.assign(handlers, {
    alt,
    plain: {
      onPointerDown: (e: React.PointerEvent) => {
        e.stopPropagation()
        swallowUntil.current = 0
      },
    },
    /** True once for the click a drag ends with; a click from the keyboard (`detail` 0) is never one. */
    swallow: (e: React.MouseEvent) => {
      if (e.detail === 0) return false
      const was = now() < swallowUntil.current
      swallowUntil.current = 0
      return was
    },
  })
}

/**
 * A small display strip for audio modules: a framed plot of what the module does
 * to the sound, with a state word, up to two readouts, and optional markers you
 * can drag (a threshold, a cutoff). Pure and controlled — it draws what it is
 * given and emits marker values; every curve comes from the module. A marker is
 * only ever a second view of a parameter that also has a knob.
 * Drag near a marker to move it; double-click resets it; arrow keys on a focused
 * handle nudge 1% (Shift 0.1%).
 * Numbered points (an EQ's bands) are picked by nearness, the selected one winning a
 * near-tie; the selected point's width brackets are tested before any point, so a narrow
 * band's width stays grabbable.
 */
export function ModuleScreen({
  className,
  label,
  state = "neutral",
  stateLabel,
  layers = [],
  markers: markersProp,
  readouts = [],
  corners,
  cornersInRows = false,
  crosshairs,
  sliders: slidersProp,
  ticks = [],
  bands = [],
  spans = [],
  wave,
  grains = [],
  art: artProp,
  scene: sceneProp,
  taps: tapsProp,
  onZoom,
  range = DEFAULT_RANGE,
  grid = "linear",
  size = "m",
  bare = false,
  textless = false,
  plotHeight,
  colors,
  children,
  style,
  readOnly = false,
  disabled = false,
  locked = false,
  ...rest
}: ModuleScreenProps) {
  const interactive = isInteractive({ readOnly, disabled, locked })
  const [accent, ink] = colorSlots(colors, DEFAULT_COLORS)
  const H = plotHeight ?? PLOT_HEIGHT[size]
  const muted = mix(ink, 62)

  const domain = grid === "log-frequency" ? LOG_FREQUENCY : undefined
  // Drags read the markers, range and height of the latest render, so a callback the
  // consumer re-creates mid-drag (a closure over its current state) is the one called.
  const latest = React.useRef<{ markers: readonly ModuleScreenMarker[]; range: ScreenRange; H: number; domain: typeof domain }>({ markers: [], range, H, domain })
  const plotRef = React.useRef<HTMLDivElement | null>(null)
  // A scene drawn from the screen's width, or taps placed on it: the plot's width, measured.
  const [plotWidth, setPlotWidth] = React.useState(0)
  // An art function's controls' rows beside it (a group's `columns`), measured with the plot.
  const [artRows, setArtRows] = React.useState<readonly number[] | undefined>(undefined)
  // Whether the art is drawn from the plot: an inline function each render must not rebuild the observer.
  const artMeasures = typeof artProp === "function"
  const measured = typeof markersProp === "function" || typeof sceneProp === "function" || typeof tapsProp === "function" || (tapsProp?.length ?? 0) > 0 || typeof artProp === "function" || !!corners || (crosshairs?.length ?? 0) > 0 || typeof slidersProp === "function" || (slidersProp?.length ?? 0) > 0
  React.useEffect(() => {
    const plot = plotRef.current
    if (!plot || !measured) return undefined
    const measureRows = () => {
      if (!artMeasures) return
      const next = columnRows(plot)
      setArtRows(prev => (sameRows(prev, next) ? prev : next))
    }
    setPlotWidth(plot.getBoundingClientRect().width)
    measureRows()
    if (typeof ResizeObserver === "undefined") return undefined
    // The drawer animates its height: measure as it moves, then once it has settled.
    let settle: ReturnType<typeof setTimeout> | undefined
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) if (entry.target === plot) setPlotWidth(entry.contentRect.width)
      measureRows()
      clearTimeout(settle)
      settle = setTimeout(measureRows, 320)
    })
    observer.observe(plot)
    // The columns grid beside it: its rows move when the drawer or its controls change.
    const grid = plot.closest(PANEL_SELECTOR)?.querySelector(COLUMNS_SELECTOR)
    if (grid) observer.observe(grid)
    return () => {
      clearTimeout(settle)
      observer.disconnect()
    }
  }, [measured, artMeasures])
  // …and after every render: a control shown or hidden moves the rows without resizing anything.
  React.useLayoutEffect(() => {
    const plot = plotRef.current
    if (!plot || typeof artProp !== "function") return
    const next = columnRows(plot)
    setArtRows(prev => (sameRows(prev, next) ? prev : next))
  })
  const sceneUnit = Math.max(1, H - 2 * PLOT_PAD)
  // Bypassed: the figure dims, and its handles with it.
  const figureOpacity = state === "bypassed" ? 0.42 : 1
  // A tap held and dragged (its `onDrop`): the scene draws it from the frame.
  const [tapDrag, setTapDrag] = React.useState<ModuleScreenDrag | null>(null)
  const frame = React.useMemo<ModuleScreenSceneFrame>(
    // The plot as measured: a picture column taller than it is wide has a half under 1 (a 360 px column
    // at a drawer's full height is about 0.62), and its scene draws to that edge. Before the first
    // measure, a 240 px panel's plot.
    () => ({ half: plotHalf(plotWidth, sceneUnit) / sceneUnit, unit: sceneUnit, ...(tapDrag ? { drag: tapDrag } : {}) }),
    [plotWidth, sceneUnit, tapDrag],
  )
  // Made once per scene and frame, so a render that changes neither keeps its paths and buttons.
  const scene = React.useMemo(() => (typeof sceneProp === "function" ? sceneProp(frame) : sceneProp), [sceneProp, frame])
  const taps = React.useMemo(() => (typeof tapsProp === "function" ? tapsProp(frame) : tapsProp) ?? [], [tapsProp, frame])
  const sliders = React.useMemo(() => (typeof slidersProp === "function" ? slidersProp(frame) : slidersProp), [slidersProp, frame])
  const markers = React.useMemo(() => (typeof markersProp === "function" ? markersProp(frame) : markersProp) ?? [], [markersProp, frame])
  latest.current = { markers, range, H, domain }
  const art = React.useMemo(() => (typeof artProp === "function" ? artProp({ width: plotWidth, height: H, ...(artRows ? { rows: artRows } : {}) }) : artProp), [artProp, plotWidth, H, artRows])
  const tapHold = useTapHold({ taps, plotRef, plotWidth, sceneUnit, H, setTapDrag })
  // Path strings per samples array: a module that keeps its unchanged curves' arrays (while only a
  // spectrum moves) gets them back without rebuilding. Emptied when the range or height changes.
  const paths = React.useRef({ key: "", map: new WeakMap<readonly number[], string>() })
  const pathKey = `${range.min}|${range.max}|${H}`
  if (paths.current.key !== pathKey) paths.current = { key: pathKey, map: new WeakMap() }
  const pathOf = (samples: readonly number[], step?: boolean) => {
    const cache = paths.current.map
    let d = cache.get(samples)
    if (d === undefined) {
      d = curvePath(samples, range, VB, H, step)
      cache.set(samples, d)
    }
    return d
  }
  // The wheel zooms: a listener of its own, since React's wheel listener can't stop the page scrolling.
  const zoomRef = React.useRef(onZoom)
  zoomRef.current = onZoom
  const zoomable = !!onZoom
  React.useEffect(() => {
    const plot = plotRef.current
    if (!plot || !zoomable) return undefined
    const onWheel = (e: WheelEvent) => {
      const zoom = zoomRef.current
      if (!zoom || e.deltaY === 0) return
      const rect = plot.getBoundingClientRect()
      // Lines (Firefox) are about 16 px; a notch is about 100 px.
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      if (zoom(-px / 100, rect.width > 0 ? clamp((e.clientX - rect.left) / rect.width, 0, 1) : 0.5) !== false) e.preventDefault()
    }
    plot.addEventListener("wheel", onWheel, { passive: false })
    return () => plot.removeEventListener("wheel", onWheel)
  }, [zoomable])
  const doublePress = React.useRef(makeDoublePress()).current
  const stopDrag = React.useRef<StopDrag | null>(null)
  const [dragging, setDragging] = React.useState<string | null>(null)
  React.useEffect(() => () => stopDrag.current?.(), [])
  // A gate turning on mid-drag ends the drag there, committing what was already live.
  React.useEffect(() => {
    if (!interactive) stopDrag.current?.({ end: true })
  }, [interactive])

  const grabbable = (m: ModuleScreenMarker) => interactive && !!m.onValueChange && !isLive(m)
  // A numbered point can be picked (selected, double-pressed) even when it can't be dragged.
  const pickable = (m: ModuleScreenMarker) =>
    grabbable(m) || (interactive && isPoint(m) && isNumbered(m) && !!(m.onSelect || m.onDouble))

  // Where each marker is drawn: x 0…1, or its line(s) in px from the top.
  const placed = markers.map(m => {
    if (isPoint(m)) {
      const y = isNumbered(m) && m.plotY !== undefined ? m.plotY : m.y.value
      return { m, x: markerPlotValue({ axis: "x", ...m.x }, domain), ys: [yOf(y, range, H)] }
    }
    const pv = markerPlotValue(m, domain)
    return m.axis === "x"
      ? { m, x: pv, ys: [] as number[] }
      : { m, x: 0, ys: [yOf(pv, range, H)].concat(m.mirror ? [yOf(-pv, range, H)] : []) }
  })

  /** Octaves across the plot for a point's x, for its width brackets. */
  const octavesOf = (m: ModuleScreenPointMarker) => {
    const { min, max } = domain ?? m.x
    return min > 0 && max > min ? Math.log2(max / min) : 0
  }
  /** The selected point's width brackets: each one's half-span, as a fraction of the plot width. */
  const bracketOf = (m: ModuleScreenPointMarker) => {
    if (!isNumbered(m) || !m.selected || !m.width || m.x.scale !== "log") return null
    const oct = octavesOf(m)
    return oct ? { frac: m.width.value / 2 / oct, minPx: radiusOf(m, false) + BRACKET_GAP } : null
  }

  // What a press at (px, py) in a w × h plot takes: the selected point's nearest bracket, and the nearest
  // pickable marker. A bracket wins a tie, so a narrow band's width stays grabbable.
  const pickAt = (px: number, py: number, w: number, h: number) => {
    let bracket: { m: ModuleScreenPointMarker; W: ModuleScreenPointWidth; cx: number; d: number } | null = null
    for (const p of placed) {
      const pm = p.m
      if (!isPoint(pm) || !pm.width?.onValueChange) continue
      const b = bracketOf(pm)
      if (!b) continue
      const cx = p.x * w
      const half = Math.max(b.minPx, b.frac * w)
      const cy = (p.ys[0] * h) / H
      const d = Math.abs(py - cy) < BRACKET_REACH ? Math.min(Math.abs(px - (cx - half)), Math.abs(px - (cx + half))) - 2 : Infinity
      if (d < HIT && (!bracket || d < bracket.d)) bracket = { m: pm, W: pm.width, cx, d }
    }
    let best: (typeof placed)[number] | null = null
    let bestD = HIT
    for (const p of placed) {
      if (!pickable(p.m)) continue
      const d = p.m.axis === "xy"
        ? Math.hypot(px - p.x * w, py - (p.ys[0] * h) / H) - (isNumbered(p.m) && p.m.selected ? SELECTED_BIAS : 0)
        : p.m.axis === "x"
          ? Math.abs(px - p.x * w)
          : Math.min(...p.ys.map(y => Math.abs(py - (y * h) / H)))
      if (d < bestD) {
        bestD = d
        best = p
      }
    }
    return { bracket, best, bestD }
  }
  // Whether a press at a screen point would take a marker: a crosshair's guide-line strip, drawn over the
  // plot, steps aside for it.
  const takesMarker = (clientX: number, clientY: number): boolean => {
    const rect = plotRef.current?.getBoundingClientRect()
    if (!interactive || !rect) return false
    const { bracket, best } = pickAt(clientX - rect.left, clientY - rect.top, rect.width || 1, rect.height || H)
    return !!bracket || !!best
  }
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || e.button !== 0 || !plotRef.current) return
    // One drag at a time: a second finger can't take over (or drop) the first.
    if (stopDrag.current) return
    const rect = plotRef.current.getBoundingClientRect()
    const w = rect.width || 1
    const h = rect.height || H
    const posOf = (ev: { clientX: number; clientY: number }, axis: "x" | "y") =>
      axis === "x" ? (ev.clientX - rect.left) / w : ((ev.clientY - rect.top) * H) / h
    const px = e.clientX - rect.left
    const py = e.clientY - rect.top
    const { bracket, best, bestD } = pickAt(px, py, w, h)
    if (bracket && (!best || bracket.d <= bestD)) {
      const { m: bm, W, cx } = bracket
      e.preventDefault()
      startWidthDrag(e, bm, W, ev => (2 * Math.abs(ev.clientX - rect.left - cx)) / (w / octavesOf(bm)))
      return
    }
    if (!best) return
    e.preventDefault()
    if (isPoint(best.m)) {
      const m = best.m
      if (isNumbered(m)) {
        m.onSelect?.()
        if (m.onDouble && doublePress(m.id)) {
          m.onDouble()
          return
        }
        // Alt-drag: the width (EQ Eight's modifier drag), up is narrower.
        if (e.altKey && m.width?.onValueChange) {
          const W = m.width
          const y0 = e.clientY
          startWidthDrag(e, m, W, ev => W.value * Math.pow(2, (ev.clientY - y0) / ALT_PX_PER_OCTAVE))
          return
        }
        // Picked but not draggable (its parameters are driven elsewhere).
        if (!m.onValueChange) return
        if (m.yRel) {
          startRelativeDrag(e, m, best.x, posOf, h)
          return
        }
      }
      startPointDrag(e, m, best.x, best.ys[0], posOf)
      return
    }
    const m = best.m
    // Only a marker with a default treats a quick second press as a reset;
    // otherwise a fast re-grab is just another drag.
    if (m.default !== undefined && doublePress(m.id)) {
      const next = clamp(m.default, m.min, m.max)
      if (next === m.value) return
      m.onValueChange?.(next)
      m.onValueCommit?.(next)
      return
    }
    // Keep the grab offset, so pressing near a line never nudges the value by itself.
    const grabbed = m.axis === "x"
      ? best.x
      : best.ys.reduce((a, y) => (Math.abs(posOf(e, "y") - y) < Math.abs(posOf(e, "y") - a) ? y : a))
    const offset = posOf(e, m.axis) - grabbed
    const start = m.value
    let last = start
    const current = () => {
      const c = latest.current.markers.find(x => x.id === m.id)
      return c && !isPoint(c) ? c : m
    }
    const move = (ev: { clientX: number; clientY: number }) => {
      const { range: r, H: h2, domain: dm } = latest.current
      const v = markerValueAt(current(), posOf(ev, m.axis) - offset, r, h2, dm)
      if (v === last) return
      last = v
      current().onValueChange?.(v)
    }
    setDragging(m.id)
    stopDrag.current = startWindowDrag(
      move,
      () => {
        stopDrag.current = null
        setDragging(null)
        if (last !== start) current().onValueCommit?.(last)
      },
      e.pointerId,
    )
  }

  /** The point marker with this id in the latest render, so a re-created callback is the one called. */
  const currentPoint = (m: ModuleScreenPointMarker) => {
    const c = latest.current.markers.find(x => x.id === m.id)
    return c && isPoint(c) ? c : m
  }

  // A point drag: both axes follow the pointer, keeping the grab offset on each.
  const startPointDrag = (
    e: React.PointerEvent,
    m: ModuleScreenPointMarker,
    x0: number,
    y0: number,
    posOf: (ev: { clientX: number; clientY: number }, axis: "x" | "y") => number,
  ) => {
    const offX = posOf(e, "x") - x0
    const offY = posOf(e, "y") - y0
    const start = { x: m.x.value, y: m.y.value }
    let last = start
    const move = (ev: { clientX: number; clientY: number }) => {
      const { range: r, H: h2, domain: dm } = latest.current
      const c = currentPoint(m)
      const v = {
        x: markerValueAt({ axis: "x", ...c.x }, posOf(ev, "x") - offX, r, h2, dm),
        y: markerValueAt({ axis: "y", min: c.y.min, max: c.y.max, step: c.y.step }, posOf(ev, "y") - offY, r, h2, dm),
      }
      if (v.x === last.x && v.y === last.y) return
      last = v
      c.onValueChange?.(v)
    }
    setDragging(m.id)
    stopDrag.current = startWindowDrag(
      move,
      () => {
        stopDrag.current = null
        setDragging(null)
        if (last.x !== start.x || last.y !== start.y) currentPoint(m).onValueCommit?.(last)
      },
      e.pointerId,
    )
  }

  // A point whose height means something else (a cut's Q): x follows the pointer; y moves by
  // how far the pointer travels, over y's own axis, so the point never jumps to the pointer.
  const startRelativeDrag = (
    e: React.PointerEvent,
    m: ModuleScreenPointMarker,
    x0: number,
    posOf: (ev: { clientX: number; clientY: number }, axis: "x" | "y") => number,
    h: number,
  ) => {
    const offX = posOf(e, "x") - x0
    const t0 = normOf(m.y, m.y.value)
    const cy0 = e.clientY
    const start = { x: m.x.value, y: m.y.value }
    let last = start
    const move = (ev: { clientX: number; clientY: number }) => {
      const { range: r, H: h2, domain: dm } = latest.current
      const c = currentPoint(m)
      const travel = ((cy0 - ev.clientY) * (h2 / h)) / (h2 - 2 * PLOT_PAD)
      const y = clamp(snapTo(denormOf(c.y, t0 + travel), c.y.min, c.y.step), c.y.min, c.y.max)
      const v = { x: markerValueAt({ axis: "x", ...c.x }, posOf(ev, "x") - offX, r, h2, dm), y }
      if (v.x === last.x && v.y === last.y) return
      last = v
      c.onValueChange?.(v)
    }
    setDragging(m.id)
    stopDrag.current = startWindowDrag(
      move,
      () => {
        stopDrag.current = null
        setDragging(null)
        if (last.x !== start.x || last.y !== start.y) currentPoint(m).onValueCommit?.(last)
      },
      e.pointerId,
    )
  }

  // A width drag, from a bracket or an Alt-drag on the point: `at` turns the pointer into octaves.
  const startWidthDrag = (
    e: React.PointerEvent,
    m: ModuleScreenPointMarker,
    W: ModuleScreenPointWidth,
    at: (ev: { clientX: number; clientY: number }) => number,
  ) => {
    const start = W.value
    let last = start
    const move = (ev: { clientX: number; clientY: number }) => {
      const cw = currentPoint(m).width ?? W
      const v = clamp(at(ev), cw.min, cw.max)
      if (v === last) return
      last = v
      cw.onValueChange?.(v)
    }
    setDragging(`${m.id}:width`)
    stopDrag.current = startWindowDrag(
      move,
      () => {
        stopDrag.current = null
        setDragging(null)
        if (last !== start) (currentPoint(m).width ?? W).onValueCommit?.(last)
      },
      e.pointerId,
    )
  }

  const onPointKey = (e: React.KeyboardEvent, m: ModuleScreenPointMarker) => {
    const dir = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key as "ArrowUp"] ?? 0
    if (!dir) return
    const frac = (e.shiftKey ? 0.001 : 0.01) * dir
    const next = { x: m.x.value, y: m.y.value }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const g = { axis: "x" as const, ...m.x }
      next.x = markerValueAt(g, clamp(markerPlotValue(g, domain) + frac, 0, 1), range, H, domain)
    } else if (m.y.scale === "log" && m.y.min > 0) {
      next.y = clamp(snapTo(denormOf(m.y, normOf(m.y, m.y.value) + frac), m.y.min, m.y.step), m.y.min, m.y.max)
    } else {
      next.y = clamp(snapTo(m.y.value + frac * (m.y.max - m.y.min), m.y.min, m.y.step), m.y.min, m.y.max)
    }
    // A fine nudge smaller than the step would round back: move one step instead.
    if (next.y === m.y.value && next.x === m.x.value && m.y.step && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      next.y = clamp(m.y.value + dir * m.y.step, m.y.min, m.y.max)
    }
    e.preventDefault()
    if (next.x === m.x.value && next.y === m.y.value) return
    m.onValueChange?.(next)
    m.onValueCommit?.(next)
  }

  const onHandleKey = (e: React.KeyboardEvent, m: ModuleScreenMarker) => {
    if (!grabbable(m)) return
    if (isPoint(m)) {
      onPointKey(e, m)
      return
    }
    let next: number
    if (e.key === "Home" || e.key === "End") {
      next = e.key === "Home" ? m.min : m.max
    } else {
      const dir = { ArrowUp: 1, ArrowRight: 1, PageUp: 1, ArrowDown: -1, ArrowLeft: -1, PageDown: -1 }[e.key as "ArrowUp"] ?? 0
      if (!dir) return
      // 1% of the travel (Shift 0.1%, Page 10%), never less than one step, so a coarse
      // step never rounds a press back to where it was.
      const frac = (e.key.startsWith("Page") ? 0.1 : e.shiftKey ? 0.001 : 0.01) * dir
      if (m.axis === "x" && m.scale === "log") {
        next = markerValueAt(m, clamp(markerPlotValue(m, domain) + frac, 0, 1), range, H, domain)
      } else {
        next = m.value + frac * (m.max - m.min)
      }
      next = clamp(snapTo(next, m.min, m.step), m.min, m.max)
      if (next === m.value && m.step) next = clamp(m.value + dir * m.step, m.min, m.max)
    }
    e.preventDefault()
    if (next === m.value) return
    m.onValueChange?.(next)
    m.onValueCommit?.(next)
  }

  // ── drawing ──────────────────────────────────────────────────────────────
  const rows = Array.from({ length: 5 }, (_, r) => PLOT_PAD + (r * (H - 2 * PLOT_PAD)) / 4)
  const cols = gridColumns(grid)
  const dotsAt = (xs: number[]) => xs.flatMap(x => rows.map(y => `M${x * VB} ${y}h0`)).join("")
  const byRole = (role: ModuleScreenLayer["role"]) =>
    layers.find(l => l && l.role === role && l.samples && l.samples.length > 1)
  const anyActive = markers.some(m => m.active)
  const quiet = { stroke: mix(ink, 30), strokeDasharray: "2 3" }
  const spectrum = byRole("spectrum")
  const parts = layers.filter(l => l && l.role === "part" && l.samples && l.samples.length > 1)

  let zone = ""
  for (const { m, x, ys } of placed) {
    if (isPoint(m) || m.zone !== "beyond" || !m.active) continue
    if (m.axis === "x") zone += `M${x * VB} 0H${VB}V${H}H${x * VB}Z`
    else {
      // Beyond = away from the plot's zero line: above a line over zero, below one under it.
      const zeroY = yOf(clamp(0, range.min, range.max), range, H)
      for (const y of ys) zone += y <= zeroY ? `M0 0H${VB}V${y}H0Z` : `M0 ${y}H${VB}V${H}H0Z`
    }
  }

  const dotsOf = (l: ModuleScreenLayer) =>
    (l.dots ?? [])
      .filter(j => Number.isInteger(j) && j >= 0 && j < l.samples.length)
      .map(j => `M${sampleX(j, l.samples.length, l.step) * VB} ${yOf(l.samples[j], range, H)}h0`)
      .join("")

  // Each band's span, 0…1 across, and its bar's y, px.
  const bandX = (v: number) => (domain ? markerPlotValue({ axis: "x", value: v, ...domain, scale: "log" }, domain) : clamp(v, 0, 1))
  const bandSpans = bands.map(b => ({
    x0: Math.min(bandX(b.from), bandX(b.to)),
    x1: Math.max(bandX(b.from), bandX(b.to)),
    y: H - BAND_BOTTOM - (b.row ?? 0) * BAND_ROW,
    label: b.label,
  }))

  // Each span's box, 0…1 across and px down the plot, at least 2 px tall.
  const spanBoxes = spans.map(sp => {
    const x0 = clamp(Math.min(sp.from, sp.to), 0, 1)
    const x1 = clamp(Math.max(sp.from, sp.to), 0, 1)
    const ya = sp.y1 !== undefined ? yOf(sp.y1, range, H) : 0
    const yb = sp.y0 !== undefined ? yOf(sp.y0, range, H) : H
    // Either order: y0 / y1 bound it, whichever is higher.
    let top = Math.min(ya, yb)
    let bottom = Math.max(ya, yb)
    if (bottom - top < 2) {
      const c = (top + bottom) / 2
      top = c - 1
      bottom = c + 1
    }
    return { x0, x1, top, bottom, tone: sp.tone, label: sp.label }
  })
  // The still waveform: its outline down one side and back up the other, kept per array.
  let wavePath: string | undefined
  if (wave && wave.length > 1) {
    const cache = paths.current.map
    wavePath = cache.get(wave)
    if (wavePath === undefined) {
      const n = wave.length
      const top = wave.map((l, i) => `${(i / (n - 1)) * VB} ${yOf(clamp(l, 0, 1) * Math.min(range.max, -range.min), range, H)}`)
      const bottom = wave.map((l, i) => `${(i / (n - 1)) * VB} ${yOf(-clamp(l, 0, 1) * Math.min(range.max, -range.min), range, H)}`).reverse()
      wavePath = `M${top.join("L")}L${bottom.join("L")}Z`
      cache.set(wave, wavePath)
    }
  }
  // The grains: trails, squares going forwards, squares going backwards (hollow).
  let trails = ""
  let forward = ""
  let backward = ""
  for (const g of grains) {
    const y = yOf(clamp(g.y, range.min, range.max), range, H)
    const x0 = clamp(g.x0, 0, 1) * VB
    const x1 = clamp(g.x1, 0, 1) * VB
    trails += `M${x0} ${y}H${x1}`
    if (g.rev) backward += `M${x1} ${y}h0`
    else forward += `M${x1} ${y}h0`
  }
  // The art's squares: a zero-length stroke with square caps is a square of its width in px, however
  // the plot stretches. One path per size; a node is an ink square with a background square inside.
  const artMarks = (marks: readonly ModuleScreenArtMark[] | undefined) => {
    const bySize = new Map<number, string>()
    for (const mk of marks ?? []) {
      const r = Math.round((mk.r ?? 2) * 10) / 10
      bySize.set(r, (bySize.get(r) ?? "") + `M${clamp(mk.x, 0, 1) * VB} ${clamp(mk.y, 0, 1) * H}h0`)
    }
    return [...bySize]
  }
  const artNodes = art ? artMarks(art.nodes) : []
  const artDots = art ? artMarks(art.dots) : []
  const artTags = art?.tags && H >= (art.tagsMinPlot ?? 0) ? art.tags : []
  /** A live line's colour: grey when muted, else the accent. */
  const liveTone = (m: ModuleScreenLineMarker) => (m.tone === "muted" ? mix(ink, 55) : accent)

  const sceneDrawn = React.useMemo(() => (scene?.length ? scenePaths(scene, H) : null), [scene, H])
  // A fading stroke's gradient, one per look: ids unique to this screen.
  const fadeId = React.useId().replace(/[^A-Za-z0-9_-]/g, "")
  // A name of the screen's own, or the item's own CSS colour.
  const sceneInk = (k: string) => (k === "accent" ? accent : k === "bg" ? "var(--background)" : k === "fg" || k === "muted" ? ink : k)

  // A point's line: a plain point draws it with `line`; a numbered one only while selected.
  const hasLine = (m: ModuleScreenPointMarker) => (isNumbered(m) ? !!m.selected && m.line !== false : !!m.line)

  // The scene's own drawing: over a plot, or under a picture (a picture keeps its rails' parts).
  const sceneSvg = sceneDrawn && (
            // True proportions: one px per px, centred. The viewBox is a sliver so "meet" scales by the
            // height alone, and the drawing reaches the sides through overflow (clipped by the plot).
            <svg
              aria-hidden="true"
              data-scene=""
              viewBox={`-0.5 0 1 ${H}`}
              preserveAspectRatio="xMidYMid meet"
              overflow="visible"
              className="pointer-events-none absolute inset-0 block h-full w-full"
            >
              {sceneDrawn.some(({ look }) => look.fade) && (
                <defs>
                  {sceneDrawn.map(({ look }, i) => look.fade && (
                    <linearGradient key={i} id={`${fadeId}f${i}`} gradientUnits="userSpaceOnUse" x1={look.fade[0]} x2={look.fade[1]} y1={0} y2={0}>
                      <stop offset={0} stopColor={sceneInk(look.ink)} stopOpacity={look.fade[2]} />
                      <stop offset={1} stopColor={sceneInk(look.ink)} stopOpacity={look.fade[3]} />
                    </linearGradient>
                  ))}
                </defs>
              )}
              {sceneDrawn.map(({ d, look }, i) => (
                <path
                  key={i}
                  d={d}
                  fill={look.fill === "none" ? "none" : sceneInk(look.fill)}
                  fillOpacity={look.fillOp}
                  stroke={look.ink === "none" ? "none" : look.fade ? `url(#${fadeId}f${i})` : sceneInk(look.ink)}
                  strokeWidth={look.w}
                  strokeOpacity={look.fade ? 1 : look.op}
                  strokeDasharray={look.dash}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
            </svg>
          )
  return (
    <div
      data-slot="module-screen"
      data-state={state}
      data-bare={bare || undefined}
      data-textless={textless || undefined}
      data-locked={locked || undefined}
      data-readonly={readOnly || undefined}
      role="group"
      aria-label={label}
      className={cn("flex w-full min-w-[200px] flex-col font-sans text-foreground select-none", !bare && "border bg-background", className)}
      {...rest}
      // No drawn frame line: the fill alone sets the screen apart. The 1 px border stays, transparent, so
      // every plot keeps its size.
      style={{ ...style, ...(bare ? {} : { borderColor: "transparent" }), color: ink }}
    >
      {!textless && (
        <div
          data-slot="module-screen-header"
          className="flex items-baseline justify-between gap-2 px-2 pt-[5px] pb-[2px] text-[10px] leading-[1.3] tabular-nums whitespace-nowrap"
        >
          {corners ? (
            <>
              {cornersInRows ? <RowCorner place="topLeft" corner={corners.topLeft} interactive={interactive} accent={accent} ink={ink} muted={muted} opacity={figureOpacity} /> : <CornerCaption corner={corners.topLeft} muted={muted} ink={ink} />}
              {/* Bypassed: its word stands between the captions, as the whole screen dims. */}
              {state === "bypassed" && stateLabel && <span data-slot="module-screen-state" style={{ color: muted }}>{stateLabel}</span>}
              {cornersInRows ? <RowCorner place="topRight" corner={corners.topRight} interactive={interactive} accent={accent} ink={ink} muted={muted} opacity={figureOpacity} /> : <CornerCaption corner={corners.topRight} muted={muted} ink={ink} />}
            </>
          ) : (
            <>
              <span style={{ color: muted }}>{label}</span>
              <span data-slot="module-screen-state" style={{ color: state === "engaged" ? accent : muted }}>
                {stateLabel}
              </span>
            </>
          )}
        </div>
      )}
      <div
        data-slot="module-screen-plot"
        ref={plotRef}
        className={cn("relative", markers.some(pickable) && "touch-none", gateClasses({ readOnly, disabled, locked }))}
        style={{ height: H, cursor: markers.some(pickable) ? "crosshair" : undefined }}
        onPointerDown={onPointerDown}
      >
        {children == null ? (
          <>
        <div className="absolute inset-0 overflow-hidden" style={{ opacity: figureOpacity }}>
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${VB} ${H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 block h-full w-full"
          >
            {wavePath && <path data-wave="" d={wavePath} fill={ink} fillOpacity={0.14} />}
            {spectrum && <path data-layer="spectrum" d={areaPath(spectrum.samples, range, VB, H)} fill={ink} fillOpacity={0.07} />}
            {parts.map((l, i) => (
              <path
                key={i}
                data-layer="part"
                data-tone={l.tone}
                d={pathOf(l.samples, l.step)}
                fill="none"
                vectorEffect="non-scaling-stroke"
                strokeWidth={1}
                {...(l.tone === "accent" ? { stroke: accent, strokeOpacity: 0.7, strokeDasharray: "3 2" } : { stroke: mix(ink, 20) })}
              />
            ))}
            {/* Decades and the steps between them read at one weight, as in the design. */}
            {!bare && !scene?.length && <path data-grid d={dotsAt([...cols.major, ...cols.minor])} stroke={mix(ink, 30)} strokeWidth={1.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
            {art && (
              <g data-art="" transform={`scale(1 ${H / 1000})`} fill="none" strokeLinejoin="round" strokeLinecap="round">
                {art.faint && <path data-art-tone="faint" d={art.faint} stroke={ink} strokeOpacity={0.18} strokeWidth={0.8} vectorEffect="non-scaling-stroke" />}
                {art.body && <path data-art-tone="body" d={art.body} stroke={ink} strokeOpacity={0.62} strokeWidth={0.8} vectorEffect="non-scaling-stroke" />}
                {art.strong && <path data-art-tone="strong" d={art.strong} stroke={ink} strokeOpacity={0.9} strokeWidth={1} vectorEffect="non-scaling-stroke" />}
                {art.accentSoft && <path data-art-tone="accentSoft" d={art.accentSoft} stroke={accent} strokeOpacity={0.4} strokeWidth={0.9} vectorEffect="non-scaling-stroke" />}
                {art.accent && <path data-art-tone="accent" d={art.accent} stroke={accent} strokeWidth={1} vectorEffect="non-scaling-stroke" />}
              </g>
            )}
            {spanBoxes.map((b, i) => (
              <path
                key={`span${i}`}
                data-span={b.tone ?? "accent"}
                d={`M${b.x0 * VB} ${b.top}H${Math.max(b.x1 * VB, b.x0 * VB + 1)}V${b.bottom}H${b.x0 * VB}Z`}
                vectorEffect="non-scaling-stroke"
                {...(b.tone === "muted"
                  ? { fill: ink, fillOpacity: 0.07 }
                  : { fill: accent, fillOpacity: 0.14, stroke: accent, strokeOpacity: 0.55, strokeWidth: 1 })}
              />
            ))}
            {zone && <path data-zone d={zone} fill={accent} fillOpacity={0.12} />}
            {ROLES.map(role => {
              const l = byRole(role)
              if (!l) return null
              const d = pathOf(l.samples, l.step)
              const look =
                role === "reference" ? { stroke: mix(ink, 28), strokeWidth: 1 }
                  : role === "push" ? { stroke: accent, strokeOpacity: 0.55, strokeWidth: 1, strokeDasharray: "1 2" }
                  : { stroke: ink, strokeWidth: 1.5 }
              const dots = dotsOf(l)
              return (
                <React.Fragment key={role}>
                  <path
                    data-layer={role}
                    d={d}
                    fill="none"
                    strokeLinejoin="miter"
                    vectorEffect="non-scaling-stroke"
                    {...look}
                  />
                  {dots && (
                    <path
                      data-dots={role}
                      d={dots}
                      stroke={look.stroke}
                      strokeOpacity={look.strokeOpacity}
                      strokeWidth={3}
                      strokeLinecap="square"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                </React.Fragment>
              )
            })}
            {bandSpans.map((b, i) => (
              <React.Fragment key={`band${i}`}>
                <path data-band-wash="" d={`M${b.x0 * VB} 0H${b.x1 * VB}V${H}H${b.x0 * VB}Z`} fill={accent} fillOpacity={0.08} />
                <path
                  data-band=""
                  d={`M${b.x0 * VB} ${b.y}H${b.x1 * VB}M${b.x0 * VB} ${b.y - 2.5}v5M${b.x1 * VB} ${b.y - 2.5}v5`}
                  fill="none"
                  stroke={accent}
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                />
              </React.Fragment>
            ))}
            {trails && <path data-grain-trails="" d={trails} stroke={accent} strokeOpacity={0.35} strokeWidth={1} vectorEffect="non-scaling-stroke" />}
            {forward && <path data-grains="forward" d={forward} stroke={accent} strokeWidth={4} strokeLinecap="square" vectorEffect="non-scaling-stroke" />}
            {backward && (
              <>
                <path data-grains="reverse" d={backward} stroke={accent} strokeWidth={5} strokeLinecap="square" vectorEffect="non-scaling-stroke" />
                <path d={backward} stroke="var(--background)" strokeWidth={2.5} strokeLinecap="square" vectorEffect="non-scaling-stroke" />
              </>
            )}
            {artNodes.map(([r, d]) => (
              <React.Fragment key={`node${r}`}>
                <path data-art-nodes={r} d={d} stroke={ink} strokeWidth={2 * r + 2} strokeLinecap="square" vectorEffect="non-scaling-stroke" />
                <path d={d} stroke="var(--background)" strokeWidth={2 * r} strokeLinecap="square" vectorEffect="non-scaling-stroke" />
              </React.Fragment>
            ))}
            {artDots.map(([r, d]) => (
              <path key={`dot${r}`} data-art-dots={r} d={d} stroke={accent} strokeWidth={2 * r} strokeLinecap="square" vectorEffect="non-scaling-stroke" />
            ))}
            {placed.map(({ m, x, ys }) =>
              isPoint(m) && !hasLine(m) ? null : (
                <path
                  key={m.id}
                  data-marker={m.id}
                  d={m.axis === "y" ? ys.map(y => `M0 ${y}H${VB}`).join("") : `M${x * VB} 0V${H}`}
                  fill="none"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                  {...(!isPoint(m) && isLive(m) ? { stroke: liveTone(m) } : m.active ? { stroke: accent } : quiet)}
                />
              ),
            )}
          </svg>
          {sceneSvg}
          {ticks.map((v, i) => (
            <span
              key={i}
              data-tick
              aria-hidden="true"
              className="pointer-events-none absolute right-0 h-px w-[5px]"
              style={{ top: yOf(v, range, H), background: mix(ink, 50) }}
            />
          ))}
          {placed.map(({ m, x, ys }) => {
            if (!isPoint(m) || !isNumbered(m)) return null
            return (
              <PointExtras
                key={`${m.id}:extras`}
                m={m}
                x={x}
                y={ys[0]}
                accent={accent}
                range={range}
                H={H}
                domain={domain}
                bracket={bracketOf(m)}
              />
            )
          })}
          {bandSpans.map((b, i) => b.label && (
            <span
              key={`bandTag${i}`}
              data-band-tag=""
              aria-hidden="true"
              className="pointer-events-none absolute font-sans text-[8px] leading-[8px] font-bold"
              // Left of the bar when there is room, else right of it.
              style={{ color: accent, top: b.y - 4, ...(b.x0 > 0.1 ? { right: `calc(${(1 - b.x0) * 100}% + 3px)` } : { left: `calc(${b.x1 * 100}% + 3px)` }) }}
            >
              {b.label}
            </span>
          ))}
          {spanBoxes.map((b, i) => b.label && (
            <span
              key={`spanTag${i}`}
              data-span-tag=""
              aria-hidden="true"
              className="pointer-events-none absolute font-sans text-[8px] leading-[8px] font-bold whitespace-nowrap"
              style={{ color: b.tone === "muted" ? mix(ink, 60) : accent, left: `calc(${b.x0 * 100}% + 3px)`, top: Math.max(2, b.top + 2) }}
            >
              {b.label}
            </span>
          ))}
          {artTags.map((tg, i) => tg.icon !== undefined ? (
            <span
              key={`artTag${i}`}
              data-art-tag=""
              data-art-icon=""
              aria-hidden="true"
              className="pointer-events-none absolute inline-flex items-center justify-center [&>svg]:size-full"
              style={{
                color: tg.accent ? accent : mix(ink, 60),
                width: tg.size ?? 12,
                height: tg.size ?? 12,
                left: `${clamp(tg.x, 0, 1) * 100}%`,
                top: Math.min(H - 1, clamp(tg.y, 0, 1) * H) - (tg.size ?? 12) / 2,
                transform: tg.anchor === "start" ? undefined : tg.anchor === "end" ? "translateX(-100%)" : "translateX(-50%)",
              }}
            >
              {tg.icon}
            </span>
          ) : (
            <span
              key={`artTag${i}`}
              data-art-tag=""
              aria-hidden="true"
              className="pointer-events-none absolute font-sans text-[8px] leading-[8px] font-bold whitespace-nowrap"
              style={{
                color: tg.accent ? accent : mix(ink, 60),
                left: `${clamp(tg.x, 0, 1) * 100}%`,
                top: Math.min(H - 1, clamp(tg.y, 0, 1) * H) - ((tg.size ?? 8) - 1),
                ...(tg.size !== undefined ? { fontSize: tg.size, lineHeight: `${tg.size}px` } : {}),
                ...(tg.anchor === "middle" ? { transform: "translateX(-50%)" } : tg.anchor === "end" ? { transform: "translateX(-100%)" } : {}),
              }}
            >
              {tg.t}
            </span>
          ))}
          {placed.map(({ m, x }) => !isPoint(m) && m.axis === "x" && m.tag && (
            <span
              key={`${m.id}:tag`}
              data-live-tag={isLive(m) ? "" : undefined}
              data-tone={m.tone}
              aria-hidden="true"
              className="pointer-events-none absolute font-sans text-[8px] leading-[8px] font-bold whitespace-nowrap"
              style={{
                color: isLive(m) ? liveTone(m) : m.active ? accent : mix(ink, 55),
                ...(m.tagSide === "end" ? { right: `calc(${(1 - x) * 100}% + 3px)` } : { left: `calc(${x * 100}% + 3px)` }),
                top: 2 + (m.tagRow ?? 0) * 9,
              }}
            >
              {m.tag}
            </span>
          ))}
          {placed.map(({ m, x, ys }) => {
            // A live line has no handle.
            if (isLive(m)) return null
            const g = grabbable(m)
            const point = isPoint(m)
            const common = {
              "data-handle": m.id,
              role: "slider",
              tabIndex: g ? 0 : -1,
              "aria-label": m.label ?? m.id,
              "aria-orientation": m.axis === "y" ? "vertical" as const : "horizontal" as const,
              "aria-valuemin": point ? m.x.min : m.min,
              "aria-valuemax": point ? m.x.max : m.max,
              "aria-valuenow": point ? m.x.value : m.value,
              "aria-valuetext": point ? m.format?.({ x: m.x.value, y: m.y.value }) : m.format?.(m.value),
              "aria-readonly": readOnly || !m.onValueChange || undefined,
              "aria-disabled": disabled || locked || undefined,
              onKeyDown: (e: React.KeyboardEvent) => onHandleKey(e, m),
            }
            if (isPoint(m) && isNumbered(m)) {
              return (
                <NumberedPoint
                  key={m.id}
                  m={m}
                  x={x}
                  y={ys[0]}
                  accent={accent}
                  ink={ink}
                  dragging={dragging === m.id}
                  handle={common}
                />
              )
            }
            const hs = g ? (dragging === m.id ? 7 : 5) : 4
            const fill = m.active || g ? accent : mix(ink, 35)
            const pos: React.CSSProperties =
              m.axis === "xy"
                ? { left: `${x * 100}%`, top: ys[0], width: 2 * hs, height: 2 * hs, transform: "translate(-50%, -50%)", borderRadius: "50%" }
                : m.axis === "x"
                  ? { left: `${x * 100}%`, bottom: 0, width: 2 * hs, height: hs + 2, transform: "translateX(-50%)", clipPath: "polygon(0 100%, 50% 0, 100% 100%)" }
                  : { left: 0, top: ys[0], width: hs + 2, height: 2 * hs, transform: "translateY(-50%)", clipPath: "polygon(0 0, 100% 50%, 0 100%)" }
            return (
              <span
                key={m.id}
                {...common}
                className="absolute outline-none focus-visible:ring-1 focus-visible:ring-highlight"
                style={{ ...pos, background: fill }}
              />
            )
          })}
        </div>
        {/* The crosshairs' guide lines first: the taps and every handle after them keep their presses. */}
        <CrosshairLines crosshairs={crosshairs} rails={!cornersInRows} width={plotWidth} H={H} unit={sceneUnit} interactive={interactive} takesMarker={takesMarker} />
        {interactive && taps.map((t, i) => {
          const r = t.r ?? 10
          const [cx, cy] = sceneToPx(t.c, plotWidth, sceneUnit, H)
          const box = t.rect ? rectToPx(t.rect, plotWidth, sceneUnit, H) : { left: cx - r, top: cy - r, width: 2 * r, height: 2 * r }
          return (
            <button
              key={i}
              type="button"
              data-slot="module-screen-tap"
              data-lifted={tapDrag?.from === i && !tapDrag.done ? "" : undefined}
              data-live={t.plays || undefined}
              aria-label={t.label}
              data-hint={t.label}
              className={cn("absolute cursor-pointer border-0 bg-transparent p-0", t.onDrop && "touch-none")}
              style={box}
              {...(t.onDrop ? tapHold(i) : t.onAlt ? tapHold.alt(i) : tapHold.plain)}
              onClick={e => {
                if (tapHold.swallow(e)) return
                if (e.shiftKey && t.onAlt) t.onAlt()
                else t.onTap()
              }}
            />
          )
        })}
        {(!!corners || (crosshairs?.length ?? 0) > 0 || (sliders?.length ?? 0) > 0) && (
          // Corners in the rows stay off the plot, unless the rows aren't drawn: then they take their rail halves.
          <ScreenControls corners={cornersInRows && !textless ? undefined : corners} rails={!cornersInRows} sliders={sliders} crosshairs={crosshairs} width={plotWidth} H={H} unit={sceneUnit} interactive={interactive} accent={accent} ink={ink} opacity={figureOpacity} />
        )}
          </>
        ) : (
          // A picture in place of the plot: nothing of a plot is drawn, focusable or announced under it.
          <>
            {sceneSvg && <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ opacity: figureOpacity }}>{sceneSvg}</div>}
            <div data-slot="module-screen-picture" className="absolute inset-0 overflow-hidden" style={{ opacity: figureOpacity }}>
              {children}
            </div>
            {/* A picture keeps the screen's controls over it: its corners and rails stay where they are. */}
            {(!!corners || (crosshairs?.length ?? 0) > 0 || (sliders?.length ?? 0) > 0) && (
              <ScreenControls corners={cornersInRows && !textless ? undefined : corners} rails={!cornersInRows} sliders={sliders} crosshairs={crosshairs} width={plotWidth} H={H} unit={sceneUnit} interactive={interactive} accent={accent} ink={ink} opacity={figureOpacity} />
            )}
          </>
        )}
        <LockOverlay locked={locked} disabled={disabled} />
      </div>
      {!textless && <div
        data-slot="module-screen-readouts"
        className="flex min-h-[13px] items-baseline justify-between gap-2 px-2 pt-[2px] pb-[5px] text-[10px] leading-[1.3] tabular-nums whitespace-nowrap"
      >
        {corners ? (
          <>
            {cornersInRows ? <RowCorner place="bottomLeft" corner={corners.bottomLeft} interactive={interactive} accent={accent} ink={ink} muted={muted} opacity={figureOpacity} /> : <CornerCaption corner={corners.bottomLeft} muted={muted} ink={ink} />}
            {cornersInRows ? <RowCorner place="bottomRight" corner={corners.bottomRight} interactive={interactive} accent={accent} ink={ink} muted={muted} opacity={figureOpacity} /> : <CornerCaption corner={corners.bottomRight} muted={muted} ink={ink} />}
          </>
        ) : readouts.slice(0, 2).map((r, i) => (
          <span key={i} data-readout={i} className="flex gap-1">
            {r.label && <span style={{ color: muted }}>{r.label}</span>}
            <span style={{ color: r.tone === "accent" ? accent : ink }}>{r.value}</span>
          </span>
        ))}
      </div>}
    </div>
  )
}

/**
 * A numbered point: a circle (its height is y) or a diamond (its height means something else),
 * its text inside. Selected = filled in the accent with a ring; off = hollow with a dim number.
 */
function NumberedPoint({
  m,
  x,
  y,
  accent,
  ink,
  dragging,
  handle,
}: {
  m: ModuleScreenPointMarker
  x: number
  y: number
  accent: string
  ink: string
  dragging: boolean
  handle: React.HTMLAttributes<HTMLSpanElement> & Record<string, unknown>
}) {
  const r = radiusOf(m, dragging)
  const diamond = m.shape === "diamond"
  // A diamond's corners sit at r from its centre: a square of side r·√2, turned 45°.
  const side = (rad: number) => (diamond ? rad * Math.SQRT2 : 2 * rad)
  const shapeStyle = (rad: number): React.CSSProperties => ({
    width: side(rad),
    height: side(rad),
    borderRadius: diamond ? 0 : "50%",
    transform: `translate(-50%, -50%)${diamond ? " rotate(45deg)" : ""}`,
  })
  const ring = r + 3
  return (
    <span
      {...handle}
      data-selected={m.selected || undefined}
      data-off={m.off || undefined}
      data-shape={m.shape ?? "circle"}
      className="absolute outline-none focus-visible:ring-1 focus-visible:ring-highlight"
      style={{ left: `${x * 100}%`, top: y, width: 2 * ring + 2, height: 2 * ring + 2, transform: "translate(-50%, -50%)" }}
    >
      {m.selected && (
        <span
          aria-hidden="true"
          data-ring=""
          className="pointer-events-none absolute top-1/2 left-1/2 box-border"
          style={{ ...shapeStyle(ring), border: `1px solid ${accent}` }}
        />
      )}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 box-border"
        style={{
          ...shapeStyle(r),
          ...(m.off
            ? { background: "var(--background)", border: `1px solid ${m.selected ? accent : mix(ink, 50)}` }
            : { background: m.selected ? accent : ink }),
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-1/2 font-sans text-[8px] leading-[8px] font-bold"
        style={{ color: m.off ? mix(ink, m.selected ? 90 : 60) : "var(--background)" }}
      >
        {m.text}
      </span>
    </span>
  )
}

/** A numbered point's width brackets (while selected) and its mapped travel. */
function PointExtras({
  m,
  x,
  y,
  accent,
  range,
  H,
  domain,
  bracket,
}: {
  m: ModuleScreenPointMarker
  x: number
  y: number
  accent: string
  range: ScreenRange
  H: number
  domain?: ScreenRange
  bracket: { frac: number; minPx: number } | null
}) {
  const line = 1.5
  const bar = (style: React.CSSProperties, key: string) => (
    <span key={key} aria-hidden="true" className="pointer-events-none absolute" style={{ background: accent, ...style }} />
  )
  const parts: React.ReactNode[] = []
  const left = `${x * 100}%`
  if (bracket) {
    // At ± half the width, never closer to the point than its radius plus a gap.
    const half = `max(${bracket.minPx}px, ${bracket.frac * 100}%)`
    const edge = { top: y - BRACKET_HALF, width: 3, height: 2 * BRACKET_HALF, borderColor: accent, borderStyle: "solid" }
    parts.push(
      <span key="wl" data-bracket="left" aria-hidden="true" className="pointer-events-none absolute box-border"
        style={{ ...edge, left: `calc(${left} - ${half})`, borderWidth: `${line}px 0 ${line}px ${line}px` }} />,
      <span key="wr" data-bracket="right" aria-hidden="true" className="pointer-events-none absolute box-border"
        style={{ ...edge, left: `calc(${left} + ${half} - 3px)`, borderWidth: `${line}px ${line}px ${line}px 0` }} />,
    )
  }
  const T = m.travel
  const tag = (style: React.CSSProperties, key: string) =>
    T?.tag ? (
      <span key={key} data-travel-tag="" aria-hidden="true" className="pointer-events-none absolute font-sans text-[8px] leading-[8px] font-bold" style={{ color: accent, ...style }}>
        {T.tag}
      </span>
    ) : null
  if (T?.y) {
    const a = yOf(Math.max(T.y[0], T.y[1]), range, H)
    const b = yOf(Math.min(T.y[0], T.y[1]), range, H)
    parts.push(
      bar({ left, top: a, height: b - a, width: line, transform: "translateX(-50%)" }, "ty"),
      bar({ left, top: a, width: 6, height: line, transform: "translate(-50%, -50%)" }, "ty0"),
      bar({ left, top: b, width: 6, height: line, transform: "translate(-50%, -50%)" }, "ty1"),
      tag({ left: `calc(${left} + 5px)`, top: a - 4 }, "tyt"),
    )
  }
  if (T?.x) {
    const at = (v: number) => markerPlotValue({ axis: "x", ...m.x, value: v }, domain) * 100
    const x0 = Math.min(at(T.x[0]), at(T.x[1]))
    const x1 = Math.max(at(T.x[0]), at(T.x[1]))
    const ty = y + 11
    parts.push(
      bar({ left: `${x0}%`, width: `${x1 - x0}%`, top: ty, height: line, transform: "translateY(-50%)" }, "tx"),
      bar({ left: `${x0}%`, top: ty, width: line, height: 6, transform: "translate(-50%, -50%)" }, "tx0"),
      bar({ left: `${x1}%`, top: ty, width: line, height: 6, transform: "translate(-50%, -50%)" }, "tx1"),
      T.y ? null : tag({ left: `calc(${x1}% + 3px)`, top: ty - 4 }, "txt"),
    )
  }
  return <>{parts}</>
}
