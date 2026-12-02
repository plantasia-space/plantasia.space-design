"use client"

import * as React from "react"
import { cn } from "../utils"
import { Switch } from "../switch"
import { clamp, makeDoublePress } from "../arrow/arrow-shared"

import { MODULE_ACCENT, moduleFg as fg } from "./module-tokens"

// How the parts of a body are wired: stages run one after another, the parts in a stage run side
// by side on the same input and their outputs are summed. Layout only — the host decides which
// shapes are legal and what each part holds; these draw what they are given, at the size given.

/** Stages in series, each a list of part indexes that run in parallel. */
export type RoutingStages = readonly (readonly number[])[]

/** One part the diagram draws, by index. */
export type RoutingDimension = {
  /** What its ring says ("I", "II", "III"). */
  label: string
  /** The line under its ring, e.g. its module chain. */
  summary?: string
  /** A small tag inside its ring when there is room, e.g. "instrument". */
  tag?: string
  /** What its channel says, under the ring ("−3 dB · C"). */
  caption?: string
  /** Soloed: a corner mark on the ring. */
  solo?: boolean
  /**
   * How the ring is drawn when it isn't simply on. `muted`: silenced by a solo elsewhere; `off`: switched
   * off; `empty`: holds nothing (its line stays solid when `passes`, as the sends pass through it).
   */
  state?: "muted" | "off" | "empty"
  /** An `empty` ring that lets what reaches it through: its line stays solid. */
  passes?: boolean
  /**
   * What it sends out (a World ring) or what reaches it (a Moon ring), drawn as a box of rows by the
   * ring; which one is the diagram's `sendsSide`.
   */
  sends?: readonly RoutingSendRow[]
}

/** One row of a ring's send box. */
export type RoutingSendRow = {
  /** Where it goes or where it comes from ("→ II", "III"). */
  label: string
  /** Its value ("−6 dB"). */
  value: string
  /** A Pre send: its tab is hollow. */
  pre?: boolean
  /** False: set but silenced, drawn dashed and faint. */
  live?: boolean
}

/** The stages as one line: "I + II → III". */
export function routingSummary(stages: RoutingStages, dimensions: readonly RoutingDimension[]): string {
  return stages.map((stage) => stage.map((d) => dimensions[d]?.label ?? String(d)).join(" + ")).join(" → ")
}

type Point = { x: number; y: number }
type Geometry = { x0: number; x1: number; inX: number; outX: number; cy: number; gapY: number }
type PlacedNode = Point & { d: number; branches: number; stage: number; slot: number }
type Wire = { d: string; part: number }

/** A horizontal S-curve from a to c (a straight line when they share a height). */
const curve = (a: Point, c: Point) => {
  const m = (a.x + c.x) / 2
  return `M${a.x} ${a.y} C${m} ${a.y} ${m} ${c.y} ${c.x} ${c.y}`
}
const line = (a: Point, c: Point) => `M${a.x} ${a.y} L${c.x} ${c.y}`
/** `color` at `pct` percent over `base`; mixed in oklab so a dark base keeps the colour's hue. */
const tint = (color: string, pct: number, base = "transparent") => `color-mix(in oklab, ${color} ${pct}%, ${base})`

/** Where the stages sit across a width: one in the middle, two closer in, three spread out. */
function spread(count: number, width: number, three: number): [number, number] {
  if (count <= 1) return [width / 2, width / 2]
  if (count === 2) return [width * 0.36, width * 0.64]
  return [width * three, width * (1 - three)]
}

/**
 * Where every ring, line and joint goes: stages spread evenly between x0 and x1, the joints halfway
 * between stages, and a stage's branches stacked gapY apart around the centre line.
 */
function layoutStages(stages: RoutingStages, o: Geometry & { noInput?: boolean }) {
  const count = stages.length
  const xs = stages.map((_, i) => (count === 1 ? (o.x0 + o.x1) / 2 : o.x0 + (i * (o.x1 - o.x0)) / (count - 1)))
  const joints: Point[] = [{ x: o.inX, y: o.cy }]
  for (let i = 1; i < count; i++) joints.push({ x: (xs[i - 1] + xs[i]) / 2, y: o.cy })
  joints.push({ x: o.outX, y: o.cy })
  const nodes: PlacedNode[] = []
  const paths: string[] = []
  const wires: Wire[] = []
  const dots: Point[] = []
  stages.forEach((stage, i) => {
    stage.forEach((d, j) => {
      const q = { x: xs[i], y: o.cy + (j - (stage.length - 1) / 2) * o.gapY }
      // A body with no shared input (the Moon: each part has its own entry) draws nothing into its first stage.
      if (!(o.noInput && i === 0)) wires.push({ d: curve(joints[i], q), part: d })
      wires.push({ d: curve(q, joints[i + 1]), part: d })
      nodes.push({ d, branches: stage.length, stage: i, slot: j, ...q })
    })
    // A parallel stage splits and merges: a square dot at each end.
    if (stage.length > 1) dots.push(...(o.noInput && i === 0 ? [joints[i + 1]] : [joints[i], joints[i + 1]]))
  })
  for (const w of wires) paths.push(w.d)
  return { nodes, paths, wires, dots }
}

/** The square dot where a parallel stage splits or merges. */
function Joint({ at, color }: { at: Point; color: string }) {
  return <span aria-hidden="true" className="absolute size-1.5" style={{ left: at.x - 3, top: at.y - 3, background: color }} />
}

const CANVAS_BG = "var(--background)"
/** A block or node sitting on the canvas: a shade lighter than it. */
const RAISED_BG = "color-mix(in oklab, var(--foreground) 3%, var(--background))"

/** A ring that is silenced, off, or empty with nothing passing through: its wires go dashed and faint. */
const quiet = (dim?: RoutingDimension) => dim?.state === "muted" || dim?.state === "off" || (dim?.state === "empty" && !dim.passes)

/** A body's wires, each dashed and faint when its part is quiet. */
function Wires({ wires, dimensions, color, width, height }: { wires: readonly Wire[]; dimensions: readonly RoutingDimension[]; color: string; width: number; height: number }) {
  return (
    <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="absolute left-0 top-0">
      {wires.map((w, i) => {
        const dim = quiet(dimensions[w.part])
        return <path key={i} d={w.d} fill="none" stroke={color} strokeWidth={1.5} strokeDasharray={dim ? "3 4" : undefined} opacity={dim ? 0.4 : undefined} />
      })}
    </svg>
  )
}

/** The corner mark of a soloed ring. */
function SoloMark({ accent }: { accent: string }) {
  return (
    <span aria-hidden="true" className="absolute flex size-[11px] items-center justify-center text-[8.5px] font-bold" style={{ left: -4, top: -4, background: accent, color: "var(--background)" }}>
      S
    </span>
  )
}

const SEND_BOX_WIDTH = 104
const SEND_ROW = 16
const sendBoxHeight = (rows: readonly RoutingSendRow[]) => rows.length * SEND_ROW + 8

/**
 * One box of sends, at both ends of a send: under a World ring (what it sends) and by a Moon ring (what
 * reaches it). A tab per row, filled for a Post send and hollow for a Pre one, then where and how much.
 */
function SendBox({ rows, x, y, accent }: { rows: readonly RoutingSendRow[]; x: number; y: number; accent: string }) {
  const live = rows.some((row) => row.live !== false)
  return (
    <span
      data-slot="routing-send-box"
      className="absolute box-border block"
      style={{ left: x, top: y, width: SEND_BOX_WIDTH, height: sendBoxHeight(rows), background: CANVAS_BG, border: `1px ${live ? "solid" : "dashed"} ${tint(accent, live ? 70 : 35)}` }}
    >
      {rows.map((row, i) => (
        <span key={i} className="absolute flex items-center gap-1.5 text-[10.5px] whitespace-nowrap" style={{ left: 6, top: 4 + i * SEND_ROW, height: SEND_ROW, color: accent, opacity: row.live === false ? 0.5 : 1 }}>
          <span className="box-border block size-2" style={{ border: `1.2px solid ${accent}`, background: row.pre ? CANVAS_BG : accent }} />
          {row.label} {row.value}
          {row.pre ? " · pre" : ""}
        </span>
      ))}
    </span>
  )
}


type CanvasProps = {
  slot: string
  className?: string
  style?: React.CSSProperties
  "aria-label"?: string
  width: number
  height: number
  children: React.ReactNode
} & Pick<React.HTMLAttributes<HTMLDivElement>, "aria-disabled">

/** The drawing's box: exactly the size given, clipped, on the canvas colour. */
function Canvas({ slot, className, style, width, height, children, ...aria }: CanvasProps) {
  return (
    <div
      data-slot={slot}
      role="group"
      {...aria}
      className={cn("relative flex-none overflow-hidden", className)}
      style={{ width, height, background: CANVAS_BG, ...style }}
    >
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// RoutingDiagram — one body

export type RoutingDiagramProps = {
  className?: string
  style?: React.CSSProperties
  "aria-label"?: string
  /** The stages, in series; each a list of indexes into `dimensions` that run in parallel. */
  stages: RoutingStages
  /** Every part the stages may name, by index. */
  dimensions: readonly RoutingDimension[]
  /** The selected part's index. */
  selected?: number
  /** Pressing a ring. */
  onSelect?: (d: number) => void
  /** Double-pressing a ring: open what it holds (its module chain). */
  onOpen?: (d: number) => void
  /** Rings and lines. Defaults to the module accent. */
  accent?: string
  /** Rings take no press and the drawing dims. */
  disabled?: boolean
  /** Caption at the input end. */
  inLabel?: string
  /** Caption at the output end. */
  outLabel?: string
  /** The level hint beside each branch of a parallel stage of `count` (e.g. "−6 dB"); omit for none. */
  parallelHint?: (count: number) => string | undefined
  /**
   * Where each part's `sends` are drawn. `out`: a box by the ring (a World ring's sends, its tab Pre or Post).
   * `in`: a box feeding the ring (a Moon ring's entry); a body that takes its parts' inputs this way has no
   * shared input, so nothing is drawn into its first stage.
   */
  sendsSide?: "out" | "in"
  /** Parts soloed ahead of later stages: each reaches the output directly, drawn as a line under the rings. */
  soloDirect?: readonly number[]
  /** The direct line's name ("direct"). */
  directLabel?: string
  /** The colour of the sends' boxes and lines: the body they go to (the Moon's). */
  sendAccent?: string
  /** The box's size in px; the drawing fits it: rings grow with the height (radius 14–26). */
  width?: number
  height?: number
}

/**
 * One body's wiring: input → stages → output, fitted to the box it is given. Each part is a ring
 * with its label and its summary under it; serial stages join with a line, a parallel stage splits
 * and merges with curves and a square dot at each end, each branch with its level hint. No stage
 * boxes or column labels — the drawing carries the meaning.
 */
export function RoutingDiagram({
  className,
  style,
  "aria-label": ariaLabel,
  stages,
  dimensions,
  selected,
  onSelect,
  onOpen,
  accent = MODULE_ACCENT,
  disabled,
  inLabel,
  outLabel,
  parallelHint,
  sendsSide,
  soloDirect,
  directLabel,
  sendAccent,
  width = 1000,
  height = 224,
}: RoutingDiagramProps) {
  const r = Math.round(clamp(height / 9, 14, 26))
  const cy = Math.round(height / 2 - 6)
  const [x0, x1] = spread(stages.length, width, 0.24)
  const layout = layoutStages(stages, {
    x0,
    x1,
    inX: 10,
    outX: width - 10,
    cy,
    gapY: Math.max(0, Math.min(r * 3.6, (height - 2 * r - 22) / 2)),
    noInput: sendsSide === "in",
  })
  const { nodes, dots, wires } = layout
  const ENTRY_ACCENT = sendAccent ?? accent
  // The sends' boxes and the lines to them, collected as the rings are drawn.
  const sendWires: { d: string; live: boolean }[] = []
  const sendBoxes: React.ReactNode[] = []
  // The line under a ring never reaches into the next stage's.
  const summaryWidth = stages.length > 1 ? Math.max(0, Math.min(160, (x1 - x0) / (stages.length - 1) - 8)) : 160
  // A double press, as the library counts one (a mouse, a finger or the keyboard alike).
  const doublePress = React.useRef(makeDoublePress()).current
  // Each caption takes the room between the box's edge and the nearest ring (at most 110 / 150 px),
  // so in a narrow box it wraps instead of lying over the ring.
  const inWidth = clamp(x0 - r - 16, 40, 110)
  const outWidth = clamp(width - 10 - (x1 + r + 6), 40, 150)
  const caption = (text: string, side: "left" | "right") => (
    <span
      className="absolute text-[10px] leading-[1.3]"
      style={{ top: cy - 30, ...(side === "left" ? { left: 10, width: inWidth } : { left: width - 10 - outWidth, width: outWidth, textAlign: "right" }), color: fg(45) }}
    >
      {text}
    </span>
  )
  return (
    <Canvas
      slot="routing-diagram"
      className={className}
      style={{ opacity: disabled ? 0.5 : undefined, ...style }}
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      width={width}
      height={height}
    >
      <Wires wires={wires} dimensions={dimensions} color={accent} width={width} height={height} />
      {soloDirect && soloDirect.length > 0 && (
        <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute left-0 top-0">
          {soloDirect.map((d) => {
            const n = nodes.find((node) => node.d === d)
            if (!n) return null
            return <path key={d} d={`M${n.x + r} ${n.y + 8} C${n.x + 70} ${height - 28} ${width - 110} ${height - 28} ${width - 16} ${cy + 3}`} fill="none" stroke={accent} strokeWidth={1.5} />
          })}
        </svg>
      )}
      {soloDirect && soloDirect.length > 0 && directLabel && (
        <span className="absolute text-[9px] whitespace-nowrap" style={{ left: width / 2, top: height - 18, color: accent }}>{directLabel}</span>
      )}
      {dots.map((at, i) => (
        <Joint key={i} at={at} color={accent} />
      ))}
      {inLabel && sendsSide !== "in" && caption(inLabel, "left")}
      {outLabel && caption(outLabel, "right")}
      {nodes.map((n) => {
        const dim = dimensions[n.d]
        const on = n.d === selected
        const hint = n.branches > 1 ? parallelHint?.(n.branches) : undefined
        const silenced = dim?.state === "muted" || dim?.state === "off"
        const dashed = silenced || dim?.state === "empty"
        // The sends' box: a World ring's beside it (above, or below for the lower rings of a stack, tab on the ring);
        // a Moon ring's feeding it (from the left in the first stage, from above or below onto the line before it).
        const rows = dim?.sends
        if (rows?.length && sendsSide) {
          const h = sendBoxHeight(rows)
          const up = n.slot === 0
          const live = rows.some((row) => row.live !== false)
          if (sendsSide === "out") {
            const bx = n.x + r + 18
            const by = up ? n.y - r - 14 - h : n.y + r + 28
            sendWires.push({ d: `M${n.x + r + 7} ${n.y} L${n.x + r + 10} ${n.y} L${n.x + r + 10} ${up ? by + h : by} L${bx} ${up ? by + h : by}`, live })
            sendBoxes.push(<SendBox key={`o${n.d}`} rows={rows} x={bx} y={by} accent={ENTRY_ACCENT} />)
            sendBoxes.push(
              <span key={`t${n.d}`} aria-hidden="true" className="absolute box-border block size-2" style={{ left: n.x + r - 1, top: n.y - 4, border: `1.2px solid ${ENTRY_ACCENT}`, background: rows.every((row) => row.pre) ? CANVAS_BG : ENTRY_ACCENT, opacity: live ? 1 : 0.5 }} />,
            )
          } else if (n.stage === 0) {
            const bx = Math.max(4, n.x - r - 70 - SEND_BOX_WIDTH)
            sendWires.push({ d: `M${bx + SEND_BOX_WIDTH} ${n.y} L${n.x - r} ${n.y}`, live })
            sendBoxes.push(<SendBox key={`i${n.d}`} rows={rows} x={bx} y={n.y - h / 2} accent={ENTRY_ACCENT} />)
          } else {
            const ex = n.x - r - 14
            const by = up ? n.y - r - 22 - h : n.y + r + 28
            sendWires.push({ d: `M${ex} ${up ? by + h : by} L${ex} ${n.y} L${n.x - r} ${n.y}`, live })
            sendBoxes.push(<SendBox key={`i${n.d}`} rows={rows} x={ex - SEND_BOX_WIDTH / 2} y={by} accent={ENTRY_ACCENT} />)
          }
        }
        return (
          <React.Fragment key={n.d}>
            <button
              type="button"
              data-slot="routing-diagram-node"
              aria-pressed={on}
              aria-label={dim?.summary ? `${dim.label}: ${dim.summary}` : dim?.label}
              disabled={disabled}
              onClick={() => {
                onSelect?.(n.d)
                if (onOpen && doublePress(n.d)) onOpen(n.d)
              }}
              className="absolute box-border flex cursor-pointer flex-col items-center justify-center rounded-full p-0 disabled:cursor-default"
              style={{
                left: n.x - r,
                top: n.y - r,
                width: 2 * r,
                height: 2 * r,
                background: on ? tint(accent, 24, CANVAS_BG) : CANVAS_BG,
                border: `1.5px ${dashed ? "dashed" : "solid"} ${accent}`,
                color: "var(--foreground)",
                opacity: silenced ? 0.45 : undefined,
                outline: on ? `1px solid ${accent}` : "none",
                outlineOffset: 3,
              }}
            >
              <span className="font-bold" style={{ fontSize: r >= 20 ? 13 : 11 }}>{dim?.label}</span>
              {/* Only when the ring is big enough to hold it. */}
              {dim?.tag && r >= 24 && <span className="text-[8px]" style={{ color: fg(50) }}>{dim.tag}</span>}
              {dim?.solo && <SoloMark accent={accent} />}
            </button>
            {dim?.summary && (
              <span
                className="absolute overflow-hidden text-center text-[10px] text-ellipsis whitespace-nowrap"
                style={{ left: n.x - summaryWidth / 2, width: summaryWidth, top: n.y + r + 3, color: fg(60) }}
              >
                {dim.summary}
              </span>
            )}
            {dim?.caption && (
              <span
                data-slot="routing-diagram-caption"
                className="absolute overflow-hidden text-center text-[10.5px] text-ellipsis whitespace-nowrap"
                style={{ left: n.x - summaryWidth / 2, width: summaryWidth, top: n.y + r + (dim.summary ? 16 : 3), color: silenced ? fg(30) : fg(50) }}
              >
                {dim.caption}
              </span>
            )}
            {hint && (
              <span
                data-slot="routing-diagram-hint"
                className="absolute text-[9px] whitespace-nowrap"
                // Above the branch as it leaves the ring, clear of the line.
                style={{ left: n.x + r + 4, top: n.y - 15, color: fg(45) }}
              >
                {hint}
              </span>
            )}
          </React.Fragment>
        )
      })}
      {sendWires.length > 0 && (
        <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute left-0 top-0">
          {sendWires.map((w, i) => (
            <path key={i} d={w.d} fill="none" stroke={ENTRY_ACCENT} strokeWidth={1.2} strokeDasharray={w.live ? undefined : "3 4"} opacity={w.live ? undefined : 0.45} />
          ))}
        </svg>
      )}
      {sendBoxes}
    </Canvas>
  )
}

// ---------------------------------------------------------------------------------------------
// RoutingPreset — one common shape, drawn small, as a button

export type RoutingPresetProps = {
  /** The shape it applies. */
  stages: RoutingStages
  /** Its name ("I → II + III"). */
  label: string
  /** It is the current shape: drawn in the accent, takes no press. */
  selected?: boolean
  accent?: string
} & Omit<React.ComponentProps<"button">, "children">

/** A common wiring shape as a button: a small drawing of it and its name. */
export function RoutingPreset({ stages, label, selected, accent = MODULE_ACCENT, className, style, onClick, ...rest }: RoutingPresetProps) {
  const [x0, x1] = stages.length === 1 ? [32, 32] : [18, 46]
  const { nodes, paths } = layoutStages(stages, { x0, x1, inX: 2, outX: 62, cy: 15, gapY: 10 })
  return (
    <button
      type="button"
      data-slot="routing-preset"
      aria-pressed={!!selected}
      className={cn("box-border flex min-h-[34px] items-center gap-2.5 border px-2.5 text-left", selected ? "cursor-default" : "cursor-pointer", className)}
      style={{ background: selected ? tint(accent, 18) : "transparent", borderColor: selected ? accent : fg(20), color: "var(--foreground)", ...style }}
      onClick={selected ? undefined : onClick}
      {...rest}
    >
      <svg aria-hidden="true" width={64} height={30} viewBox="0 0 64 30" className="flex-none">
        {paths.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={selected ? accent : fg(45)} strokeWidth={1} />
        ))}
        {nodes.map((n) => (
          <circle key={n.d} cx={n.x} cy={n.y} r={4} fill={selected ? accent : RAISED_BG} stroke={selected ? accent : fg(70)} strokeWidth={1} />
        ))}
      </svg>
      <span className="text-[11.5px] whitespace-nowrap">{label}</span>
    </button>
  )
}

// ---------------------------------------------------------------------------------------------
// RoutingPartCard — one part: its label, its on/off switch, a note, its chain

export type RoutingPartCardProps = {
  className?: string
  style?: React.CSSProperties
  /** Its label ("II"). */
  label: string
  /** Its line: the module chain. */
  summary?: string
  /** Why the switch is fixed ("always on", "enable II first"); shown at the right. */
  note?: string
  on: boolean
  /** Flipping the switch; omit when it can't be flipped now (it dims). */
  onToggle?: (on: boolean) => void
  selected?: boolean
  onSelect?: () => void
  accent?: string
  /** The switch's accessible name ("Dimension II"). */
  switchLabel?: string
}

/**
 * One part of a body as a card: pressing it selects the part, the switch (the library's own, as every
 * on / off in the platform) turns it on or off.
 */
export function RoutingPartCard({
  className,
  style,
  label,
  summary,
  note,
  on,
  onToggle,
  selected,
  onSelect,
  accent = MODULE_ACCENT,
  switchLabel,
}: RoutingPartCardProps) {
  return (
    <div
      data-slot="routing-part-card"
      data-selected={selected || undefined}
      onClick={onSelect}
      className={cn("box-border flex min-h-[34px] cursor-pointer flex-col justify-center gap-[3px] border px-2.5 py-[5px]", className)}
      style={{
        borderColor: selected ? accent : "transparent",
        background: selected ? tint(accent, 16) : on ? fg(5) : fg(2),
        color: on ? "var(--foreground)" : fg(40),
        ...style,
      }}
    >
      <span className="flex items-center gap-2">
        <button
          type="button"
          aria-pressed={!!selected}
          onClick={(e) => {
            e.stopPropagation()
            onSelect?.()
          }}
          className="w-[22px] cursor-pointer border-0 bg-transparent p-0 text-left text-[13px] font-bold"
          style={{ color: "inherit" }}
        >
          {label}
        </button>
        <Switch
          checked={on}
          disabled={!onToggle}
          aria-label={switchLabel ?? label}
          onClick={(e) => e.stopPropagation()}
          onCheckedChange={(next) => onToggle?.(next)}
        />
        {note && <span className="ml-auto text-[9.5px] whitespace-nowrap" style={{ color: fg(40) }}>{note}</span>}
      </span>
      {summary && <span className="overflow-hidden text-[10px] text-ellipsis whitespace-nowrap" style={{ color: fg(55) }}>{summary}</span>}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// The whole system: a source body, an aux body fed by sends from it, and the main body that sums
// the source's dry path and the aux return.

/** A body's role in the system. */
export type RoutingBodyRole = "source" | "aux" | "main"

export type RoutingBody = {
  /** Its name ("World"). */
  label: string
  /** Its glyph, drawn in its accent and sized to fit. */
  icon?: React.ReactNode
  accent: string
  stages: RoutingStages
  /** Every part it has, on or off: a part is on when a stage names it. */
  dimensions: readonly RoutingDimension[]
  /** Words at the right of its header ("solo I"). */
  note?: string
  /** Parts soloed ahead of later stages: each reaches the body's output directly, drawn under the rings. */
  soloDirect?: readonly number[]
  /** The aux body isn't there: its block is empty and dashed, its sends kept and silent. */
  absent?: boolean
  /** The aux body is there but nothing sounds in it: its return is dashed. */
  silent?: boolean
  /**
   * The main body's mixer, drawn at its head: the source's level and the aux body's level meeting at a
   * sum before the first stage. The values are the stored ones.
   */
  mix?: { label: string; source: string; aux: string; auxQuiet?: boolean }
}

export type RoutingSystemLabels = { send: string; return: string; dry: string; silent: string; silentReturn: string; kept: string; absent: string; direct: string }

const SYSTEM_LABELS: RoutingSystemLabels = {
  send: "send",
  return: "return",
  dry: "dry",
  silent: "no send · silent",
  silentReturn: "return · silent",
  kept: "kept · goes nowhere",
  absent: "none",
  direct: "direct",
}

/**
 * One send from a part of the source body to a part of the aux body (a World dimension into a Moon
 * dimension, whatever its stage), drawn by `SystemDiagram` in place of its one body-level send.
 */
export type RoutingSend = {
  /** The source part's index. */
  from: number
  /** The aux part's index. */
  to: number
  /** Its value, written where it enters ("−6 dB"). */
  label: string
  /** False: set but silenced right now (its level off, a solo elsewhere, its target off), drawn dashed and faint. */
  live?: boolean
  /** A Pre send: its tab is hollow. */
  pre?: boolean
}

type SystemProps = {
  className?: string
  style?: React.CSSProperties
  "aria-label"?: string
  source: RoutingBody
  aux: RoutingBody
  main: RoutingBody
  /** Pressing a body. */
  onOpen?: (role: RoutingBodyRole) => void
  labels?: Partial<RoutingSystemLabels>
  /** The box's size in px; the drawing fits it. */
  width?: number
  height?: number
}

/** A block's widest; narrower when the box can't hold three of them and the wires between. */
const BLOCK_WIDTH = 300
const BLOCK_HEADER = 22
/** The block's 1 px border, top and bottom: the drawing sits inside it. */
const BLOCK_BORDERS = 2
/** Room the mixer takes at the head of the main block, and how far its two inputs sit above and below the line. */
const MIX_ROOM = 124
const MIX_SPREAD = 30

/** A block's rings and lines, in its own box under the header; `r` its rings' radius. */
function blockLayout(body: RoutingBody, width: number, height: number, o: { noInput?: boolean; left?: number } = {}) {
  const inner = height - BLOCK_HEADER - BLOCK_BORDERS
  const r = Math.round(clamp(inner / 8, 9, 15))
  const left = o.left ?? 0
  const [x0, x1] = spread(body.stages.length, width - left, 0.26)
  const layout = layoutStages(body.stages, {
    x0: x0 + left,
    x1: x1 + left,
    inX: 6,
    outX: width - 6,
    cy: inner / 2,
    gapY: Math.max(0, Math.min(3 * r, (inner - 2 * r - 8) / 2)),
    noInput: o.noInput,
  })
  return { ...layout, inner, r }
}

function SystemBlock({ role, body, x, top = 0, width, height, onOpen, noInput, absentText, mixAccents }: { mixAccents?: readonly [string, string]; absentText?: string; role: RoutingBodyRole; body: RoutingBody; x: number; top?: number; width: number; height: number; onOpen?: SystemProps["onOpen"]; noInput?: boolean }) {
  const left = body.mix ? MIX_ROOM : 0
  // A body with its mixer at the head takes its input from the mixer's sum, not from its edge.
  const { nodes, wires, inner, r } = blockLayout(body, width, height, { noInput: noInput || !!body.mix, left })
  const summary = body.absent ? "" : routingSummary(body.stages, body.dimensions)
  const first = nodes.find((n) => n.stage === 0)
  const gy = inner / 2
  return (
    <button
      type="button"
      data-slot="routing-system-block"
      aria-label={`${body.label}: ${summary}`}
      onClick={() => onOpen?.(role)}
      className="absolute box-border flex cursor-pointer flex-col border p-0 text-left"
      style={{ left: x, top, width, height, background: RAISED_BG, borderColor: tint(body.accent, 45), borderStyle: body.absent ? "dashed" : "solid", color: "var(--foreground)" }}
    >
      <span className="flex h-[22px] flex-none items-center gap-1.5 border-b px-2" style={{ borderColor: fg(10) }}>
        {body.icon && <span className="flex size-[11px] flex-none items-center justify-center [&>*]:size-[11px]" style={{ color: body.accent }}>{body.icon}</span>}
        {/* Above the sends' lines that cross the header. */}
        <span className="relative z-10 text-[10.5px] font-bold whitespace-nowrap" style={{ background: RAISED_BG }}>{body.label}</span>
        <span className="relative z-10 text-[9.5px] whitespace-nowrap" style={{ color: fg(50), background: RAISED_BG }}>{summary}</span>
        {body.note && <span className="relative z-10 ml-auto text-[9px] whitespace-nowrap" style={{ color: body.accent, background: RAISED_BG }}>{body.note}</span>}
      </span>
      <span className="relative block flex-1">
        <Wires wires={wires} dimensions={body.dimensions} color={body.accent} width={width} height={inner} />
        {body.soloDirect && body.soloDirect.length > 0 && (
          <svg aria-hidden="true" width={width} height={inner} viewBox={`0 0 ${width} ${inner}`} className="pointer-events-none absolute left-0 top-0">
            {body.soloDirect.map((d) => {
              const n = nodes.find((node) => node.d === d)
              if (!n) return null
              const by = inner - 14
              return <path key={d} d={`M${n.x + r - 2} ${n.y + 9} C${n.x + 40} ${by} ${width - 70} ${by} ${width - 30} ${by} C${width - 12} ${by} ${width - 8} ${gy + 30} ${width - 8} ${gy}`} fill="none" stroke={body.accent} strokeWidth={1.5} />
            })}
          </svg>
        )}
        {body.mix && first && mixAccents && (
          <>
            {/* The two inputs, each in its wire's colour: the aux return (the Moon's) from above, the dry path (the World's) from below. */}
            <svg aria-hidden="true" width={width} height={inner} viewBox={`0 0 ${width} ${inner}`} className="pointer-events-none absolute left-0 top-0">
              <rect x={2} y={gy - MIX_SPREAD - 20} width={MIX_ROOM - 14} height={2 * MIX_SPREAD + 40} fill="none" stroke={fg(22)} strokeDasharray="2 3" />
              <path d={`M0 ${gy - MIX_SPREAD} L12 ${gy - MIX_SPREAD}`} fill="none" stroke={mixAccents[1]} strokeWidth={1.5} strokeDasharray={body.mix.auxQuiet ? "3 4" : undefined} opacity={body.mix.auxQuiet ? 0.45 : undefined} />
              <path d={`M0 ${gy + MIX_SPREAD} L12 ${gy + MIX_SPREAD}`} fill="none" stroke={mixAccents[0]} strokeWidth={1.5} />
              <path d={`M36 ${gy - MIX_SPREAD} L74 ${gy - MIX_SPREAD} L92 ${gy - 5}`} fill="none" stroke={mixAccents[1]} strokeWidth={1.2} opacity={body.mix.auxQuiet ? 0.45 : undefined} />
              <path d={`M36 ${gy + MIX_SPREAD} L74 ${gy + MIX_SPREAD} L92 ${gy + 5}`} fill="none" stroke={mixAccents[0]} strokeWidth={1.2} />
              {nodes.filter((n) => n.stage === 0).map((n) => (
                <path key={n.d} d={curve({ x: 108, y: gy }, { x: n.x - r, y: n.y })} fill="none" stroke={body.accent} strokeWidth={1.5} />
              ))}
            </svg>
            <span className="absolute text-[10px] font-bold whitespace-nowrap" style={{ left: 2, top: gy - MIX_SPREAD - 38, width: MIX_ROOM - 14, textAlign: "center" }}>{body.mix.label}</span>
            {([[-MIX_SPREAD, "M", body.mix.aux, mixAccents[1], !!body.mix.auxQuiet], [MIX_SPREAD, "W", body.mix.source, mixAccents[0], false]] as const).map(([dy, key, value, accent, quietIn]) => (
              <React.Fragment key={key}>
                <span className="absolute box-border flex size-6 items-center justify-center rounded-full text-[11px] font-bold" style={{ left: 12, top: gy + dy - 12, border: `1.5px ${quietIn ? "dashed" : "solid"} ${accent}`, background: CANVAS_BG }}>{key}</span>
                <span className="absolute text-[11px] font-bold whitespace-nowrap" style={{ left: 40, top: gy + dy + (dy < 0 ? -18 : 5), color: "var(--foreground)" }}>{value}</span>
              </React.Fragment>
            ))}
            <span className="absolute box-border flex size-4 items-center justify-center rounded-full text-[10px]" style={{ left: 92, top: gy - 8, border: `1px solid ${fg(80)}`, background: CANVAS_BG }}>Σ</span>
          </>
        )}
        {body.absent && <span className="absolute inset-0 flex items-center justify-center text-[10px]" style={{ color: fg(30) }}>{absentText}</span>}
        {nodes.map((n) => {
          const dim = body.dimensions[n.d]
          const silenced = dim?.state === "muted" || dim?.state === "off"
          return (
            <React.Fragment key={n.d}>
              <span
                className="absolute box-border flex items-center justify-center rounded-full font-bold"
                style={{
                  left: n.x - r,
                  top: n.y - r,
                  width: 2 * r,
                  height: 2 * r,
                  fontSize: r >= 13 ? 10 : 9,
                  background: RAISED_BG,
                  border: `1.5px ${silenced || dim?.state === "empty" ? "dashed" : "solid"} ${body.accent}`,
                  opacity: silenced ? 0.45 : undefined,
                }}
              >
                {dim?.label}
                {dim?.solo && <SoloMark accent={body.accent} />}
              </span>
              {dim?.caption && (
                <span className="absolute text-[10px] whitespace-nowrap" style={{ left: n.x - 45, width: 90, textAlign: "center", top: n.y + r + 2, color: silenced ? fg(30) : fg(50) }}>
                  {dim.caption}
                </span>
              )}
            </React.Fragment>
          )
        })}
      </span>
    </button>
  )
}

const Label = ({ text, x, y, color, op }: { text: string; x: number; y: number; color?: string; op?: number }) => (
  <span className="absolute text-[10px] whitespace-nowrap" style={{ left: x, top: y, color: color ?? fg(45), opacity: op }}>
    {text}
  </span>
)

export type SystemDiagramProps = SystemProps & {
  /**
   * Each send from a source part to an aux part, in place of the one send from the source's output: from the
   * ring that sends it (its tab Pre or Post), up to a lane of its own, along to the aux part's entry, with its
   * value at the dot where it drops in. The aux body has no shared input: each part is fed by its own sends.
   */
  sends?: readonly RoutingSend[]
  /** The unit the sends' values share, written once beside the lanes so each value is just a number ("dB"). */
  sendsUnit?: string
}

/** The width between the entry columns of Moon rings stacked in one stage: room for a value each. */
const DROP_GAP = 30

/** Room above the blocks for the sends' lanes: a margin, then a lane per sending part. */
const LANES_MARGIN = 18
const LANE_GAP = 21

/**
 * Every body in one view, fitted to its box: the source at the left and the main body at the
 * right, full height; the aux body between them, a little shorter. The source's output splits
 * into a send to the aux body and a dry path under it; the return and the dry path sum into the main
 * body. With `sends`, each leaves from its own ring and enters its own aux ring. Pressing a body opens it.
 */
export function SystemDiagram({ className, style, "aria-label": ariaLabel, source, aux, main, onOpen, labels, sends, sendsUnit, width = 1000, height = 300 }: SystemDiagramProps) {
  const l = { ...SYSTEM_LABELS, ...labels }
  const lanes = sends ? [...new Set(sends.filter((send) => source.dimensions[send.from]).map((send) => send.from))].sort((a, b) => a - b) : []
  const top = sends && lanes.length ? LANES_MARGIN + lanes.length * LANE_GAP : 0
  const tall = height - top
  // Three blocks and two 40 px wire runs either side of the aux block must fit across the box (the
  // sends' lanes want more room before the aux block).
  const bw = Math.max(0, Math.min(BLOCK_WIDTH, (width - (sends ? 2 * 90 : 100)) / 3))
  const auxX = (width - bw) / 2
  const mainX = width - bw
  const auxHeight = tall - 36
  const y = top + BLOCK_HEADER + (tall - BLOCK_HEADER) / 2
  const auxY = top + BLOCK_HEADER + (auxHeight - BLOCK_HEADER) / 2
  const split = { x: bw + 40, y }
  const merge = { x: mainX - 40, y }
  // With the mixer at the head of the main body, its two inputs take the wires straight: the aux return from above, the dry path from below.
  const mixed = !!main.mix
  const intoReturn = mixed ? { x: mainX, y: y - MIX_SPREAD } : merge
  const intoDry = mixed ? { x: mainX, y: y + MIX_SPREAD } : merge
  const dryY = height - 10
  const dead = aux.absent || aux.silent
  const wires: { d: string; color: string; quiet?: boolean }[] = [
    { d: line({ x: bw - 6, y }, split), color: source.accent },
    ...(sends ? [] : [{ d: curve(split, { x: auxX + 6, y: auxY }), color: aux.accent }]),
    { d: curve({ x: auxX + bw - 6, y: auxY }, intoReturn), color: aux.accent, quiet: dead },
    // The dry path runs under the aux body.
    { d: `${curve(split, { x: auxX, y: dryY })} L${auxX + bw} ${dryY}`, color: source.accent },
    { d: curve({ x: auxX + bw, y: dryY }, intoDry), color: source.accent },
    ...(mixed ? [] : [{ d: line(merge, { x: mainX + 6, y }), color: main.accent }]),
  ]
  // Each send: from its ring's tab, up to its lane, along, and down to its aux ring's entry.
  const sendWires: { d: string; live: boolean }[] = []
  const dots: { at: Point; live: boolean; text: string }[] = []
  const tabs: { at: Point; pre: boolean; live: boolean }[] = []
  const notes: { text: string; at: Point; live: boolean }[] = []
  if (sends) {
    const src = blockLayout(source, bw, tall)
    const dst = blockLayout(aux, bw, auxHeight, { noInput: true })
    const ringAt = (layout: typeof src, x: number, blockTop: number, d: number) => {
      const n = layout.nodes.find((node) => node.d === d)
      return n ? { x: x + n.x, y: blockTop + BLOCK_HEADER + 1 + n.y, stage: n.stage } : undefined
    }
    const rIn = dst.r
    // Parts stacked in one stage get an entry column each, the lowest furthest left.
    const dropX = (d: number) => {
      const n = dst.nodes.find((node) => node.d === d)!
      const mates = dst.nodes.filter((node) => node.stage === n.stage).sort((a, b) => a.y - b.y)
      return auxX + n.x - rIn - 10 - DROP_GAP * (mates.length - 1 - mates.findIndex((node) => node.d === d))
    }
    lanes.forEach((from, k) => {
      const ring = ringAt(src, 0, top, from)
      if (!ring) return
      const laneY = LANES_MARGIN + k * LANE_GAP
      const mine = sends.filter((send) => send.from === from && !!ringAt(dst, auxX, top, send.to))
      const live = !aux.absent && mine.some((send) => send.live !== false)
      const exitX = ring.x + src.r + 9
      const last = aux.absent ? exitX + 70 : Math.max(exitX, ...mine.map((send) => dropX(send.to)))
      tabs.push({ at: { x: ring.x + src.r - 1, y: ring.y }, pre: !!mine[0]?.pre, live })
      sendWires.push({ d: `M${ring.x + src.r} ${ring.y} L${exitX} ${ring.y} L${exitX} ${laneY} L${last} ${laneY}`, live })
      if (aux.absent) notes.push({ text: l.kept, at: { x: exitX + 74, y: laneY - 6 }, live: false })
      mine.forEach((send) => {
        if (aux.absent) return
        const to = ringAt(dst, auxX, top, send.to)!
        const x = dropX(send.to)
        const lv = !aux.absent && send.live !== false
        sendWires.push({ d: `M${x} ${laneY} L${x} ${to.y} L${to.x - rIn} ${to.y}`, live: lv })
        dots.push({ at: { x, y: laneY }, live: lv, text: send.label })
      })
    })
  }
  return (
    <Canvas slot="routing-system" className={className} style={style} aria-label={ariaLabel} width={width} height={height}>
      <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="absolute left-0 top-0">
        {wires.map((w, i) => (
          <path key={i} d={w.d} fill="none" stroke={w.color} strokeWidth={1.5} strokeDasharray={w.quiet ? "3 4" : undefined} opacity={w.quiet ? 0.45 : undefined} />
        ))}
      </svg>
      <Joint at={split} color="var(--foreground)" />
      {!mixed && <Joint at={merge} color="var(--foreground)" />}
      <SystemBlock role="source" body={source} x={0} top={top} width={bw} height={tall} onOpen={onOpen} />
      <SystemBlock role="aux" body={aux} x={auxX} top={top} width={bw} height={auxHeight} onOpen={onOpen} noInput={!!sends} absentText={l.absent} />
      <SystemBlock role="main" body={main.mix ? { ...main, mix: { ...main.mix, auxQuiet: dead } } : main} x={mainX} top={top} width={bw} height={tall} onOpen={onOpen} mixAccents={[source.accent, aux.accent]} />
      {sends && (
        <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute left-0 top-0">
          {sendWires.map((w, i) => (
            <path key={i} d={w.d} fill="none" stroke={aux.accent} strokeWidth={1.2} strokeDasharray={w.live ? undefined : "3 4"} opacity={w.live ? undefined : 0.45} />
          ))}
          {dots.map((d, i) => (
            <circle key={i} cx={d.at.x} cy={d.at.y} r={d.live ? 3 : 2.2} fill={aux.accent} opacity={d.live ? undefined : 0.5} />
          ))}
        </svg>
      )}
      {sends && sendsUnit && lanes.length > 0 && (
        <span className="absolute text-[10px] whitespace-nowrap" style={{ left: bw + 10, top: LANES_MARGIN - 8, color: fg(45) }}>{sendsUnit}</span>
      )}
      {tabs.map((t, i) => (
        <span
          key={i}
          data-slot="routing-system-port"
          aria-hidden="true"
          className="absolute box-border block size-2"
          style={{ left: t.at.x, top: t.at.y - 4, border: `1.2px solid ${aux.accent}`, background: t.pre ? CANVAS_BG : aux.accent, opacity: t.live ? 1 : 0.5 }}
        />
      ))}
      {dots.map((d, i) => (
        <span key={i} data-slot="routing-system-send" className="absolute text-[10px] font-bold whitespace-nowrap" style={{ left: d.at.x + 5, top: d.at.y - 15, color: aux.accent, opacity: d.live ? 1 : 0.5 }}>
          {d.text}
        </span>
      ))}
      {notes.map((n, i) => (
        <span key={i} className="absolute text-[8.5px] whitespace-nowrap" style={{ left: n.at.x, top: n.at.y, color: aux.accent, opacity: 0.6 }}>
          {n.text}
        </span>
      ))}
      {!sends && !aux.absent && <Label text={l.send} x={auxX - 40} y={auxY - 18} color={aux.accent} />}
      <Label text={aux.absent ? "" : l.return} x={auxX + bw + 12} y={auxY - 18} color={aux.accent} op={dead ? 0.6 : undefined} />
      <Label text={l.dry} x={width / 2 - 8} y={height - 26} />
    </Canvas>
  )
}

// ---------------------------------------------------------------------------------------------
// OrbitOverview — the same system as an orbit: main at the centre, the source on its orbit, the
// aux body orbiting the source.

export type OrbitOverviewProps = SystemProps & {
  /**
   * The sends between the source and the aux body, for the count on the send line ("3 sends"), and
   * dashed when none is live (or there is no aux body, or it is silent).
   */
  sends?: readonly RoutingSend[]
  /** The send line's words for the live and the kept sends ("3 sends"). */
  sendLabel?: (live: number, kept: number) => string
}

function OrbitNode({ role, body, at, onOpen }: { role: RoutingBodyRole; body: RoutingBody; at: Point; onOpen?: SystemProps["onOpen"] }) {
  const live = new Set(body.stages.flat())
  return (
    <button
      type="button"
      data-slot="orbit-overview-node"
      onClick={() => onOpen?.(role)}
      className="absolute box-border flex w-40 cursor-pointer flex-col gap-[5px] border px-[9px] py-1.5 text-left"
      style={{ left: at.x - 80, top: at.y - 24, background: RAISED_BG, borderColor: fg(16), borderStyle: body.absent ? "dashed" : "solid", color: "var(--foreground)", opacity: body.absent ? 0.6 : undefined }}
    >
      <span className="flex items-center gap-1.5">
        {body.icon && <span className="flex size-[15px] flex-none items-center justify-center [&>*]:size-[15px]" style={{ color: body.accent }}>{body.icon}</span>}
        <span className="text-[11.5px] font-bold">{body.label}</span>
        <span className="ml-auto text-[9.5px] whitespace-nowrap" style={{ color: fg(60) }}>{body.absent ? "" : routingSummary(body.stages, body.dimensions)}</span>
      </span>
      <span className="flex gap-1">
        {body.dimensions.map((dim, i) => {
          const on = !body.absent && live.has(i)
          return (
            <span
              key={i}
              data-on={on || undefined}
              className="box-border flex h-4 min-w-[22px] items-center justify-center px-1 text-[9.5px] font-bold"
              style={{ border: `1px ${on ? `solid ${body.accent}` : `dashed ${fg(30)}`}`, color: on ? "var(--foreground)" : fg(40) }}
            >
              {dim.label}
            </span>
          )
        })}
      </span>
    </button>
  )
}

/**
 * The system as an orbit, fitted to its box: the main body at the centre of the source's orbit,
 * the aux body on a small orbit around the source. Lines show the dry path, the send and the
 * return; each node shows the body's name, its wiring and which parts are on. Pressing a node
 * opens that body.
 */
export function OrbitOverview({ className, style, "aria-label": ariaLabel, source, aux, main, onOpen, labels, sends, sendLabel, width = 1000, height = 300 }: OrbitOverviewProps) {
  const l = { ...SYSTEM_LABELS, ...labels }
  const P: Record<RoutingBodyRole, Point> = {
    source: { x: width * 0.32, y: height * 0.64 },
    aux: { x: width * 0.32 + 170, y: height * 0.24 },
    main: { x: width * 0.7, y: height * 0.5 },
  }
  const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
  const mid = (a: Point, b: Point, dx: number, dy: number) => ({ x: (a.x + b.x) / 2 + dx, y: (a.y + b.y) / 2 + dy })
  const dry = mid(P.source, P.main, 0, 4)
  const send = mid(P.source, P.aux, -40, -6)
  const ret = mid(P.aux, P.main, 4, -18)
  const kept = sends?.length ?? 0
  const liveCount = sends?.filter((s) => s.live !== false).length ?? 0
  // No aux body, or no live send: the send is dashed; no aux body or nothing in it: the return is.
  const dead = !!aux.absent || !!aux.silent
  const sendQuiet = !!aux.absent || (!!sends && liveCount === 0)
  const sendText = sends && sendLabel ? sendLabel(liveCount, kept) : l.send
  return (
    <Canvas slot="orbit-overview" className={className} style={style} aria-label={ariaLabel} width={width} height={height}>
      <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="absolute left-0 top-0">
        <circle cx={P.main.x} cy={P.main.y} r={dist(P.main, P.source)} fill="none" stroke={fg(12)} strokeWidth={1} />
        <circle cx={P.source.x} cy={P.source.y} r={dist(P.source, P.aux)} fill="none" stroke={tint(aux.accent, 30)} strokeWidth={1} strokeDasharray="2 5" />
        <path d={line(P.source, P.main)} fill="none" stroke={source.accent} strokeWidth={1.5} />
        <path d={line(P.source, P.aux)} fill="none" stroke={aux.accent} strokeWidth={1} strokeDasharray={sendQuiet ? "2 4" : "4 4"} opacity={sendQuiet ? 0.45 : undefined} />
        <path d={line(P.aux, P.main)} fill="none" stroke={tint(aux.accent, 55)} strokeWidth={1} strokeDasharray={dead ? "3 4" : undefined} opacity={dead ? 0.6 : undefined} />
      </svg>
      <Label text={l.dry} x={dry.x} y={dry.y} color={fg(50)} />
      <Label text={sendText} x={send.x} y={send.y} color={aux.accent} op={sendQuiet ? 0.6 : undefined} />
      {!aux.absent && <Label text={aux.silent ? l.silentReturn : l.return} x={ret.x} y={ret.y} color={aux.accent} />}
      <OrbitNode role="source" body={source} at={P.source} onOpen={onOpen} />
      <OrbitNode role="aux" body={aux} at={P.aux} onOpen={onOpen} />
      <OrbitNode role="main" body={main} at={P.main} onOpen={onOpen} />
    </Canvas>
  )
}
