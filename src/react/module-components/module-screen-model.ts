// Pure maths for ModuleScreen: where a value sits on the plot, and back.
// x is normalised 0…1 across the plot; y is in pixels from the plot's top.

import { clamp, snapTo } from "../arrow/arrow-shared"

export type ScreenRange = { min: number; max: number }
export type MarkerScale = "linear" | "log" | "db-amplitude"

/** The x domain of the log-frequency grid, Hz. Log markers on that grid are placed on it. */
export const LOG_FREQUENCY = { min: 20, max: 20000 } as const

export type ScreenMarkerGeometry = {
  axis: "x" | "y"
  min: number
  max: number
  step?: number
  scale?: MarkerScale
  mirror?: boolean
}

/** Vertical inset of the plot, px: curves at the range edges stay fully visible. */
export const PLOT_PAD = 3

export const PLOT_HEIGHT = { s: 64, m: 84 } as const

/**
 * The scene's frame on a plot `width` × `height` px whose scene unit is `unit`: the origin at the
 * plot's bottom centre, y up, one unit the plot's height. Before the first measure (width 0) the
 * plot is taken as a 240 px panel's.
 */
export const plotHalf = (width: number, unit: number) => (width || 2.1 * unit) / 2
/** A scene point's px in the plot. */
export const sceneToPx = (p: readonly [number, number], width: number, unit: number, height: number): [number, number] =>
  [plotHalf(width, unit) + p[0] * unit, height - PLOT_PAD - p[1] * unit]
/** The scene point at px in the plot. */
export const pxToScene = (x: number, y: number, width: number, unit: number, height: number): [number, number] =>
  [(x - plotHalf(width, unit)) / unit, (height - PLOT_PAD - y) / unit]

/** A scene box `[x0, y0, x1, y1]` (any corner order) as px in the plot: left, top, width, height. */
export function rectToPx(r: readonly [number, number, number, number], width: number, unit: number, height: number): { left: number; top: number; width: number; height: number } {
  const [ax, ay] = sceneToPx([r[0], r[1]], width, unit, height)
  const [bx, by] = sceneToPx([r[2], r[3]], width, unit, height)
  return { left: Math.min(ax, bx), top: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) }
}
/** Whether a scene point lies in a scene box `[x0, y0, x1, y1]`. */
export const inRect = (r: readonly [number, number, number, number], p: readonly [number, number]): boolean =>
  p[0] >= Math.min(r[0], r[2]) && p[0] <= Math.max(r[0], r[2]) && p[1] >= Math.min(r[1], r[3]) && p[1] <= Math.max(r[1], r[3])

/** y (px from the top) of a value in range units. Values outside the range pin to its edge. */
export function yOf(v: number, range: ScreenRange, height: number): number {
  const t = (clamp(v, range.min, range.max) - range.min) / (range.max - range.min)
  return height - PLOT_PAD - t * (height - 2 * PLOT_PAD)
}

/** The range value at a y (px from the top). */
export function valueAtY(y: number, range: ScreenRange, height: number): number {
  return range.min + ((height - PLOT_PAD - y) / (height - 2 * PLOT_PAD)) * (range.max - range.min)
}

/**
 * The x span a marker is laid out over: the grid's own domain when it has one
 * (a log marker on the log-frequency grid sits on the grid's decades), else the
 * marker's min…max. A log scale needs a positive span; otherwise it falls back to linear.
 */
function xSpan(m: ScreenMarkerGeometry, domain?: ScreenRange): { lo: number; hi: number; log: boolean } {
  const { min: lo, max: hi } = m.scale === "log" && domain ? domain : m
  return { lo, hi, log: m.scale === "log" && lo > 0 && hi > lo }
}

/**
 * Where a marker's value is drawn, in plot units: x → 0…1 across, y → range units.
 * `db-amplitude` draws a dB value as its linear amplitude, so the line sits exactly
 * where a waveform in linear units is cut.
 */
export function markerPlotValue(m: ScreenMarkerGeometry & { value: number }, domain?: ScreenRange): number {
  if (m.axis === "x") {
    const { lo, hi, log } = xSpan(m, domain)
    const t = log ? Math.log(Math.max(m.value, lo) / lo) / Math.log(hi / lo) : (m.value - lo) / (hi - lo)
    return Number.isFinite(t) ? clamp(t, 0, 1) : 0
  }
  return m.scale === "db-amplitude" ? Math.pow(10, m.value / 20) : m.value
}

/** The marker value under a pointer position (x 0…1 across, or y in px), snapped and clamped. */
export function markerValueAt(
  m: ScreenMarkerGeometry,
  pos: number,
  range: ScreenRange,
  height: number,
  domain?: ScreenRange,
): number {
  let v: number
  if (m.axis === "x") {
    const t = clamp(pos, 0, 1)
    const { lo, hi, log } = xSpan(m, domain)
    v = log ? lo * Math.pow(hi / lo, t) : lo + t * (hi - lo)
  } else {
    let a = valueAtY(pos, range, height)
    if (m.mirror) a = Math.abs(a)
    v = m.scale === "db-amplitude" ? 20 * Math.log10(Math.max(a, 1e-6)) : a
  }
  return clamp(snapTo(v, m.min, m.step), m.min, m.max)
}

const f = (n: number) => Math.round(n * 100) / 100

/**
 * x (0…1) of sample i of n. A curve puts its samples on the edges (first at 0, last at 1);
 * held samples each own an equal slot, so sample i starts at i/n and the last one is held
 * to the right edge too.
 */
export function sampleX(i: number, n: number, step = false): number {
  return step ? i / n : i / (n - 1)
}

/**
 * SVG path of a curve across the plot (x in `width` viewBox units). `step` draws held samples.
 * A smooth curve below the range leaves through the floor and comes back in: it is never drawn
 * along the bottom edge, which would read as a value (a cut's stopband, a notch's dip).
 */
export function curvePath(
  samples: readonly number[],
  range: ScreenRange,
  width: number,
  height: number,
  step = false,
): string {
  const n = samples.length
  if (n < 2) return ""
  const x = (i: number) => f(sampleX(i, n, step) * width)
  const y = (i: number) => f(yOf(samples[i], range, height))
  if (step) {
    let d = `M0 ${y(0)}`
    for (let i = 1; i < n; i++) d += `H${x(i)}V${y(i)}`
    return `${d}H${width}`
  }
  const floor = f(yOf(range.min, range, height) + 1)
  const low = (i: number) => samples[i] < range.min
  let d = ""
  let pen = false
  for (let i = 0; i < n; i++) {
    if (low(i)) {
      if (pen) d += `L${x(i)} ${floor}`
      pen = false
    } else {
      d += pen ? `L${x(i)} ${y(i)}` : `${i > 0 && low(i - 1) ? `M${x(i - 1)} ${floor}L` : "M"}${x(i)} ${y(i)}`
      pen = true
    }
  }
  return d
}

/** SVG path of a filled area from the floor up to a curve (a spectrum), closed along the floor. */
export function areaPath(samples: readonly number[], range: ScreenRange, width: number, height: number): string {
  const n = samples.length
  if (n < 2) return ""
  let d = `M0 ${height}`
  for (let i = 0; i < n; i++) d += `L${f(sampleX(i, n) * width)} ${f(yOf(samples[i], range, height))}`
  return `${d}L${width} ${height}Z`
}

/**
 * Grid columns, 0…1 across. linear: eighths. log-frequency: the edges and the 100 Hz, 1 kHz and
 * 10 kHz decades, with 2–9 steps inside the two middle decades (200–900 Hz, 2–9 kHz), where a
 * cutoff is read.
 */
export function gridColumns(grid: "linear" | "log-frequency"): { major: number[]; minor: number[] } {
  if (grid === "linear") return { major: Array.from({ length: 9 }, (_, i) => i / 8), minor: [] }
  const at = (hz: number) => Math.log(hz / 20) / Math.log(1000)
  const major = [0, at(100), at(1000), at(10000), 1]
  const minor: number[] = []
  for (const decade of [100, 1000]) {
    for (let k = 2; k <= 9; k++) minor.push(at(decade * k))
  }
  return { major, minor }
}

/** A scene item as the model reads it (ModuleScreenSceneItem, without the React file's import). */
export type SceneItemGeometry = {
  pts?: readonly (readonly [number, number])[]
  close?: boolean
  curve?: boolean
  c?: readonly [number, number]
  r?: number
  rect?: readonly [number, number, number, number]
  ink?: string
  fill?: string
  w?: number
  op?: number
  fillOp?: number
  dash?: string
  fade?: readonly [number, number, number, number]
}

/** How a merged scene path looks: every item with the same look shares one path. */
export type ScenePathLook = {
  ink: string
  fill: string
  w: number
  op: number
  fillOp: number
  dash?: string
  /** A stroke fading along x: from `x0` to `x1` px (x = 0 at the plot's centre), `op0` to `op1`. */
  fade?: readonly [number, number, number, number]
}

const round1 = (n: number) => Math.round(n * 10) / 10

/**
 * A scene's items as SVG paths, in px with x = 0 at the plot's centre: one path per distinct look,
 * in the order each look first appears. Units are the plot's height between its insets; y goes up
 * from the bottom inset.
 */
export function scenePaths(items: readonly SceneItemGeometry[], height: number): Array<{ d: string; look: ScenePathLook }> {
  const unit = height - 2 * PLOT_PAD
  const X = (x: number) => round1(x * unit)
  const Y = (y: number) => round1(height - PLOT_PAD - y * unit)
  const at = (p: readonly [number, number]) => `${X(p[0])} ${Y(p[1])}`
  const mid = (p: readonly [number, number], q: readonly [number, number]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as const
  const out: Array<{ d: string; look: ScenePathLook; key: string }> = []
  for (const it of items) {
    let d = ""
    if (it.c) {
      const r = it.r ?? 2
      const x = X(it.c[0])
      const y = Y(it.c[1])
      d = `M${round1(x - r)} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
    } else if (it.rect) {
      const [x0, y0, x1, y1] = it.rect
      d = `M${X(x0)} ${Y(y0)}H${X(x1)}V${Y(y1)}H${X(x0)}Z`
    } else if (it.pts && it.pts.length > 1) {
      const p = it.pts
      const n = p.length
      if (!it.curve) d = `M${p.map(at).join("L")}${it.close ? "Z" : ""}`
      else if (it.close) {
        // Smoothed through the middles of its sides, back to where it started.
        d = `M${at(mid(p[n - 1], p[0]))}`
        for (let i = 0; i < n; i++) d += `Q${at(p[i])} ${at(mid(p[i], p[(i + 1) % n]))}`
        d += "Z"
      } else {
        d = `M${at(p[0])}`
        for (let i = 1; i < n - 1; i++) d += `Q${at(p[i])} ${at(mid(p[i], p[i + 1]))}`
        d += `L${at(p[n - 1])}`
      }
    }
    if (!d) continue
    const ink = it.ink ?? "fg"
    const fill = it.fill ?? "none"
    const look: ScenePathLook = {
      ink,
      fill,
      w: it.w ?? 1,
      op: it.op ?? (ink === "muted" ? 0.4 : 1),
      fillOp: it.fillOp ?? (fill === "muted" ? 0.3 : 1),
      ...(it.dash ? { dash: it.dash } : {}),
      ...(it.fade ? { fade: [X(it.fade[0]), X(it.fade[1]), it.fade[2], it.fade[3]] as const } : {}),
    }
    const key = `${look.ink}|${look.fill}|${look.w}|${look.op}|${look.fillOp}|${look.dash ?? ""}|${look.fade?.join(",") ?? ""}`
    const same = out.find(o => o.key === key)
    if (same) same.d += d
    else out.push({ d, look, key })
  }
  return out.map(({ d, look }) => ({ d, look }))
}

/** px a press may move and still be a tap (or a hold), the same on every screen control and panel. */
export const TAP_SLOP_PX = 8
/** Two taps within this many ms are a double tap: touch and pen send no double-click. */
export const DOUBLE_TAP_MS = 320
