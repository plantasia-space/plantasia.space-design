"use client"

import * as React from "react"
import { cn } from "../utils"
import { type ArrowGateProps } from "../arrow/types"
import { Param } from "../arrow/arrow-param"
import { Slider } from "../arrow/arrow-slider"
import { ArrowRange } from "../arrow/arrow-range"
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "../dropdown-menu"
import { MODULE_ACCENT as ACCENT, MODULE_COMPACT_PARAM as COMPACT_PARAM, moduleFg as fg } from "./module-tokens"
import { drivenNote } from "./driven-hint"
import { ModuleControlOverlay as Overlaid, ModuleGlyph, isModuleGlyph, type ModuleGlyphName } from "./module-glyph"
import type { ModulePanelControl, ModulePanelModes, ModulePanelOption, ModulePanelProps } from "./module-panel"

// ── Rows ─────────────────────────────────────────────────────────────────────

/**
 * One column of a ModuleRows table: its caption over the cells, and their width. `fill` makes every
 * number box in it exactly the column's width, the number centred, so a column of one-, two- and
 * three-digit values reads as equal cells (a matrix). Without it a box sizes to its text.
 */
export type ModuleRowsColumn = {
  caption: string
  /** px (default 48). */
  width?: number
  fill?: boolean
  /**
   * A glyph over the caption (a matrix's source: the same glyph its tab shows): a module glyph's
   * name, or a drawn icon about 13 px. When any column has one, every caption sits under a glyph's
   * place, so the captions stay on one line.
   */
  icon?: ModuleGlyphName | React.ReactNode
}

/**
 * One cell: a parameter drawn as a number box (`box`) or a slider with its number after it
 * (`slider`), a choice drawn as a glyph menu (`menu`: glyph and chevron, the list shows glyph and
 * name) or as a glyph button that steps to the next option (`cycle`), nothing (`none`, "—": the
 * row has no such parameter), or a modulation amount (`amount`, a matrix's cell: a dot at 0,
 * otherwise its value over a hairline track with an arrow from the middle pointing the way the
 * amount goes; dragged left or right, Shift finer, double-click resets, the arrow keys step it), or
 * a range (`range`: two parameters, its low and high, as a number box at each end of the axis
 * mappings' range slider in its two-point form; either box or arrow moves its end, the bar both; log
 * when its low control is; `live`, where the value it drives stands now, a tick with `liveText` over it).
 */
export type ModuleRowsCell =
  | { kind: "none" }
  | { kind: "range"; low: ModulePanelControl; high: ModulePanelControl; live?: number | null; liveText?: string }
  | { kind: "box" | "slider" | "amount"; control: ModulePanelControl }
  | { kind: "menu" | "cycle"; modes: ModulePanelModes }

/**
 * One row: its label, its Off / On switch (`enable`, an `enable` set with "off" and "on"), drawn as
 * a hexagon filled in the accent while on; a row without one is always on (its hexagon dim and
 * fixed). A row switched off dims its cells and keeps their values.
 */
export type ModuleRowsRow = {
  label: string
  enable?: ModulePanelModes
  cells: readonly ModuleRowsCell[]
  /**
   * Where the row's own control stands, 0 … 1 of its travel (a matrix's target: the knob the amounts
   * add to): a quiet fill behind a word label, that far across it. No edge and no accent, so the
   * label reads first. A row without a control of its own leaves it out.
   */
  fill?: number
}

/** Like items as a table, every row in view: a header of captions, then one row each. */
export type ModuleRowsTable = {
  columns: readonly ModuleRowsColumn[]
  rows: readonly ModuleRowsRow[]
  /**
   * Room between the rows, px (default 2). A range [min, max] grows with the drawer: min in the
   * smallest (240 px), a pixel more for every 6 px of drawer above it, up to max. So a short table
   * fills its group's height in a taller drawer instead of floating in it.
   */
  rowGap?: number | readonly [number, number]
  /**
   * The rows' labels as words, left-aligned in a column this wide (px; default a 14 px letter, centred).
   * With it, a row with no switch draws no hexagon (a grid's targets).
   */
  labelWidth?: number
  /** Each row's height, px (default 26); its cells are 4 px shorter, at most 22. */
  rowHeight?: number
  /** Space between the cells, px (default 6). */
  cellGap?: number
  /**
   * Rows that don't fit the room the group leaves scroll under the column captions, which stay
   * (a ten-row grid in the smallest drawer).
   */
  scroll?: boolean
}

export type ModuleRowsProps = {
  table: ModuleRowsTable
  accent?: string
  /** A voice plays: a structural cell or switch locks until it stops. */
  playing?: boolean
  /** Drawn over a cell's control (a map badge), as ModulePanel's. */
  controlOverlay?: ModulePanelProps["controlOverlay"]
  /** Drawn over a row's switch or a menu cell, as ModulePanel's. */
  switchOverlay?: ModulePanelProps["switchOverlay"]
  onControlMenu?: ModulePanelProps["onControlMenu"]
  className?: string
  /** The drawer's height over its smallest (240 px): what a `rowGap` range grows with. */
  room?: number
} & ArrowGateProps

const HEXAGON = "M13 1.5L22.5 7V17L13 22.5L3.5 17V7Z"
/** The hexagon's place and the label's, before the first cell (with the gaps between them). */
const SWITCH_WIDTH = 22
const LABEL_WIDTH = 14
const GAP = 6
const CELL_HEIGHT = 22
const ROW_HEIGHT = 26
const DEFAULT_COLUMN = 48
const DEFAULT_ROW_GAP = 2
/**
 * A range cell's two number boxes, px: one fixed width that holds four characters ("2.75", "C#4",
 * "1/16", "127"), so a value gaining or losing a digit never resizes the slider between them.
 */
const RANGE_BOX = 34
/** How far a label's fill reaches left of its text, px. */
const FILL_LEAD = 4

/** The room between a table's rows, px, in a drawer `room` px taller than the smallest. */
export function moduleRowsGap(table: ModuleRowsTable, room = 0): number {
  const gap = table.rowGap ?? DEFAULT_ROW_GAP
  if (typeof gap === "number") return gap
  const [min, max] = gap
  return Math.min(max, min + Math.floor(Math.max(0, room) / 6))
}

/** Every control of a table, for a folded group's axis tags. */
export function moduleRowsControls(table: ModuleRowsTable): ModulePanelControl[] {
  return table.rows.flatMap(row => row.cells.flatMap(cell => (cell.kind === "box" || cell.kind === "slider" || cell.kind === "amount" ? [cell.control]
    : cell.kind === "range" ? [cell.low, cell.high] : [])))
}

/** Every choice of a table (the rows' switches, the menus), for a folded group and the host. */
export function moduleRowsModes(table: ModuleRowsTable): ModulePanelModes[] {
  return table.rows.flatMap(row => [
    ...(row.enable ? [row.enable] : []),
    ...row.cells.flatMap(cell => (cell.kind === "menu" || cell.kind === "cycle" ? [cell.modes] : [])),
  ])
}

/** The lead before the first cell: the switch, a gap and the label, or the label alone when no row has a switch beside a word label. */
const leadOf = (table: ModuleRowsTable, gap: number) =>
  table.labelWidth && !table.rows.some(row => row.enable) ? table.labelWidth : SWITCH_WIDTH + gap + (table.labelWidth ?? LABEL_WIDTH)

/** The table's width, px: the switch and label, then each column with the gaps between. */
export function moduleRowsWidth(table: ModuleRowsTable): number {
  const gap = table.cellGap ?? GAP
  return leadOf(table, gap) + table.columns.reduce((sum, c) => sum + gap + (c.width ?? DEFAULT_COLUMN), 0)
}

/** An option's name in a list: its own, or its label's last part ("Wave · Half" → "Half"). */
const nameOf = (option: ModulePanelOption) => option.name ?? option.label.split(" · ").pop() ?? option.label
const glyphOf = (option: ModulePanelOption | undefined, width = 18, height = 12) =>
  !option ? null : isModuleGlyph(option.icon) ? <ModuleGlyph name={option.icon} width={width} height={height} style={{ width, height, color: "inherit" }} /> : option.icon ?? <span className="text-[10.5px] font-bold">{option.text ?? nameOf(option)}</span>
const heldSet = (set: ModulePanelModes, playing: boolean) => (playing && !!set.structural) || !!set.lockedBy || !!set.locked

/**
 * Like items in a table, every row in view (an FM synth's operators): a header row of column
 * captions, then per row its on/off hexagon (the band strip's), its label and one cell per column.
 * Every cell is an ordinary parameter of the module (its own default, axis tag and map badge), so
 * a table is a group's controls laid out as rows. Pure and controlled, like ModulePanel.
 */
export function ModuleRows({
  table,
  accent = ACCENT,
  playing = false,
  controlOverlay,
  switchOverlay,
  onControlMenu,
  readOnly = false,
  disabled = false,
  locked = false,
  className,
  room = 0,
}: ModuleRowsProps) {
  const inert = readOnly || disabled || locked
  const gap = table.cellGap ?? GAP
  const rowHeight = table.rowHeight ?? ROW_HEIGHT
  const cellHeight = Math.min(CELL_HEIGHT, rowHeight - 4)
  const words = table.labelWidth !== undefined
  // Word labels: a row with no switch draws no hexagon; beside rows that have one, it keeps the place.
  const switchPlace = table.rows.some(row => row.enable)
  const icons = table.columns.some(c => c.icon !== undefined && c.icon !== null)
  const filled = (row: ModuleRowsRow) => words && row.fill !== undefined && Number.isFinite(row.fill)
  const share = (row: ModuleRowsRow) => Math.max(0, Math.min(1, row.fill ?? 0))
  return (
    <div
      data-slot="module-rows"
      // Scrolling: only up and down, and the bar's place is kept beside the rows, so a bar that shows
      // never squeezes them into scrolling sideways too.
      data-scroll={table.scroll || undefined}
      role="table"
      className={cn("box-border flex w-max flex-none flex-col", table.scroll && "max-h-full min-h-0 flex-[0_1_auto] overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-gutter:stable] [scrollbar-width:thin]", className)}
      style={{ gap: moduleRowsGap(table, room) }}
    >
      <div
        data-slot="module-rows-head"
        role="row"
        className={cn("flex flex-none", icons ? "h-[30px] items-end" : "h-3 items-center", table.scroll && "sticky top-0 z-[2]")}
        // Scrolling, the captions stay over the rows: on the group tile's own colour (the panel's wash, then the tile's over it).
        style={{ gap, ...(table.scroll ? { background: "var(--background)", boxShadow: `inset 0 0 0 100px ${fg(4.5)}, inset 0 0 0 100px ${fg(4.5)}` } : {}) }}
      >
        <span aria-hidden="true" className="flex-none" style={{ width: leadOf(table, gap) }} />
        {table.columns.map((c, ci) => (
          <span key={ci} role="columnheader" className="flex-none text-center text-[9.5px] leading-3 whitespace-nowrap" style={{ width: c.width ?? DEFAULT_COLUMN, color: fg(55) }}>
            {c.icon !== undefined && c.icon !== null && (
              <span data-slot="module-rows-head-icon" aria-hidden="true" className="mx-auto mb-[3px] flex h-[13px] items-center justify-center">
                {isModuleGlyph(c.icon) ? <ModuleGlyph name={c.icon} width={18} height={12} style={{ width: 18, height: 12, color: "inherit" }} /> : c.icon}
              </span>
            )}
            {c.caption}
          </span>
        ))}
      </div>
      {table.rows.map((row, ri) => {
        const enable = row.enable
        const on = !enable || enable.value === "on"
        const held = !!enable && heldSet(enable, playing)
        const switchInert = !enable || inert || held || !enable.onValueChange
        const state = enable ? `${row.label} · ${on ? "on, switch off" : "off, switch on"}` : `${row.label} · always on`
        return (
          <div key={row.label} data-slot="module-rows-row" data-off={!on || undefined} role="row" aria-label={row.label} className="flex flex-none items-center" style={{ gap, height: rowHeight }}>
            {words && !enable && switchPlace && <span aria-hidden="true" className="flex-none" style={{ width: SWITCH_WIDTH }} />}
            {!(words && !enable) && (
            <span role="cell" className="flex flex-none">
            {enable ? (
            <Overlaid overlay={switchOverlay?.({ kind: "modes", modes: enable })}>
              <button
                type="button"
                data-slot="module-rows-switch"
                aria-pressed={on}
                aria-disabled={switchInert || undefined}
                aria-label={state}
                data-hint={`${state}${enable.lockedBy ? drivenNote(enable.lockedBy) : held ? " · locked while a voice plays" : ""}`}
                onClick={() => { if (!switchInert) enable.onValueChange?.(on ? "off" : "on") }}
                className={cn("relative flex flex-none items-center justify-center border-0 bg-transparent p-0", switchInert ? "cursor-default" : "cursor-pointer")}
                style={{ width: SWITCH_WIDTH, height: SWITCH_WIDTH, opacity: held && !enable.lockedBy ? 0.55 : undefined }}
              >
                <svg aria-hidden="true" width={18} height={17} viewBox="0 0 26 24">
                  <path
                    d={HEXAGON}
                    strokeWidth={1.5}
                    stroke={!enable ? fg(28) : on ? accent : fg(80)}
                    fill={!enable ? fg(28) : on ? accent : "none"}
                  />
                </svg>
                {enable.lockedBy && (
                  <span data-slot="module-panel-driven" className="pointer-events-none absolute -top-1 -right-1 text-[8.5px] leading-[9px] font-bold" style={{ color: accent }}>{enable.lockedBy}</span>
                )}
              </button>
            </Overlaid>
            ) : (
              // Always on: a mark, not a control, so it is no stop on the way through the keys.
              <span data-slot="module-rows-switch" data-hint={state} className="flex flex-none items-center justify-center" style={{ width: SWITCH_WIDTH, height: SWITCH_WIDTH }}>
                <svg aria-hidden="true" width={18} height={17} viewBox="0 0 26 24">
                  <path
                    d={HEXAGON}
                    strokeWidth={1.5}
                    stroke={!enable ? fg(28) : on ? accent : fg(80)}
                    fill={!enable ? fg(28) : on ? accent : "none"}
                  />
                </svg>
              </span>
            )}
            </span>
            )}
            <span
              data-slot="module-rows-label"
              role="rowheader"
              data-fill={filled(row) ? Math.round(share(row) * 100) : undefined}
              className={cn("flex-none", words ? "overflow-hidden text-left text-[11px] font-medium text-ellipsis whitespace-nowrap" : "text-center text-[12px] font-bold")}
              style={{
                width: table.labelWidth ?? LABEL_WIDTH,
                color: on ? "var(--foreground)" : fg(45),
                // The fill reaches 4 px left of the label, so filled and plain labels start on one line.
                ...(filled(row) ? {
                  boxSizing: "content-box", height: cellHeight, lineHeight: `${cellHeight}px`, marginLeft: -FILL_LEAD, paddingLeft: FILL_LEAD, borderRadius: 2,
                  background: `linear-gradient(90deg, ${fg(13)} ${(share(row) * 100).toFixed(1)}%, transparent ${(share(row) * 100).toFixed(1)}%)`,
                } : {}),
              }}
            >
              {row.label}
            </span>
            {table.columns.map((column, ci) => (
              <RowCell
                key={ci}
                cell={row.cells[ci] ?? { kind: "none" }}
                column={column}
                height={cellHeight}
                rowHeight={rowHeight}
                rowLabel={row.label}
                // The first row's lists open downward, the rest upward: the list stays inside a short drawer.
                up={ri > 0}
                off={!on}
                accent={accent}
                playing={playing}
                gate={{ readOnly, disabled, locked }}
                controlOverlay={controlOverlay}
                switchOverlay={switchOverlay}
                onControlMenu={onControlMenu}
              />
            ))}
          </div>
        )
      })}
    </div>
  )
}

type Gate = Required<ArrowGateProps>

/** A cell at its column's width: what the row shows in that column. */
function RowCell({
  cell,
  column,
  height,
  rowHeight,
  rowLabel,
  up,
  off,
  accent,
  playing,
  gate,
  controlOverlay,
  switchOverlay,
  onControlMenu,
}: {
  cell: ModuleRowsCell
  column: ModuleRowsColumn
  height: number
  rowHeight: number
  rowLabel: string
  up: boolean
  off: boolean
  accent: string
  playing: boolean
  gate: Gate
  controlOverlay?: ModulePanelProps["controlOverlay"]
  switchOverlay?: ModulePanelProps["switchOverlay"]
  onControlMenu?: ModulePanelProps["onControlMenu"]
}) {
  const w = column.width ?? DEFAULT_COLUMN
  // A range cell's two values where a drag of its slider began: what its commit compares with.
  const dragStart = React.useRef<{ low: number; high: number } | null>(null)
  const wrap = (body: React.ReactNode, extra?: { title?: string; control?: ModulePanelControl }) => (
    <div
      data-slot="module-rows-cell"
      data-kind={cell.kind}
      role="cell"
      data-hint={extra?.title}
      onContextMenu={extra?.control && onControlMenu ? (event) => onControlMenu(extra.control!, event) : undefined}
      className={cn("relative flex flex-none items-center whitespace-nowrap", cell.kind === "slider" ? "justify-start gap-1" : "justify-center")}
      style={{ width: w, height: cell.kind === "amount" ? rowHeight - 2 : height, opacity: off ? 0.4 : undefined }}
    >
      {body}
    </div>
  )
  if (cell.kind === "none") return wrap(<span aria-hidden="true" className="text-[11px]" style={{ color: fg(30) }}>—</span>)

  if (cell.kind === "menu" || cell.kind === "cycle") {
    const modes = cell.modes
    const held = heldSet(modes, playing)
    const inert = gate.readOnly || gate.disabled || gate.locked || held || !modes.onValueChange
    const current = modes.options.find(o => o.value === modes.value) ?? modes.options[0]
    const label = `${rowLabel} · ${modes.label}: ${current ? nameOf(current) : ""}`
    const lockTitle = modes.lockedBy ? drivenNote(modes.lockedBy) : held ? " · locked" : ""
    const trigger = "box-border flex items-center justify-center border bg-transparent p-0"
    const body = cell.kind === "cycle" ? (
      <button
        type="button"
        data-slot="module-rows-cycle"
        aria-label={label}
        data-hint={`${label}${lockTitle || " · press for the next"}`}
        disabled={inert}
        onClick={() => {
          // The next option that can be picked, round the list.
          const n = modes.options.length
          const i = Math.max(0, modes.options.findIndex(o => o.value === modes.value))
          const next = Array.from({ length: n - 1 }, (_, k) => modes.options[(i + k + 1) % n]).find(o => !o.disabled)
          if (next) modes.onValueChange?.(next.value)
        }}
        className={cn(trigger, inert ? "cursor-default" : "cursor-pointer")}
        style={{ width: w, height: CELL_HEIGHT, color: "var(--foreground)", borderColor: fg(20), opacity: held ? 0.55 : undefined }}
      >
        {glyphOf(current, 22, 14)}
      </button>
    ) : (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild disabled={inert}>
          <button
            type="button"
            data-slot="module-rows-menu"
            aria-label={label}
            data-hint={`${label}${lockTitle}`}
            className={cn(trigger, "gap-0.5 px-[3px] data-[state=open]:bg-foreground/10", inert ? "cursor-default" : "cursor-pointer")}
            style={{ width: w, height: CELL_HEIGHT, color: "var(--foreground)", borderColor: fg(20), opacity: held ? 0.55 : undefined }}
          >
            {glyphOf(current, 20, 13)}
            <svg aria-hidden="true" width={7} height={7} viewBox="0 0 8 8" className="flex-none">
              <path d="M1 2.5L4 5.5L7 2.5" fill="none" stroke="currentColor" strokeWidth={1} />
            </svg>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={up ? "top" : "bottom"}
          align="start"
          sideOffset={2}
          data-slot="module-rows-menu-list"
          className="min-w-24 rounded-none border p-0 shadow-none"
          style={{ background: "var(--background)", color: "var(--foreground)", borderColor: fg(28) }}
        >
          <DropdownMenuRadioGroup value={modes.value} onValueChange={value => { if (value !== modes.value) modes.onValueChange?.(value) }}>
            {modes.options.map(option => {
              const selected = option.value === modes.value
              return (
                <DropdownMenuRadioItem
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  indicator="none"
                  title={option.label}
                  className="min-h-[22px] gap-[7px] rounded-none px-[9px] py-0 text-[11px] whitespace-nowrap"
                  style={{ background: selected ? fg(7) : undefined, borderBottom: `1px solid ${fg(7)}` }}
                >
                  <span aria-hidden="true" className="size-1.5 flex-none" style={{ background: selected ? accent : "transparent" }} />
                  {glyphOf(option)}
                  <span className="flex-1 text-left">{nameOf(option)}</span>
                </DropdownMenuRadioItem>
              )
            })}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    return wrap(<Overlaid overlay={switchOverlay?.({ kind: "modes", modes })}>{body}</Overlaid>)
  }

  if (cell.kind === "range") {
    const { low, high, live, liveText } = cell
    const rangeGate = { ...gate, locked: gate.locked || !!low.locked || !!high.locked }
    const chip = (control: ModulePanelControl) => (
      <Overlaid overlay={controlOverlay?.(control)}>
        <Param
          variant="chip"
          showInfinityAtMin={false}
          keypad
          showLockIcon={!control.tag}
          value={control.value}
          defaultValue={control.defaultValue}
          min={control.min}
          max={control.max}
          step={control.step}
          precision={control.precision}
          log={control.log}
          format={control.format}
          snap={control.snap}
          limit={control.limit}
          onValueChange={control.onValueChange}
          onValueCommit={control.onValueCommit}
          width={RANGE_BOX}
          aria-label={`${rowLabel} ${control.label}`}
          className={COMPACT_PARAM}
          {...rangeGate}
        />
      </Overlaid>
    )
    // The slider writes each end through its own control, so a drag of the bar is two writes. A live
    // write moves the controlled values as it goes, so the commit compares with where the drag began
    // (kept at its first live write), never with the values the live writes already set.
    const onChange = (next: { min: number; max: number }) => {
      if (!dragStart.current) dragStart.current = { low: low.value, high: high.value }
      if (next.min !== low.value) low.onValueChange?.(next.min)
      if (next.max !== high.value) high.onValueChange?.(next.max)
    }
    const onCommit = (next: { min: number; max: number }) => {
      const from = dragStart.current ?? { low: low.value, high: high.value }
      dragStart.current = null
      if (next.min !== from.low) low.onValueCommit?.(next.min)
      if (next.max !== from.high) high.onValueCommit?.(next.max)
    }
    return (
      <div
        data-slot="module-rows-cell"
        data-kind="range"
        role="cell"
        data-hint={`${rowLabel} · ${low.label} … ${high.label}`}
        className="relative flex flex-none items-center gap-1 whitespace-nowrap"
        style={{ width: w, height, opacity: off ? 0.4 : undefined }}
      >
        {chip(low)}
        <ArrowRange
          points={2}
          log={!!low.log}
          live={live ?? null}
          liveText={liveText}
          colors={`;;;;${accent}`}
          orientation="horizontal"
          min={low.min}
          max={low.max}
          step={low.step}
          value={{ min: low.value, eq: (low.value + high.value) / 2, max: high.value }}
          defaultValue={{ min: low.defaultValue ?? low.min, eq: ((low.defaultValue ?? low.min) + (high.defaultValue ?? high.max)) / 2, max: high.defaultValue ?? high.max }}
          format={low.format}
          onValueChange={onChange}
          onValueCommit={onCommit}
          aria-label={`${rowLabel} range`}
          className="min-w-0 flex-1"
          {...rangeGate}
        />
        {chip(high)}
      </div>
    )
  }

  // Narrowed by hand: TypeScript keeps the whole union after the returns above.
  const { control } = cell as Extract<ModuleRowsCell, { control: ModulePanelControl }>
  const cellGate = { ...gate, locked: gate.locked || !!control.locked || (playing && !!control.structural) }
  const overlay = controlOverlay?.(control)
  const lockNote = control.locked && control.lockNote ? control.lockNote : control.structural && cellGate.locked ? "locked while a voice plays" : ""
  const title = [`${rowLabel} · ${control.label}`, lockNote].filter(Boolean).join(" · ")
  const param = (variant: "chip" | "ghost", width?: number) => (
    <Param
      variant={variant}
      showInfinityAtMin={false}
      keypad
      // The axis letter shows where it drives the cell; a padlock would cover the number.
      showLockIcon={!control.tag}
      value={control.value}
      defaultValue={control.defaultValue}
      min={control.min}
      max={control.max}
      step={control.step}
      precision={control.precision}
      log={control.log}
      format={control.format}
      snap={control.snap}
      limit={control.limit}
      onValueChange={control.onValueChange}
      onValueCommit={control.onValueCommit}
      width={width}
      aria-label={`${rowLabel} ${control.label}`}
      className={COMPACT_PARAM}
      {...cellGate}
    />
  )
  if (cell.kind === "amount") {
    return wrap(
      <>
        <AmountCell control={control} width={w} height={rowHeight - 2} accent={accent} label={`${control.label} › ${rowLabel}`} gate={cellGate} />
        {control.tag && (
          <span data-slot="module-panel-tag" data-muted={control.tagMuted || undefined} className={cn("pointer-events-none absolute -top-1 -right-[3px] text-[8.5px] leading-[9px] font-bold", control.tagMuted && "line-through")} style={{ color: accent, opacity: control.tagMuted ? 0.6 : undefined }}>
            {control.tag}
          </span>
        )}
        {overlay && <div data-slot="module-panel-overlay" className="absolute inset-0">{overlay}</div>}
      </>,
      // A grid's cell names its route: source › target.
      { title: [`${control.label} › ${rowLabel}`, lockNote].filter(Boolean).join(" · "), control },
    )
  }
  const range = control.mappedRange
  const at = (v: number) => Math.max(0, Math.min(1, (v - control.min) / ((control.max - control.min) || 1)))
  const body = cell.kind === "slider" ? (
    <>
      <span className="relative flex flex-none">
        <Slider
          value={control.value}
          defaultValue={control.defaultValue}
          min={control.min}
          max={control.max}
          step={control.step}
          precision={control.precision}
          log={control.log}
          format={control.format}
          snap={control.snap}
          limit={control.limit}
          colors={`${accent};${fg(22)};${accent};${accent};var(--input)`}
          onValueChange={control.onValueChange}
          onValueCommit={control.onValueCommit}
          aria-label={`${rowLabel} ${control.label}`}
          className="h-[18px]"
          // Its number takes 48 px after it; the slider keeps at least 24.
          style={{ width: Math.max(24, w - 48) }}
          {...cellGate}
        />
        {range && (
          <span
            data-slot="module-rows-range"
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[3px] h-0.5"
            style={{ left: `${at(Math.min(range[0], range[range.length - 1])) * 100}%`, width: `${Math.abs(at(range[range.length - 1]) - at(range[0])) * 100}%`, background: accent }}
          />
        )}
      </span>
      <span className="flex w-11 flex-none justify-end">{param("ghost")}</span>
    </>
  ) : param("chip", column.fill ? w : undefined)
  return wrap(
    <>
      {body}
      {control.tag && (
        <span
          data-slot="module-panel-tag"
          data-muted={control.tagMuted || undefined}
          className={cn("pointer-events-none absolute -top-1 -right-[3px] text-[8.5px] leading-[9px] font-bold", control.tagMuted && "line-through")}
          style={{ color: accent, opacity: control.tagMuted ? 0.6 : undefined }}
        >
          {control.tag}
        </span>
      )}
      {overlay && <div data-slot="module-panel-overlay" className="absolute inset-0">{overlay}</div>}
    </>,
    { title, control },
  )
}

/** The arrow's head, px, and the track's inset from the cell's sides. */
const ARROW_HEAD = 6
const TRACK_INSET = 5

/**
 * A modulation amount (a matrix's cell). At 0 a dot: nothing is routed. Otherwise its value over a
 * hairline track with a tick at the middle, and an arrow from the middle pointing the way the amount
 * goes (right adds, left takes away), as long as the amount. The track, the tick and the arrow are one
 * drawing, so they keep their places on each other in every row. Drag left or right to set it, the
 * way the arrow points (the whole range over 200 px; Shift: a quarter of that), double-click to
 * return it to its default; focused, the arrow keys step it (Shift: ten steps). A slider for
 * assistive tech.
 */
function AmountCell({ control, width, height, accent, label, gate }: {
  control: ModulePanelControl
  width: number
  height: number
  accent: string
  label: string
  gate: Gate
}) {
  const { min, max, value } = control
  const step = control.step ?? 1
  const rest = control.defaultValue ?? 0
  const inert = gate.readOnly || gate.disabled || gate.locked || !control.onValueChange
  const span = Math.max(Math.abs(min), Math.abs(max)) || 1
  const quiet = Math.abs(value) < step / 2
  // Steps of 0.1 and the like: rounded on the step's own decimals, so 16.7 never reads 16.700000000000003.
  const decimals = Math.max(0, Math.min(4, control.precision ?? (String(step).split(".")[1]?.length ?? 0)))
  const clamp = (v: number) => Math.max(min, Math.min(max, +(Math.round(v / step) * step).toFixed(decimals)))
  // The number alone: the column reads in %, and the arrow says which way, so neither a unit nor a "+".
  const text = quiet ? "" : value.toFixed(decimals).replace("-", "−")
  const set = (v: number, commit: boolean) => {
    const next = clamp(v)
    control.onValueChange?.(next)
    if (commit) control.onValueCommit?.(next)
  }
  const drag = React.useRef<{ x: number; v: number; last: number } | null>(null)
  const y = height - 5.5
  const centre = Math.floor(width / 2) + 0.5
  const tip = TRACK_INSET + (width - 2 * TRACK_INSET) * (Math.max(-1, Math.min(1, value / span)) + 1) / 2
  const way = value > 0 ? 1 : -1
  // A short amount is all head: the arrow's base stays at the middle.
  const base = Math.abs(tip - centre) < ARROW_HEAD ? centre : tip - way * ARROW_HEAD
  const n = (v: number) => +v.toFixed(1)
  return (
    <span
      data-slot="module-rows-amount"
      data-quiet={quiet || undefined}
      role="slider"
      tabIndex={inert ? -1 : 0}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={control.format ? control.format(value) : text || "0"}
      aria-disabled={inert || undefined}
      className={cn("relative box-border block touch-none select-none focus-visible:outline-1", inert ? "cursor-not-allowed" : "cursor-ew-resize")}
      style={{ width, height, outlineColor: accent }}
      onPointerDown={event => {
        if (inert || event.button !== 0) return
        event.preventDefault()
        event.currentTarget.setPointerCapture?.(event.pointerId)
        drag.current = { x: event.clientX, v: value, last: value }
      }}
      onPointerMove={event => {
        const d = drag.current
        if (!d) return
        const k = ((max - min) / 200) * (event.shiftKey ? 0.25 : 1)
        const next = clamp(d.v + (event.clientX - d.x) * k)
        if (next !== d.last) {
          d.last = next
          set(next, false)
        }
      }}
      onPointerUp={() => {
        const d = drag.current
        drag.current = null
        if (d && d.last !== d.v) control.onValueCommit?.(d.last)
      }}
      onPointerCancel={() => { drag.current = null }}
      onDoubleClick={() => { if (!inert) set(rest, true) }}
      onKeyDown={event => {
        if (inert) return
        const by = (event.shiftKey ? 10 : 1) * step
        const next = event.key === "ArrowUp" || event.key === "ArrowRight" ? value + by
          : event.key === "ArrowDown" || event.key === "ArrowLeft" ? value - by
            : event.key === "Home" ? min : event.key === "End" ? max : event.key === "Delete" || event.key === "Backspace" ? rest : null
        if (next === null) return
        event.preventDefault()
        set(next, true)
      }}
    >
      {quiet ? (
        <span aria-hidden="true" data-slot="module-rows-amount-dot" className="pointer-events-none absolute size-[3px] rounded-full" style={{ left: width / 2 - 1.5, top: height / 2 - 1.5, background: fg(22) }} />
      ) : (
        <>
          <span
            aria-hidden="true"
            className={cn("pointer-events-none absolute inset-x-0 text-center leading-[13px] font-medium whitespace-nowrap tabular-nums", height < 24 ? "top-0 text-[10px]" : "top-px text-[11px]")}
            style={{ color: "var(--foreground)" }}
          >
            {text}
          </span>
          <svg aria-hidden="true" data-slot="module-rows-amount-arrow" width={width} height={height} className="pointer-events-none absolute top-0 left-0 block overflow-visible">
            <path d={`M${TRACK_INSET} ${y}H${width - TRACK_INSET}`} fill="none" stroke={fg(24)} strokeWidth={1} />
            <path d={`M${centre} ${y - 3}V${y + 3}`} fill="none" stroke={fg(45)} strokeWidth={1} />
            <path d={`M${centre} ${y - 1}H${n(base)}V${y - 3.5}L${n(base + way * ARROW_HEAD)} ${y}L${n(base)} ${y + 3.5}V${y + 1}H${centre}Z`} fill={accent} />
          </svg>
        </>
      )}
    </span>
  )
}
