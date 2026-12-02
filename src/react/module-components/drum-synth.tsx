"use client"

import * as React from "react"
import { AudioWaveform, LayoutGrid } from "lucide-react"
import { cn } from "../utils"
import { type ArrowGateProps } from "../arrow/types"
import { MODULE_ACCENT as ACCENT, moduleFg as fg } from "./module-tokens"
import { CONTROL_MIN_WIDTH, ModuleControl, ModuleGlyph, PLOT_MIN, SCREEN_CHROME, SIDE_RATIO, type ModuleGlyphName, type ModulePanelControl, type ModulePanelProps } from "./module-panel"
import { ModuleScreen, type ModuleScreenProps } from "./module-screen"

/** One pad of the kit as the body shows it. */
export type DrumSynthPad = {
  /** What the author named it (the host falls back to its default when the name is empty). */
  name: string
  /** Its key's note name, for the readout ("C1"). */
  note: string
  /** How lit it is now, 0 … 1: its amp envelope while it rings (the host follows the strikes). */
  level?: number
}

/** A section's size tier: what moves the sound most is drawn large. */
export type DrumSynthTier = "large" | "medium" | "small"

/** One section of a mode: a title and glyph (Sound), an optional leading large knob, and its controls on a grid. */
export type DrumSynthSection = {
  id: string
  title?: string
  glyph?: ModuleGlyphName
  /** A large knob leading the section, spanning its rows. */
  hero?: ModulePanelControl
  controls: readonly ModulePanelControl[]
  /** The controls' size (default "medium"). */
  tier?: DrumSynthTier
  /** Rows of the controls' grid, filled row by row (default 2). */
  rows?: number
  /** A choice drawn as one stepping cell after the controls: a tap moves to the next option. */
  step?: DrumSynthStep
}

/** A choice of a few options that steps on a tap (a pad's choke group: Off → 1 → 2 → 3 → 4). */
export type DrumSynthStep = {
  id: string
  label: string
  value: string
  options: readonly { value: string; text: string; caption: string }[]
  onChange?: (value: string) => void
}

/** Knob sizes (px) by drawer height: the largest step that fits. Compact hides the section titles. */
export const DRUM_SYNTH_SIZES = [
  { drawer: 240, large: 72, medium: 42, small: 36, compact: true },
  { drawer: 328, large: 88, medium: 52, small: 40, compact: false },
  { drawer: 368, large: 96, medium: 56, small: 44, compact: false },
] as const

export const drumSynthSizes = (drawerHeight = 368) =>
  DRUM_SYNTH_SIZES.filter(s => s.drawer <= drawerHeight).pop() ?? DRUM_SYNTH_SIZES[0]

export type DrumSynthMode = "kit" | "sound"

export type DrumSynthModuleProps = {
  className?: string
  /** The pads in order (4 × 4 for sixteen). */
  pads: readonly DrumSynthPad[]
  /** The selected pad, 0-based: editor state, the host's. */
  selected: number
  /** A tap selects a pad (it never plays). */
  onSelect?: (index: number) => void
  /**
   * The kit's own screen (its pads, its corners), drawn in place of the pad buttons at the drawer
   * screens' 1.5 : 1, the selected pad's name under it (double-click or hold to rename). Its taps
   * pick, play and mute; the body never does.
   */
  screen?: ModuleScreenProps
  /** A pad renamed in place (Enter or leaving the field); an empty name is the host's to read as the default. */
  onRename?: (index: number, name: string) => void
  /** A name's most characters. */
  nameLength?: number
  /** The Kit mode's sections: what moves every pad at once. */
  kit: readonly DrumSynthSection[]
  /** The Sound mode's sections: the selected pad's. */
  sound: readonly DrumSynthSection[]
  /** The mode shown; omit it and the body keeps its own (starting on Sound). */
  mode?: DrumSynthMode
  onModeChange?: (mode: DrumSynthMode) => void
  /** The drawer's height (240 … 400): the knobs' sizes follow it. */
  drawerHeight?: number
  /** A voice plays: structural controls lock. */
  playing?: boolean
  /** As a ModulePanel's: the host's badge over a value control, and its menu. */
  controlOverlay?: ModulePanelProps["controlOverlay"]
  onControlMenu?: ModulePanelProps["onControlMenu"]
} & ArrowGateProps

/** What a module panel's header leaves of the drawer, and the mode tabs' row. */
const HEADER = 30
const TABS = 34
/** The panel body's padding around its children, top and bottom. */
const PANEL_PAD = 4
/** Gaps between controls, and a section's padding across. */
const GAP = 10
const SECTION_PAD = 22
const LARGE_GAP = 18
const HERO_GAP = 14
/** What a control adds under and over its knob: its caption and its one-line value. */
const TILE_EXTRA = 40
/** A section's padding down, Compact and otherwise, and its title row with its gap. */
const SECTION_PAD_Y = { compact: 6, normal: 17 }
const TITLE_ROW = 22
const ROW_GAP = { compact: 4, normal: 8 }
/** The selected pad's line under the pads or the screen, px. */
const NAME_LINE = 18
/** How long a touch is held to rename a pad. */
const LONG_PRESS_MS = 550

const column = (size: number) => Math.max(size, CONTROL_MIN_WIDTH)

/**
 * A drum kit's module body, the children of its ModulePanel (as the Drum Sequencer's): the pads on
 * the left, named and lit as they ring, and one block in two modes, Kit (what moves every pad) and
 * Sound (the selected pad's sections, all visible). Knob sizes follow a hierarchy (large, medium,
 * small) and grow with the drawer; each mode takes its own width. The host owns every value and the
 * selection; the body never plays.
 */
export function DrumSynthModule({
  className,
  pads,
  selected,
  onSelect,
  onRename,
  screen,
  nameLength = 12,
  kit,
  sound,
  mode: modeProp,
  onModeChange,
  drawerHeight = 368,
  playing = false,
  controlOverlay,
  onControlMenu,
  readOnly = false,
  disabled = false,
  locked = false,
}: DrumSynthModuleProps) {
  const [ownMode, setOwnMode] = React.useState<DrumSynthMode>("sound")
  const mode = modeProp ?? ownMode
  const pickMode = (next: DrumSynthMode) => {
    if (modeProp === undefined) setOwnMode(next)
    onModeChange?.(next)
  }
  const z = drumSynthSizes(drawerHeight)
  const gate = React.useMemo(() => ({ readOnly, disabled, locked }), [readOnly, disabled, locked])
  const inert = readOnly || disabled
  // The body's height: the drawer's less the panel's header and its body's padding.
  const height = drawerHeight - HEADER - PANEL_PAD
  // The pads' column is square to the room beside it (its readout line under the pads).
  // With a screen: its plot is what the column leaves after the name line and the screen's frame.
  const screenPlot = Math.max(PLOT_MIN, height - 4 - NAME_LINE - SCREEN_CHROME)
  const padsWidth = screen ? Math.round((screenPlot + SCREEN_CHROME) * SIDE_RATIO) : Math.max(160, height - 4 - NAME_LINE)
  const cols = Math.ceil(Math.sqrt(pads.length))
  const cell = (padsWidth - 6 - 4 * (cols - 1)) / cols
  // The room a section's controls have: a knob keeps the design's size for its tier where it fits,
  // and shrinks just enough below the smallest drawer step for its rows to fit.
  const room = height - 4 - TABS - (z.compact ? SECTION_PAD_Y.compact : SECTION_PAD_Y.normal + TITLE_ROW)
  const rowGap = z.compact ? ROW_GAP.compact : ROW_GAP.normal
  const fit = (size: number, rows: number) => Math.max(24, Math.min(size, Math.floor((room - rowGap * (rows - 1)) / rows) - TILE_EXTRA))
  const large = fit(z.large, 1)
  const sizeOf = (tier: DrumSynthTier = "medium", rows = 2) => (tier === "large" ? large : fit(tier === "small" ? z.small : z.medium, rows))
  const gapOf = (tier: DrumSynthTier = "medium") => (mode === "kit" && tier === "large" ? LARGE_GAP : GAP)
  const sectionWidth = (s: DrumSynthSection) => {
    const rows = s.rows ?? 2
    const n = s.controls.length + (s.step ? 1 : 0)
    const c = Math.ceil(n / rows)
    const w = column(sizeOf(s.tier, rows))
    return SECTION_PAD + (s.hero ? column(large) + HERO_GAP : 0) + c * w + (c - 1) * gapOf(s.tier)
  }
  const sections = mode === "kit" ? kit : sound
  const bodyWidth = mode === "kit"
    ? sections.reduce((a, s) => a + sectionWidth(s), 0) + 24 * (sections.length - 1) + 24
    : sections.reduce((a, s) => a + sectionWidth(s), 0) + 2 * (sections.length - 1)
  const pad = pads[selected]

  return (
    <div data-slot="drum-synth" data-mode={mode} className={cn("flex min-h-0 flex-1 gap-0.5 p-0.5", className)}>
      <div data-slot={screen ? "drum-synth-screen" : "drum-synth-pads"} className="flex flex-none flex-col" style={{ width: padsWidth, background: screen ? undefined : fg(3) }}>
        {screen ? (
          <ModuleScreen {...screen} plotHeight={screenPlot} className={cn("min-w-0 flex-none", screen.className)} readOnly={readOnly || !!screen.readOnly} disabled={disabled || !!screen.disabled} locked={locked || !!screen.locked} />
        ) : <div className="grid gap-1 p-[3px]" style={{ gridTemplateColumns: `repeat(${cols}, ${cell.toFixed(1)}px)` }}>
          {pads.map((p, i) => (
            <PadButton
              key={i}
              index={i}
              pad={p}
              size={cell}
              selected={i === selected}
              nameLength={nameLength}
              inert={inert}
              onSelect={onSelect}
              onRename={onRename}
            />
          ))}
        </div>}
        <div className="flex h-[18px] items-baseline gap-1.5 overflow-hidden whitespace-nowrap px-1.5 text-[10px]">
          <span style={{ color: fg(55) }}>Pad</span>
          {screen
            ? <PadName key={selected} index={selected} name={pad?.name ?? ""} nameLength={nameLength} inert={inert} onRename={onRename} />
            : <span className="font-bold" style={{ color: ACCENT }}>{`${String(selected + 1).padStart(2, "0")} ${pad?.name ?? ""}`}</span>}
          <span className="flex-1" />
          <span style={{ color: fg(55) }}>{pad?.note}</span>
        </div>
      </div>
      <div data-slot="drum-synth-body" className="flex min-w-0 flex-col" style={{ flex: `0 0 ${bodyWidth}px`, background: mode === "kit" ? fg(4.5) : undefined }}>
        <div role="tablist" className="flex items-center gap-1 px-1.5" style={{ height: TABS, borderBottom: `1px solid ${fg(10)}` }}>
          {(["kit", "sound"] as const).map(m => {
            const on = mode === m
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={on}
                data-hint={m === "kit" ? "Kit: what moves every pad at once" : `Sound: ${pad?.name ?? "the selected pad"}'s own sound`}
                onClick={() => pickMode(m)}
                className="relative flex flex-none cursor-pointer items-center gap-1.5 border-0 px-2.5 text-[13px] whitespace-nowrap"
                style={{ height: TABS - 1, fontWeight: on ? 700 : 500, color: on ? "var(--foreground)" : fg(60), background: on ? fg(10) : "transparent" }}
              >
                {m === "kit"
                  ? <LayoutGrid aria-hidden="true" className="flex-none" width={15} height={15} strokeWidth={on ? 2.25 : 1.75} />
                  : <AudioWaveform aria-hidden="true" className="flex-none" width={15} height={15} strokeWidth={on ? 2.25 : 1.75} />}
                {m === "kit" ? "Kit" : `Sound · ${pad?.name ?? ""}`}
                <span className="absolute inset-x-0 -bottom-px h-0.5 transition-transform duration-300" style={{ background: "var(--primary)", transform: `scaleX(${on ? 1 : 0})` }} />
              </button>
            )
          })}
          <span className="min-w-0 flex-1 overflow-hidden text-right text-[9.5px] text-ellipsis whitespace-nowrap" style={{ color: fg(45) }}>
            {mode === "kit" ? "Moves every pad at once" : screen ? "Tap a pad to play and edit it · Shift-tap mutes" : "Tap a pad to edit it · double-click to rename"}
          </span>
        </div>
        <div
          data-slot="drum-synth-sections"
          className={cn("flex min-h-0 flex-1 items-stretch", mode === "kit" ? "justify-center gap-6 px-3" : "gap-0.5")}
        >
          {sections.map(s => (
            <Section
              key={s.id}
              section={s}
              mode={mode}
              compact={z.compact}
              size={sizeOf(s.tier, s.rows ?? 2)}
              large={large}
              gap={gapOf(s.tier)}
              width={mode === "sound" ? sectionWidth(s) : undefined}
              playing={playing}
              gate={gate}
              controlOverlay={controlOverlay}
              onControlMenu={onControlMenu}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * The selected pad's number and name under the kit's screen: a double-click, F2 or a held touch
 * renames it in place (Enter or leaving the field keeps it, Escape drops it).
 */
function PadName({ index, name, nameLength, inert, onRename }: {
  index: number
  name: string
  nameLength: number
  inert: boolean
  onRename?: (index: number, name: string) => void
}) {
  const [editing, setEditing] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const done = React.useRef(false)
  const clear = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }
  React.useEffect(() => clear, [])
  const start = () => {
    if (inert || !onRename) return
    done.current = false
    setEditing(true)
  }
  const finish = (next: string | null) => {
    if (done.current) return
    done.current = true
    setEditing(false)
    if (next !== null) onRename?.(index, next.trim().slice(0, nameLength))
  }
  const number = String(index + 1).padStart(2, "0")
  if (editing) {
    return (
      <span className="flex min-w-0 items-baseline gap-1">
        <span className="font-bold" style={{ color: ACCENT }}>{number}</span>
        <input
          autoFocus
          maxLength={nameLength}
          defaultValue={name}
          aria-label={`Rename pad ${number}`}
          onKeyDown={e => {
            e.stopPropagation()
            if (e.key === "Enter") finish(e.currentTarget.value)
            if (e.key === "Escape") finish(null)
          }}
          onBlur={e => finish(e.currentTarget.value)}
          className="box-border w-[12ch] px-0.5 font-bold text-foreground outline-none"
          style={{ fontSize: 10, background: "var(--background)", border: `1px solid ${ACCENT}` }}
        />
      </span>
    )
  }
  return (
    <span
      role="button"
      tabIndex={inert || !onRename ? -1 : 0}
      data-slot="drum-synth-pad-name"
      aria-label={`Pad ${number}: ${name}. Double-click to rename`}
      data-hint={`${name} · double-click (or hold) to rename`}
      className={cn("font-bold", !inert && onRename && "cursor-text")}
      style={{ color: ACCENT }}
      onDoubleClick={start}
      onKeyDown={e => { if (e.key === "F2" || e.key === "Enter") { e.preventDefault(); start() } }}
      onPointerDown={e => {
        if (e.pointerType !== "touch") return
        clear()
        timer.current = setTimeout(start, LONG_PRESS_MS)
      }}
      onPointerUp={clear}
      onPointerLeave={clear}
      onPointerCancel={clear}
    >
      {`${number} ${name}`}
    </span>
  )
}

/** A section redraws when what it shows changed, never because a pad's glow moved. */
const Section = React.memo(function Section({ section: s, mode, compact, size, large, gap, width, playing, gate, controlOverlay, onControlMenu }: {
  section: DrumSynthSection
  mode: DrumSynthMode
  compact: boolean
  size: number
  large: number
  gap: number
  width?: number
  playing: boolean
  gate: Required<ArrowGateProps>
  controlOverlay?: ModulePanelProps["controlOverlay"]
  onControlMenu?: ModulePanelProps["onControlMenu"]
}) {
  const rows = s.rows ?? 2
  const n = s.controls.length + (s.step ? 1 : 0)
  const control = (c: ModulePanelControl, px: number) => (
    <ModuleControl key={c.id} control={c} size={px} playing={playing} overlay={controlOverlay?.(c)} onMenu={onControlMenu} {...gate} />
  )
  return (
    <div
      data-slot="drum-synth-section"
      data-section={s.id}
      className="box-border flex flex-col"
      style={{
        gap: compact ? 0 : 6,
        flex: width ? `0 0 ${width}px` : "0 0 auto",
        padding: compact ? "3px 11px" : "8px 11px 9px",
        background: mode === "sound" ? fg(4.5) : undefined,
      }}
    >
      {s.title && !compact && (
        <span className="flex h-4 items-center gap-1.5" style={{ color: fg(60) }}>
          {s.glyph && <ModuleGlyph name={s.glyph} width={15} height={10} />}
          <span className="whitespace-nowrap text-[10px]">{s.title}</span>
        </span>
      )}
      <span className="flex flex-1 items-center justify-center" style={{ gap: HERO_GAP }}>
        {s.hero && control(s.hero, large)}
        <span
          className="grid items-end justify-center"
          style={{ gridTemplateColumns: `repeat(${Math.ceil(n / rows)}, auto)`, rowGap: rows > 1 ? (compact ? ROW_GAP.compact : ROW_GAP.normal) : 0, columnGap: gap }}
        >
          {s.controls.map(c => control(c, size))}
          {s.step && <StepCell step={s.step} size={size} inert={gate.readOnly || gate.disabled || gate.locked} />}
        </span>
      </span>
    </div>
  )
})

/** A choice that steps on each tap, drawn as one cell of the grid (a pad's choke group). */
function StepCell({ step, size, inert }: { step: DrumSynthStep; size: number; inert: boolean }) {
  const i = Math.max(0, step.options.findIndex(o => o.value === step.value))
  const current = step.options[i]
  const next = step.options[(i + 1) % step.options.length]
  const on = i > 0
  const w = column(size)
  return (
    <div data-slot="drum-synth-step" className="flex flex-none flex-col items-center justify-end gap-0.5" style={{ width: w }}>
      <span className="whitespace-nowrap text-[9.5px]" style={{ color: fg(55) }}>{step.label}</span>
      <button
        type="button"
        disabled={inert}
        data-hint={`${current?.caption ?? step.label} · tap for ${next?.caption ?? ""}`}
        aria-label={`${step.label}: ${current?.caption ?? ""}`}
        onClick={() => next && step.onChange?.(next.value)}
        className="box-border flex items-center justify-center p-0 text-[10.5px] font-bold text-foreground"
        style={{
          width: w,
          height: Math.max(22, Math.round(size * 0.55)),
          marginBottom: Math.round(size * 0.22),
          border: `1px solid ${on ? ACCENT : fg(22)}`,
          background: on ? `color-mix(in oklch, ${ACCENT} 22%, transparent)` : "transparent",
        }}
      >
        {current?.text}
      </button>
    </div>
  )
}

/**
 * A pad: its number and name, lit as it rings, outlined when selected. A tap selects; a double-click
 * or a long press renames. Redraws only when what it shows changed (a glow moves every frame).
 */
const PadButton = React.memo(function PadButton({ index, pad, size, selected, nameLength, inert, onSelect, onRename }: {
  index: number
  pad: DrumSynthPad
  size: number
  selected: boolean
  nameLength: number
  inert: boolean
  onSelect?: (index: number) => void
  onRename?: (index: number, name: string) => void
}) {
  const [editing, setEditing] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const done = React.useRef(false)
  const clear = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }
  React.useEffect(() => clear, [])
  const startEditing = () => {
    if (inert || !onRename) return
    done.current = false
    setEditing(true)
  }
  const finish = (name: string | null) => {
    if (done.current) return
    done.current = true
    setEditing(false)
    if (name !== null) onRename?.(index, name.trim().slice(0, nameLength))
  }
  const level = pad.level ?? 0
  const lit = level > 0.02
  const dark = level > 0.5
  const small = size < 52
  const number = String(index + 1).padStart(2, "0")
  return (
    <div
      role="button"
      tabIndex={inert ? -1 : 0}
      data-slot="drum-synth-pad"
      data-selected={selected || undefined}
      aria-pressed={selected}
      aria-label={`Pad ${number}: ${pad.name}`}
      data-hint={`${pad.name} · ${pad.note} · tap to edit, double-click (or hold) to rename`}
      onClick={() => !inert && !editing && onSelect?.(index)}
      onDoubleClick={startEditing}
      onKeyDown={e => {
        if (editing || inert) return
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect?.(index) }
        if (e.key === "F2") { e.preventDefault(); startEditing() }
      }}
      onPointerDown={e => {
        if (e.pointerType !== "touch") return
        clear()
        timer.current = setTimeout(startEditing, LONG_PRESS_MS)
      }}
      onPointerUp={clear}
      onPointerLeave={clear}
      onPointerCancel={clear}
      className={cn("relative box-border flex select-none flex-col justify-end overflow-hidden px-1 py-[3px]", inert ? "cursor-default" : "cursor-pointer")}
      style={{
        width: size,
        height: size,
        background: fg(6),
        outline: selected ? `2px solid ${ACCENT}` : `1px solid ${fg(16)}`,
        outlineOffset: selected ? -2 : -1,
      }}
    >
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: ACCENT, opacity: lit ? 0.15 + 0.75 * level : 0 }} />
      <span aria-hidden className="absolute left-1 top-[3px] text-[8.5px] tabular-nums" style={{ color: dark ? "var(--background)" : fg(45) }}>{number}</span>
      {editing ? (
        <input
          autoFocus
          maxLength={nameLength}
          defaultValue={pad.name}
          aria-label={`Rename pad ${number}`}
          onClick={e => e.stopPropagation()}
          onDoubleClick={e => e.stopPropagation()}
          onKeyDown={e => {
            e.stopPropagation()
            if (e.key === "Enter") finish(e.currentTarget.value)
            if (e.key === "Escape") finish(null)
          }}
          onBlur={e => finish(e.currentTarget.value)}
          className="relative box-border w-full px-0.5 py-px font-bold text-foreground outline-none"
          style={{ fontSize: small ? 9 : 10.5, background: "var(--background)", border: `1px solid ${ACCENT}` }}
        />
      ) : (
        <span
          className="relative block max-w-full overflow-hidden text-ellipsis whitespace-nowrap font-bold leading-[1.15]"
          style={{ fontSize: small ? 9 : 10.5, color: dark ? "var(--background)" : "var(--foreground)" }}
        >
          {pad.name}
        </span>
      )}
    </div>
  )
}, (a, b) => a.pad.name === b.pad.name && a.pad.note === b.pad.note && (a.pad.level ?? 0) === (b.pad.level ?? 0)
  && a.size === b.size && a.selected === b.selected && a.inert === b.inert && a.nameLength === b.nameLength
  && a.onSelect === b.onSelect && a.onRename === b.onRename)
