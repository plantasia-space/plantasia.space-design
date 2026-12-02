"use client"

import * as React from "react"
import { CircleDashed, Dices, Minus, Plus } from "lucide-react"
import { cn } from "../utils"
import { Icon } from "../icons/Icon"
import { type ArrowGateProps, isInteractive } from "../arrow/types"
import { Knob } from "../arrow/arrow-knob"
import { Multislider } from "../arrow/arrow-multislider"
import { Param } from "../arrow/arrow-param"
import { startWindowDrag, type StopDrag } from "../arrow/arrow-shared"
import { MODULE_ACCENT, moduleFg as fg } from "./module-tokens"

/** One lane of a step sequencer: a value per step, drawn as bars, looping over its own length. */
export type StepLane = {
  id: string
  label: string
  /** What the lane does, in a sentence: its tooltip (`data-hint` on the bars). */
  hint?: string
  /** One value per step (as many as the editor's steps). */
  values: readonly number[]
  min: number
  max: number
  step?: number
  /** "bipolar" fills from the middle (an octave up or down). */
  style?: "bar" | "bipolar"
  format?: (value: number) => string
  /**
   * Its own loop length in steps, or null while it follows the loop. A lane that is the loop itself
   * (`isLoop`) ignores it: its chip is the loop's length.
   */
  length: number | null
  isLoop?: boolean
  /** The step it plays now, or null. */
  playhead?: number | null
  onValueChange?: (values: number[], index: number) => void
  onValueCommit?: (values: number[], index: number) => void
  /**
   * A length of its own from its chip (live while it is dragged, `commit` once when it ends), or
   * null to follow the loop again (its loop icon).
   */
  onLengthChange?: (length: number | null, commit: boolean) => void
  /** A tap on its chip asks for the length (a phone's on-screen keypad) instead of typing in place. */
  onRequestLength?: () => void
  /** Its dice: new values for every step, drawn by the caller. No dice without it. */
  onRandomize?: () => void
  /** Its − / +: every step one `step` down (−1) or up (+1), by the caller. No buttons without it. */
  onShift?: (direction: -1 | 1) => void
  /** Its Euclid button: the rhythm set above the lanes written into this lane, by the caller. No button without it. */
  onEuclid?: () => void
}

export type StepLanesProps = {
  className?: string
  /** Steps stored (32): every lane has this many values. */
  steps: number
  /** The loop: `length` steps from `start` (0-based), wrapping past the last. */
  loop: { start: number; length: number }
  /** Live while the ruler is dragged; `onLoopCommit` once on release. */
  onLoopChange?: (loop: { start: number; length: number }) => void
  onLoopCommit?: (loop: { start: number; length: number }) => void
  /** Each step plays (true) or rests. */
  on: readonly boolean[]
  onOnChange?: (index: number, on: boolean) => void
  /** The On row's dice: which steps play, drawn by the caller. No dice without it. */
  onRandomizeOn?: () => void
  /** The step whose On cell is outlined (it is sounding), or null. */
  playing?: number | null
  lanes: readonly StepLane[]
  /** A phone: one lane at a time behind tabs, taller. */
  device?: "desktop" | "phone"
  /** The loop icon each lane's follow button wears (an icon in the shared set). */
  loopIcon?: string
  /** Under the lanes, across the width: the sequencer's own parameters. */
  footer?: React.ReactNode
  /**
   * The loop always starts at step 1 (an arpeggiator's grid): a press or a drag on the ruler sets
   * its length, to the step under it.
   */
  anchored?: boolean
  /** Each lane's own length beside it (default). Off, the lanes all follow the loop and take the width. */
  lengths?: boolean
  /** Rows of on / off cells under the lanes (a chord per step), each with its label. */
  toggles?: readonly StepToggleRow[]
  /** The ruler's label (default "Loop"). */
  loopLabel?: string
  /** The width of the column right of the steps, px (it holds lengths and tools): set it to line up with a host's column. */
  sideWidth?: number
  /** On a phone, the lane's bars' height, px (default 150): lower it when other controls share the screen. */
  laneHeight?: number
  /**
   * Euclid: a rhythm set once, on a line of its own above the lanes (never among them), then written
   * into any row by that row's Euclid button, beside its dice. No Euclid without it.
   */
  euclid?: StepEuclid
  /** The On row's Euclid button: the rhythm written into which steps play, by the caller. No button without it. */
  onEuclidOn?: () => void
  /** Above the ruler, across the width: what the host puts over the lanes (a mode switch, its patterns). */
  header?: React.ReactNode
  /** At the header line's right end, after Euclid: the module's power (ModulePowerButton). Desktop only. */
  headerEnd?: React.ReactNode
  /** In place of the ruler and the lanes: another view of the same sequencer (its patterns as pads). The footer stays. */
  body?: React.ReactNode
} & ArrowGateProps

/**
 * A sequencer's Euclid: `hits` onsets spread as evenly as they go over a row's loop, turned later by
 * `rotate`. It is a tool like the dice: each row's Euclid button writes the rhythm into that row. On
 * the On row it can also play live: while `on`, `row` plays in place of the stored row, which stays as
 * it is (drawn dimmed) until its button writes the rhythm into it. Mutate nudges the written On row,
 * and rests while Euclid plays.
 */
export type StepEuclid = {
  on: boolean
  /** What it plays, a cell per step. */
  row: readonly boolean[]
  hits: number
  rotate: number
  /** How far Mutate nudges, 0 … 100 %. */
  mutate: number
  onToggle?: (on: boolean) => void
  /** Live while a number is dragged; `commit` once when it ends. */
  onHitsChange?: (hits: number, commit: boolean) => void
  onRotateChange?: (rotate: number, commit: boolean) => void
  onMutateChange?: (mutate: number, commit: boolean) => void
  onMutate?: () => void
  /** Take the last Euclid write or Mutate back. Dimmed without `canUndo`. */
  onUndo?: () => void
  canUndo?: boolean
  /** A tap on a number asks for it (a phone's on-screen keypad) instead of typing in place. */
  onRequest?: Partial<Record<"hits" | "rotate" | "mutate", () => void>>
}

/** A row of on / off cells, one per step, under a sequencer's lanes. */
export type StepToggleRow = {
  id: string
  label: string
  values: readonly boolean[]
  /** A cell's name, for its button: "plays every note" / "plays one note". */
  describe?: (index: number, on: boolean) => string
  /** What the cell shows while on (an icon); empty by default. */
  face?: React.ReactNode
  onChange?: (index: number, on: boolean) => void
  /** Its dice: which cells are on, drawn by the caller. No dice without it. */
  onRandomize?: () => void
}

const LANE_COLORS = `${MODULE_ACCENT};${fg(6)};${MODULE_ACCENT};var(--foreground)`
const mod = (a: number, n: number) => ((a % n) + n) % n
const DICE = <Dices width={16} height={16} strokeWidth={1.3} />
/** Euclid's small knobs: accent fill, track, disc, pointer, marks, rim. */
const EUCLID_KNOB = `${MODULE_ACCENT};${fg(22)};${fg(8)};${MODULE_ACCENT};${fg(25)};${fg(60)}`

/**
 * A step sequencer's editor: a loop ruler, a row of On cells, then its lanes as Multisliders, each
 * with its own length beside it (a Param chip and a loop icon, lit while it follows the loop). Drag
 * the ruler's ends to set the loop's start or end, its middle to move it, an empty stretch to draw
 * a new one. A lane with `onShift` gets − / + (every step one down or up)
 * and one with `onRandomize` a dice, beside its loop icon. On a phone one lane shows at a time, picked from tabs.
 */
export function StepLanes({
  className,
  steps,
  loop,
  onLoopChange,
  onLoopCommit,
  on,
  onOnChange,
  onRandomizeOn,
  playing = null,
  lanes,
  device = "desktop",
  loopIcon = "module-loop",
  footer,
  anchored = false,
  lengths = true,
  toggles = [],
  loopLabel = "Loop",
  sideWidth,
  laneHeight = 150,
  euclid,
  onEuclidOn,
  header,
  headerEnd,
  body,
  readOnly = false,
  disabled = false,
  locked = false,
}: StepLanesProps) {
  const interactive = isInteractive({ readOnly, disabled, locked })
  const phone = device === "phone"
  const [picked, setPicked] = React.useState(lanes[0]?.id)
  const shown = phone ? lanes.filter(l => l.id === (lanes.some(x => x.id === picked) ? picked : lanes[0]?.id)) : lanes
  const inLoop = (i: number) => mod(i - loop.start, steps) < loop.length
  const live = !!euclid?.on
  const ruler = (
    <LoopRuler steps={steps} loop={loop} height={phone ? 22 : 26} interactive={interactive} anchored={anchored} onChange={onLoopChange} onCommit={onLoopCommit} />
  )
  const onRow = (
    <div data-slot="step-lanes-on" className="flex gap-0.5" style={{ height: phone ? 16 : 18, opacity: live ? 0.4 : 1 }}>
      {on.map((isOn, i) => (
        <button
          key={i}
          type="button"
          aria-pressed={isOn}
          aria-label={`Step ${i + 1} ${isOn ? "plays" : "rests"}`}
          disabled={!interactive || !onOnChange}
          onClick={() => onOnChange?.(i, !isOn)}
          className="min-w-0 flex-1 cursor-pointer border p-0 disabled:cursor-default"
          style={{
            opacity: inLoop(i) ? 1 : 0.3,
            borderColor: playing === i ? "var(--foreground)" : fg(30),
            background: isOn ? MODULE_ACCENT : "transparent",
          }}
        />
      ))}
    </div>
  )
  /** A word button of the Euclid rows: lit while on, dimmed while it rests. */
  const word = (label: string, o: { on?: boolean; rest?: boolean; height?: number; title?: string; press?: () => void }) => (
    <button
      type="button"
      aria-pressed={o.on === undefined ? undefined : o.on}
      data-hint={o.title}
      disabled={!interactive || o.rest || !o.press}
      onClick={o.press}
      className="flex flex-none cursor-pointer items-center justify-center border-0 px-2.5 text-[12px] whitespace-nowrap disabled:cursor-default"
      style={{ height: o.height ?? 24, background: o.on ? MODULE_ACCENT : fg(14), color: o.on ? "var(--background)" : "var(--foreground)", opacity: o.rest ? 0.4 : 1 }}
    >
      {label}
    </button>
  )
  const euclidRow = euclid && (
    <div data-slot="step-lanes-euclid" aria-label="Euclid plays" className="flex gap-0.5" style={{ height: phone ? 16 : 18 }}>
      {Array.from({ length: steps }, (_, i) => (
        <span key={i} className="box-border min-w-0 flex-1 border" style={{ opacity: inLoop(i) ? 1 : 0.3, borderColor: playing === i ? "var(--foreground)" : fg(30), background: euclid.row[i] ? MODULE_ACCENT : "transparent" }} />
      ))}
    </div>
  )
  const euclidCount = euclid ? `${euclid.row.filter((isOn, i) => isOn && inLoop(i)).length} of ${loop.length}` : ""
  /** One of Euclid's numbers: its caption, a small knob (when it has one), and the value as a chip. */
  const number = (id: "hits" | "rotate" | "mutate", label: string, value: number, min: number, max: number, change?: (value: number, commit: boolean) => void, format?: (value: number) => string) => (
    <span className="flex flex-none items-center gap-1 text-[11px]" style={{ color: fg(55) }}>
      {label}
      {id !== "mutate" && (
        <Knob
          value={value}
          min={min}
          max={max}
          step={1}
          precision={0}
          origin="start"
          steps
          rose={false}
          colors={EUCLID_KNOB}
          aria-label={`Euclid ${label}`}
          className="size-7"
          onValueChange={v => change?.(Math.round(v), false)}
          onValueCommit={v => change?.(Math.round(v), true)}
          readOnly={readOnly || !change}
          disabled={disabled}
          locked={locked}
        />
      )}
      <Param
        variant="chip"
        aria-label={id === "mutate" ? "Mutate amount" : `Euclid ${label}, typed`}
        value={value}
        min={min}
        max={max}
        step={1}
        precision={0}
        format={format}
        commitIfUnchanged
        onValueChange={v => change?.(Math.round(v), false)}
        onValueCommit={v => change?.(Math.round(v), true)}
        onRequestEdit={euclid?.onRequest?.[id]}
        readOnly={readOnly || !change}
        disabled={disabled}
        locked={locked}
        style={{ width: id === "mutate" ? 52 : 36 }}
      />
    </span>
  )
  /** Euclid's own line, above the lanes: its settings, set once; the rows' buttons write them. */
  const euclidBar = euclid && (
    <div data-slot="step-lanes-euclid-bar" role="group" aria-label="Euclid" className={cn("flex flex-wrap items-center", phone ? "gap-2" : "ml-auto flex-none gap-2.5")}>
      {word(live ? "Euclid on" : "Euclid", {
        on: live,
        height: phone ? 32 : 24,
        title: live ? "Euclid plays in place of the On row · tap to turn it off" : "Play the rhythm live in place of the On row",
        press: euclid.onToggle && (() => euclid.onToggle?.(!live)),
      })}
      {number("hits", "Hits", Math.min(euclid.hits, steps), 0, steps, euclid.onHitsChange)}
      {number("rotate", "Rotate", euclid.rotate, 0, steps - 1, euclid.onRotateChange)}
      <span aria-hidden="true" className="h-5 w-px flex-none" style={{ background: fg(16) }} />
      {number("mutate", "Mutate", euclid.mutate, 0, 100, euclid.onMutateChange, v => `${Math.round(v)} %`)}
      {word("Mutate", { rest: live, height: phone ? 32 : 24, title: live ? "Mutate rests while Euclid plays" : "Nudge which steps of the On row play", press: euclid.onMutate })}
      {word("Undo", { rest: !euclid.canUndo, height: phone ? 32 : 24, title: "Take the last Euclid write or Mutate back", press: euclid.onUndo })}
    </div>
  )
  const toggleRow = (row: StepToggleRow) => (
    <div key={row.id} data-slot="step-lanes-toggles" className="flex gap-0.5" style={{ height: phone ? 18 : 20 }}>
      {row.values.map((isOn, i) => (
        <button
          key={i}
          type="button"
          aria-pressed={isOn}
          aria-label={row.describe?.(i, isOn) ?? `Step ${i + 1} ${row.label} ${isOn ? "on" : "off"}`}
          disabled={!interactive || !row.onChange}
          onClick={() => row.onChange?.(i, !isOn)}
          className="flex min-w-0 flex-1 cursor-pointer items-center justify-center border p-0 disabled:cursor-default"
          style={{
            opacity: inLoop(i) ? 1 : 0.3,
            borderColor: isOn ? MODULE_ACCENT : fg(16),
            background: isOn ? MODULE_ACCENT : "transparent",
            color: isOn ? "var(--background)" : fg(30),
          }}
        >
          {isOn && row.face}
        </button>
      ))}
    </div>
  )
  const laneBars = (lane: StepLane) => {
    const length = lane.isLoop ? loop.length : lane.length ?? loop.length
    return (
      <Multislider
        aria-label={lane.label}
        data-hint={lane.hint}
        value={[...lane.values]}
        min={lane.min}
        max={lane.max}
        step={lane.step}
        style={lane.style}
        format={lane.format}
        playhead={lane.playhead ?? null}
        loop={{ start: loop.start, length }}
        colors={LANE_COLORS}
        onValueChange={lane.onValueChange}
        onValueCommit={lane.onValueCommit}
        readOnly={readOnly}
        disabled={disabled}
        locked={locked}
        // The lane's height, not the control's default.
        className="h-full min-w-0"
      />
    )
  }
  /** One of a lane's tools (− / + / dice): an icon button, `size` px square. */
  const tool = (label: string, onPress: () => void, icon: React.ReactNode, size: number) => (
    <button
      type="button"
      aria-label={label}
      data-hint={label}
      disabled={!interactive}
      onClick={onPress}
      className="flex flex-none cursor-pointer items-center justify-center border-0 bg-transparent p-0 disabled:cursor-default"
      style={{ width: size, height: 22, color: fg(60) }}
    >
      {icon}
    </button>
  )
  /** A row's Euclid button: the rhythm above written into it. */
  const euclidTool = (label: string, press?: () => void, lane = false) => euclid && press && tool(`Euclid: write the rhythm into ${label}${lane ? " · again for the next shape" : ""}`, press, <CircleDashed width={14} height={14} strokeWidth={1.5} />, 22)
  /** A row's − and +. */
  const shiftTools = (down: string, up: string, shift: (by: -1 | 1) => void): [React.ReactNode, React.ReactNode] => [
    tool(down, () => shift(-1), <Minus width={12} height={12} strokeWidth={1.5} />, 16),
    tool(up, () => shift(1), <Plus width={12} height={12} strokeWidth={1.5} />, 16),
  ]
  // The third column: every row's tools in the same places (− · + · dice · Euclid · loop · steps), a
  // place left empty where a row has no such tool.
  const euclids = !!euclid && (!!onEuclidOn || lanes.some(l => l.onEuclid))
  const hasShift = lanes.some(l => l.onShift)
  const hasDice = lanes.some(l => l.onRandomize) || !!onRandomizeOn || toggles.some(r => r.onRandomize)
  const places = [hasShift && 16, hasShift && 16, hasDice && 22, euclids && 22, lengths && 22, lengths && 44].filter((w): w is number => !!w)
  const side = sideWidth ?? places.reduce((sum, w) => sum + w, 0) + 4 * Math.max(0, places.length - 1)
  type SideTools = { shift?: [React.ReactNode, React.ReactNode]; dice?: React.ReactNode; euclid?: React.ReactNode; loop?: React.ReactNode; count?: React.ReactNode }
  const sideOf = (t: SideTools) => (
    <span data-slot="step-lanes-side" className="grid items-center gap-x-1" style={{ gridTemplateColumns: places.map(w => `${w}px`).join(" ") }}>
      {hasShift && (t.shift?.[0] || <span />)}
      {hasShift && (t.shift?.[1] || <span />)}
      {hasDice && (t.dice || <span />)}
      {euclids && (t.euclid || <span />)}
      {lengths && (t.loop || <span />)}
      {lengths && (t.count || <span />)}
    </span>
  )
  /** The loop mark of a row's steps: lit while the row follows the loop; a tap on a row of its own length follows it again. */
  const loopMark = (title: string, follows: boolean, press?: () => void) => (
    <button
      type="button"
      aria-pressed={follows}
      aria-label={title}
      data-hint={title}
      disabled={!interactive || follows || !press}
      onClick={press}
      className="flex size-[22px] flex-none items-center justify-center border-0 bg-transparent p-0 disabled:cursor-default"
      style={{ color: follows ? MODULE_ACCENT : fg(35), cursor: follows ? "default" : "pointer" }}
    >
      <Icon name={loopIcon} style={{ width: 18, height: 12 }} />
    </button>
  )
  /** The loop mark and steps of a row that is the loop's own (On, Euclid): shown where the lanes show theirs, never edited here. */
  const loopOwn = (label: string): SideTools => ({
    loop: (
      <span data-hint={`${label} follows the loop`} className="flex size-[22px] flex-none items-center justify-center" style={{ color: MODULE_ACCENT }}>
        <Icon name={loopIcon} style={{ width: 18, height: 12 }} />
      </span>
    ),
    count: <Param variant="chip" aria-label={`${label} steps`} value={loop.length} min={1} max={steps} step={1} precision={0} readOnly style={{ width: 44, opacity: 0.55 }} />,
  })
  const toolsOf = (lane: StepLane): SideTools => ({
    shift: lane.onShift && shiftTools(`${lane.label}: every step one down`, `${lane.label}: every step one up`, by => lane.onShift?.(by)),
    dice: lane.onRandomize && tool(`Randomize ${lane.label}`, lane.onRandomize, DICE, 22),
    euclid: euclidTool(lane.label, lane.onEuclid, true),
  })
  const lengthOf = (lane: StepLane): SideTools => {
    const follows = lane.isLoop || lane.length === null
    const title = lane.isLoop
      ? `${lane.label} is the loop: its steps are the loop's length`
      : follows
        ? `${lane.label} follows the loop · change its steps to give it its own length`
        : `${lane.label} has its own length · tap to follow the loop again`
    return {
      ...toolsOf(lane),
      loop: loopMark(title, follows, lane.onLengthChange && (() => lane.onLengthChange?.(null, true))),
      count: (
        <Param
          variant="chip"
          aria-label={`${lane.label} steps`}
          value={lane.isLoop ? loop.length : lane.length ?? loop.length}
          min={1}
          max={steps}
          step={1}
          precision={0}
          commitIfUnchanged
          onValueChange={value => lane.onLengthChange?.(Math.round(value), false)}
          onValueCommit={value => lane.onLengthChange?.(Math.round(value), true)}
          onRequestEdit={lane.onRequestLength}
          readOnly={readOnly}
          disabled={disabled}
          locked={locked}
          style={{ width: 44, opacity: follows && !lane.isLoop ? 0.55 : 1 }}
        />
      ),
    }
  }
  const sideOfLane = (lane: StepLane) => sideOf(lengths ? lengthOf(lane) : toolsOf(lane))
  const onTools: SideTools = {
    dice: onRandomizeOn && tool("Randomize On", onRandomizeOn, DICE, 22),
    euclid: euclidTool("On", onEuclidOn),
    ...loopOwn("On"),
  }
  /** Euclid's own row: − and + are a hit fewer and a hit more. */
  const euclidTools: SideTools = euclid ? {
    shift: euclid.onHitsChange && shiftTools("Euclid: a hit fewer", "Euclid: a hit more", by => euclid.onHitsChange?.(Math.max(0, Math.min(loop.length, euclid.hits + by)), true)),
    ...loopOwn("Euclid"),
  } : {}

  return (
    <div data-slot="step-lanes" data-device={device} className={cn("flex w-full flex-col gap-1.5 font-sans text-foreground", className)}>
      {(header || (headerEnd && !phone) || (euclidBar && body === undefined)) && (
        <div data-slot="step-lanes-header" className={cn("flex gap-x-4 gap-y-1.5", phone ? "flex-col px-2.5" : "flex-wrap items-center")}>
          {/* At its content's width on desktop: when the Euclid bar doesn't fit beside it, the bar wraps
              under it, never over it. */}
          {header && <div className={cn("flex flex-col gap-1.5", phone ? "min-w-0" : "flex-1")}>{header}</div>}
          {body === undefined && euclidBar}
          {headerEnd && !phone && <div data-slot="step-lanes-header-end" className="ml-auto flex flex-none items-center">{headerEnd}</div>}
        </div>
      )}
      {body !== undefined ? (
        <div data-slot="step-lanes-body" className={cn("min-w-0", phone && "px-2.5")}>{body}</div>
      ) : phone ? (
        <div className="flex flex-col gap-1.5 px-2.5">
          {ruler}
          <div className="flex items-center gap-2">
            <div role="tablist" className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto [scrollbar-width:none]">
              {lanes.map(lane => {
                const selected = lane.id === shown[0]?.id
                return (
                  <button
                    key={lane.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setPicked(lane.id)}
                    className="flex-none cursor-pointer border-0 border-b bg-transparent px-2 py-1 text-[11px] whitespace-nowrap"
                    style={{ color: selected ? "var(--foreground)" : fg(60), borderColor: selected ? "var(--foreground)" : "transparent" }}
                  >
                    {lane.label}
                  </button>
                )
              })}
            </div>
            {shown[0] && (lengths ? (
              <span className="flex flex-none items-center gap-1">
                <span className="text-[10px]" style={{ color: fg(55) }}>Steps</span>
                {sideOfLane(shown[0])}
              </span>
            ) : <span className="flex flex-none items-center gap-1">{sideOfLane(shown[0])}</span>)}
          </div>
          {onRandomizeOn || (euclid && onEuclidOn) ? (
            <div className="flex items-center gap-1">
              <div className="min-w-0 flex-1">{onRow}</div>
              {onRandomizeOn && tool("Randomize On", onRandomizeOn, DICE, 22)}
              {euclidTool("On", onEuclidOn)}
            </div>
          ) : onRow}
          {live && (
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">{euclidRow}</div>
              <span className="flex-none text-[10px] tabular-nums" style={{ color: fg(55) }}>{euclidCount}</span>
            </div>
          )}
          {shown[0] && <div style={{ height: laneHeight }} className="flex">{laneBars(shown[0])}</div>}
          {toggles.map(row => row.onRandomize ? (
            <div key={row.id} className="flex items-center gap-1">
              <div className="min-w-0 flex-1">{toggleRow(row)}</div>
              {tool(`Randomize ${row.label}`, row.onRandomize, DICE, 22)}
            </div>
          ) : toggleRow(row))}
        </div>
      ) : (
        <div className="grid items-center gap-x-2.5 gap-y-1 leading-tight" style={{ gridTemplateColumns: `56px minmax(0,1fr) ${side}px` }}>
          {/* The names' column as narrow as "Velocity", so the lanes keep the width (a longer name wraps). */}
          <span className="text-[11px]" style={{ color: fg(55) }}>{loopLabel}</span>
          {ruler}
          {lengths ? <span className="text-right text-[11px]" style={{ color: fg(55) }}>Steps</span> : <span />}
          {live ? <span className="text-[11px]" style={{ color: fg(55) }}>On, stored</span> : <span className="text-[11px] font-bold">On</span>}
          {onRow}
          {sideOf(onTools)}
          {live && (
            <>
              <span className="text-[11px] font-bold">Euclid plays</span>
              {euclidRow}
              {sideOf(euclidTools)}
            </>
          )}
          {lanes.map(lane => (
            <React.Fragment key={lane.id}>
              <span className="text-[11px] font-bold">{lane.label}</span>
              <div style={{ height: 40 }} className="flex">{laneBars(lane)}</div>
              {sideOfLane(lane)}
            </React.Fragment>
          ))}
          {toggles.map(row => (
            <React.Fragment key={row.id}>
              <span className="text-[11px] font-bold">{row.label}</span>
              {toggleRow(row)}
              {sideOf({ dice: row.onRandomize && tool(`Randomize ${row.label}`, row.onRandomize, DICE, 22) })}
            </React.Fragment>
          ))}
        </div>
      )}
      {footer && (
        <div
          data-slot="step-lanes-footer"
          className={cn("flex items-start border-t", phone ? "gap-3.5 overflow-x-auto px-3 pt-2 pb-1 [scrollbar-width:none]" : "justify-center gap-[26px] pt-2.5 pb-1")}
          style={{ borderColor: fg(12) }}
        >
          {footer}
        </div>
      )}
    </div>
  )
}

/**
 * The loop over the steps: a tick per step, numbered every fourth, and the loop as a band along the
 * bottom (in two parts when it wraps). Drag an end to move it, the band to slide the loop, an empty
 * stretch to draw a new one.
 */
function LoopRuler({
  steps,
  loop,
  height,
  interactive,
  onChange,
  onCommit,
  anchored = false,
}: {
  steps: number
  loop: { start: number; length: number }
  height: number
  interactive: boolean
  anchored?: boolean
  onChange?: (loop: { start: number; length: number }) => void
  onCommit?: (loop: { start: number; length: number }) => void
}) {
  const stop = React.useRef<StopDrag | null>(null)
  React.useEffect(() => () => stop.current?.(), [])
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || (!onChange && !onCommit)) return
    const box = event.currentTarget.getBoundingClientRect()
    const at = (x: number) => Math.max(0, Math.min(steps - 1, Math.floor(((x - box.left) / box.width) * steps)))
    const { start, length } = loop
    const k0 = at(event.clientX)
    const rel = mod(k0 - start, steps)
    // Anchored, the loop starts at step 1 and the pointer sets its last step.
    const mode = anchored ? "length" : rel >= length ? "draw" : rel === 0 && length > 1 ? "start" : rel === length - 1 ? "end" : "move"
    let last = loop
    // An end moves by how far the pointer moved, and never past the other end: the loop never wraps
    // round because a handle was dragged too far.
    const end = start + length - 1
    const apply = (x: number) => {
      const k = at(x)
      const moved = k - k0
      const next = mode === "length" ? { start: 0, length: k + 1 }
        : mode === "move" ? { start: mod(start + moved, steps), length }
        : mode === "end" ? { start, length: Math.max(1, Math.min(steps, length + moved)) }
        : mode === "start" ? (() => {
          const from = Math.min(end, Math.max(end - steps + 1, start + moved))
          return { start: mod(from, steps), length: end - from + 1 }
        })()
        : { start: Math.min(k0, k), length: Math.abs(k - k0) + 1 }
      if (next.start === last.start && next.length === last.length) return
      last = next
      onChange?.(next)
    }
    event.preventDefault()
    if (mode === "draw" || mode === "length") apply(event.clientX)
    stop.current?.()
    stop.current = startWindowDrag(
      e => apply(e.clientX),
      () => {
        stop.current = null
        if (last.start !== loop.start || last.length !== loop.length) onCommit?.(last)
      },
      event.pointerId,
    )
  }
  const band = (from: number, n: number) => (
    <span
      key={from}
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0"
      style={{ height: 5, left: `${(from / steps) * 100}%`, width: `${(n / steps) * 100}%`, background: MODULE_ACCENT }}
    />
  )
  return (
    <div
      data-slot="step-lanes-ruler"
      role="group"
      aria-label={`Loop: step ${loop.start + 1}, ${loop.length} steps`}
      className="relative flex touch-none select-none border-b"
      style={{ height, borderColor: fg(14), cursor: interactive ? "ew-resize" : undefined }}
      onPointerDown={onPointerDown}
    >
      {Array.from({ length: steps }, (_, i) => (
        <span
          key={i}
          className="box-border min-w-0 flex-1 border-l pl-0.5 tabular-nums"
          style={{
            fontSize: height > 22 ? 10 : 9,
            lineHeight: `${height}px`,
            borderColor: fg(i % 4 === 0 ? 22 : 8),
            color: fg(mod(i - loop.start, steps) < loop.length ? 80 : 35),
          }}
        >
          {i % 4 === 0 ? i + 1 : ""}
        </span>
      ))}
      {loop.start + loop.length <= steps ? band(loop.start, loop.length) : [band(loop.start, steps - loop.start), band(0, loop.start + loop.length - steps)]}
    </div>
  )
}
