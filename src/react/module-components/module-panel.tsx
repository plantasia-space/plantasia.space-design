"use client"

import * as React from "react"
import { DOUBLE_TAP_MS, TAP_SLOP_PX } from "./module-screen-model"
import { cn } from "../utils"
import { Circle } from "lucide-react"
import { Icon } from "../icons/Icon"
import { ModuleControlOverlay, ModuleGlyph, isModuleGlyph, type ModuleGlyphName, type ModuleKind } from "./module-glyph"
import { Switch } from "../switch"
import { ModuleWidthFixed } from "./module-width"
import { type ArrowGateProps } from "../arrow/types"
import { Knob } from "../arrow/arrow-knob"
import { Param } from "../arrow/arrow-param"
import { Slider } from "../arrow/arrow-slider"
import { Keys } from "../arrow/arrow-keys"
import { ModuleScreen, type ModuleScreenProps } from "./module-screen"
import { curveShape, segmentControl } from "./envelope-model"
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "../dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "../popover"
import { drivenNote, powerHint } from "./driven-hint"
import { MODULE_ACCENT as ACCENT, MODULE_COMPACT_PARAM as COMPACT_PARAM, MODULE_RADIUS, moduleFg as fg } from "./module-tokens"
import { DRAWER_MAX_HEIGHT, DRAWER_MIN_HEIGHT, DRAWER_STOPS, MODULE_MIN_WIDTH } from "./module-drawer"
import { MODULE_HEAD, ModuleChainSelectionContext } from "./module-chain-selection"
import { ModuleRows, moduleRowsControls, moduleRowsModes, type ModuleRowsTable } from "./module-rows"

// Glyphs and the overlay live in a leaf module ModuleRows shares; re-exported here, where they always were.
export { ModuleControlOverlay, ModuleGlyph, isModuleGlyph, type ModuleGlyphName, type ModuleKind }
const Overlaid = ModuleControlOverlay

/** The One series' mark (one-knob modules): a circle, in `currentColor`, `size` px square. */
export function ModuleOneIcon({ size = 12, className, style }: { size?: number; className?: string; style?: React.CSSProperties }) {
  return <Circle data-slot="module-one-icon" aria-hidden="true" className={cn("flex-none", className)} style={style} width={size} height={size} strokeWidth={1.75} />
}

/**
 * The One badge: the One mark and the word One, unframed. A one-knob module's header
 * shows it where the kind glyph would be; a module list puts it after the name. Not a button.
 */
export function ModuleOneBadge({ className, style, ...rest }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      data-slot="module-panel-category"
      data-hint="One · one-knob module"
      className={cn("inline-flex h-[15px] flex-none items-center gap-0.5 text-[9.5px] leading-none font-bold", className)}
      style={{ color: fg(82), ...style }}
      {...rest}
    >
      <ModuleOneIcon size={11} />
      One
    </span>
  )
}

/** One of the panel's own marks (the power, the padlock) from the shared icon set, at `size` px. */
const mark = (name: string, size: number) => <Icon name={name} className="flex-none" style={{ width: size, height: size }} />

/**
 * A module's power: filled with the accent while on, an empty outline while off, the power mark in it.
 * The panel's header draws it; a host draws the same control where the module also shows (a play
 * surface), so the module is switched on and off with one face everywhere.
 */
export function ModulePowerButton({ on, onToggle, label = "Power", hint, disabled = false, small = false, accent = ACCENT, className }: {
  on: boolean
  onToggle?: () => void
  label?: string
  hint?: string
  disabled?: boolean
  /** The folded header's size (18 px) instead of 20 px. */
  small?: boolean
  accent?: string
  className?: string
}) {
  return (
    <button
      type="button"
      data-slot="module-panel-power"
      aria-label={label}
      aria-pressed={on}
      data-hint={hint}
      disabled={disabled || !onToggle}
      onClick={onToggle}
      className={cn(
        "flex flex-none cursor-pointer items-center justify-center border p-0 disabled:cursor-default",
        small ? "size-[18px]" : "size-5",
        TOUCH_TARGET,
        className,
      )}
      // On and off must read apart at a glance in any theme, not by hue alone: on is
      // filled with the accent (like a selected mode), off is an empty outline.
      style={on
        ? { background: accent, borderColor: accent, color: "var(--background)" }
        : { background: "transparent", borderColor: fg(45), color: fg(45) }}
    >
      {mark("module-power", 12)}
    </button>
  )
}

/**
 * A press-once action beside a module's power, in the power's face: the same square, outlined in the
 * accent with the icon filling it (a 20 × 20 drawing), so it reads as an action at a glance (the power on
 * is filled). The panel's header draws it right after the power, in its corner (`powerAction`); a host draws
 * the same control where the module also shows, beside its ModulePowerButton.
 */
export function ModuleHeaderButton({ icon, label, onPress, hint, disabled = false, small = false, accent = ACCENT, className }: {
  /** An icon name from the library's set (`Icon`). */
  icon: string
  label: string
  onPress?: () => void
  hint?: string
  disabled?: boolean
  /** The folded header's size (18 px) instead of 20 px. */
  small?: boolean
  accent?: string
  className?: string
}) {
  return (
    <button
      type="button"
      data-slot="module-panel-header-button"
      aria-label={label}
      data-hint={hint ?? label}
      disabled={disabled || !onPress}
      onClick={onPress}
      className={cn(
        "flex flex-none cursor-pointer items-center justify-center border p-0 disabled:cursor-default disabled:opacity-40",
        small ? "size-[18px]" : "size-5",
        TOUCH_TARGET,
        className,
      )}
      style={{ background: "transparent", borderColor: accent, color: accent }}
    >
      {/* The icon fills the square inside its outline (a 20 × 20 drawing), so it reads at a glance. */}
      {mark(icon, small ? 16 : 18)}
    </button>
  )
}

/**
 * Arm, in the power's face: marks the module as a target of the host's REC (which records notes and
 * control moves, never sound). One place wherever the module shows: right after its power and its
 * action (`arm`, the panel's header; a host draws it the same beside its ModulePowerButton). An empty
 * outline off, filled red while armed, pulsing while it records (armed, REC on and playing).
 */
export function ModuleArmButton({ armed, recording = false, onArmedChange, label = "Arm", hint, disabled = false, small = false, className }: {
  armed: boolean
  /** Armed, the host's REC on and the transport playing: what is played here is being written. */
  recording?: boolean
  onArmedChange?: (armed: boolean) => void
  label?: string
  hint?: string
  disabled?: boolean
  /** The folded header's size (18 px) instead of 20 px. */
  small?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      data-slot="module-panel-arm"
      aria-label={label}
      aria-pressed={armed}
      data-armed={armed || undefined}
      data-hint={hint ?? (armed ? "Disarm" : "Arm: with REC on and playing, what you play here is recorded")}
      disabled={disabled || !onArmedChange}
      onClick={() => onArmedChange?.(!armed)}
      className={cn(
        "flex flex-none cursor-pointer items-center justify-center border p-0 disabled:cursor-default disabled:opacity-40",
        small ? "size-[18px]" : "size-5",
        TOUCH_TARGET,
        armed && recording && "animate-pulse",
        className,
      )}
      // As the power: on filled (red, as REC), off an empty outline, apart at a glance in any theme.
      style={armed
        ? { background: "var(--destructive)", borderColor: "var(--destructive)", color: "var(--background)" }
        : { background: "transparent", borderColor: fg(45), color: fg(45) }}
    >
      {/* The REC dot in the button's ink: grey off, the background's on the red when armed. */}
      <span aria-hidden="true" className="block flex-none rounded-full" style={{ width: small ? 7 : 8, height: small ? 7 : 8, background: "currentColor" }} />
    </button>
  )
}

// ── Panel ────────────────────────────────────────────────────────────────────

export type ModulePanelOption = {
  value: string
  label: string
  /** A module glyph name, or any node. With neither icon nor text, the label shows as text. */
  icon?: ModuleGlyphName | React.ReactNode
  /** A short text face, after the icon or on its own: a numeric mode's number ("24"), a name ("Clean"). */
  text?: string
  /** Its name in a menu's list ("Low shelf"). Defaults to the label's last part after " · ". */
  name?: string
  /** Can't be picked with the other settings as they are (a band-pass on a circuit without one): dimmed. */
  disabled?: boolean
  /** Why, after its name in the list and in its title ("Clean only"). */
  disabledNote?: string
}

/** An exclusive choice drawn as buttons at the top of a group. */
export type ModulePanelModes = {
  /** What it sets, for the host (a parameter key): `switchOverlay` hands it back. */
  id?: string
  label: string
  value: string
  options: readonly ModulePanelOption[]
  onValueChange?: (value: string) => void
  /**
   * Changes how the sound is built rather than a value, so it can't move while a voice
   * plays: with the panel's `playing` set, the buttons dim and a padlock shows.
   */
  structural?: boolean
  /**
   * Driven by something outside the panel (a jam toggle), named here ("tX"): locked whether or not a
   * voice plays, with a padlock and this name in the accent beside it.
   */
  lockedBy?: string
  /**
   * Can't change right now, whether or not a voice plays (it needs something the module doesn't
   * have yet): a padlock, no press, the value kept. Why, in `lockNote`.
   */
  locked?: boolean
  /** Why it is locked, in the padlock's tooltip ("Needs the full track"). */
  lockNote?: string
  /**
   * Two options as one button that flips between them, instead of a button each. The button is as
   * wide as its longest face, so it never jumps when it flips.
   */
  toggle?: boolean
  /**
   * An Off / On pair (option values "off" and "on"), drawn as a toggle filled in the accent while
   * on. In a strip it is each column's on/off toggle.
   */
  enable?: boolean
  /**
   * One button showing the current option that opens the list: for a set that may grow past a
   * few options. In a strip it is each column's glyph menu.
   */
  menu?: boolean
  /**
   * On its own line between a paged group's tabs and its controls: a menu with its label as the
   * caption beside it ("Shape"), or buttons ("st · deg · inv"). A live choice that doesn't need a
   * knob's place.
   */
  above?: boolean
  /**
   * In a `stack` group: drawn under its column of knobs, where it comes in the signal (a channel's
   * Solo after its Level and sends), instead of with the group's caption.
   */
  after?: boolean
  /**
   * A menu drawn in the controls row, before the knobs, its label as the caption over it (a
   * filter's Type and Loop beside its knobs in the smallest drawer). Under the panel's `grow`, from
   * the Medium drawer up it moves to the line `above`, and the knobs take the room it leaves.
   */
  row?: boolean
  /**
   * An Off / On toggle drawn as a large borderless pad (52 × 44): its icon over its text, a faint
   * wash while off, the accent while on. Pads stack in a column; who drives one shows inside it.
   */
  big?: boolean
  /**
   * The options as picture tiles across the group's width, one each (52 px high): the option's icon
   * over its label, the picked one outlined in the accent. For a few choices that read best as a
   * picture of what they do (a device shown in play by its screen or its mapping line).
   */
  tiles?: boolean
  /** The buttons in a grid of this many columns (four directions as 2 × 2) instead of one row. */
  cols?: number
  /** A menu's list shows this many rows, then scrolls (a long list: 36 scales). */
  maxRows?: number
}

/**
 * A two-state switch of the panel, as `switchOverlay` names it: a set of choices (a mode toggle, a
 * page's enable in the tabs or the strip), or the power button.
 */
export type ModulePanelSwitch = { kind: "modes"; modes: ModulePanelModes } | { kind: "power" }

/**
 * The arrow control a parameter is drawn with. Pick it by the parameter, not by habit. A knob's size
 * is its role, the same in every drawer: the group's `hero` (88 px, the module's one primary), `knob`
 * (64 px, every other control) and `knob-s` (38 px, the trims), never smaller.
 * - `knob` (default): 64 px module knob, for continuous sweeps
 * - `stepped`: the module knob with a dot per position, up to 32 positions
 * - `box`: a number box (Param chip), for long discrete ranges and set-and-forget values
 * - `slider` / `vslider`: a horizontal / vertical slider, for levels
 * - `knob-s`: a 38 px module knob, for a trim (the Output section, a fine trim)
 * - `keys`: one octave of Keys showing a scale (see ModulePanelKeys), its value the scale's mask
 */
export type ModulePanelControlKind = "knob" | "stepped" | "box" | "slider" | "vslider" | "knob-s" | "keys" | "amount" | "menu"

/**
 * A `menu` control: a button in a knob's place that opens what the host puts in it (a list to pick
 * from), its value's words under it. For a value that is a choice among things a knob can't sweep (a
 * Rate that can follow another dimension). `lit` reads it in the module accent, button and words both,
 * as a module's chosen button (a Rate clocked by another dimension).
 */
export type ModulePanelMenu = {
  /** The button's face ("1/16", "III"). */
  text: string
  /** The words under it; absent, the control's formatted value. */
  sub?: string
  lit?: boolean
  /** What opens: the host's list. Closed on `open` false. */
  content: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

/**
 * A `keys` control: one octave of Keys (from C, 14 px keys) showing a scale. Its value is the
 * scale's mask (12 bits of semitones above the root, bit i = interval i). Editable, a press flips a
 * note and sends the new mask; the root never flips.
 */
export type ModulePanelKeys = {
  /** The root's pitch class, 0 = C. */
  root: number
  mask: number
  editable?: boolean
  /** Pitch classes sounding now, outlined on their keys. */
  held?: readonly number[]
}

export type ModulePanelControl = {
  id: string
  /** How it is drawn (default "knob"). */
  kind?: ModulePanelControlKind
  label: string
  value: number
  defaultValue?: number
  min: number
  max: number
  step?: number
  precision?: number
  /** Logarithmic knob travel, for an exponential parameter. */
  log?: boolean
  /**
   * A symmetric-log knob taper with this knee, in value units (a frequency shift fine within ±10 Hz,
   * kHz at the ends). Wins over `log`. Knobs only: a slider stays linear (or log).
   */
  knee?: number
  /**
   * Where the knob's fill starts. Defaults to "center" when the range crosses 0 (the fill then
   * starts at 0), "start" otherwise.
   */
  origin?: "start" | "center"
  /** Where a centre origin sits, in value units, when 0 or the middle isn't right. */
  originValue?: number
  /** Degrees of knob travel (360 by default). */
  sweep?: number
  /** Snap zone around the origin, as a fraction of the travel from the origin to the end. */
  detent?: number
  /**
   * The part of the travel an automation axis drives, shown on the knob's track: [from, to], or
   * [min, rest, max] for a mapping that moves both ways from where it rests (end ticks at min and max).
   */
  mappedRange?: readonly [number, number] | readonly [number, number, number] | null
  /** Ticks on the knob's rim that the value snaps to within the detent (a normal speed, a stop). */
  marks?: readonly number[] | null
  /** The only values accepted right now, [lo, hi]: the rest of the track is dashed and refused. */
  limit?: readonly [number, number] | null
  /** Why the rest is refused, in the tooltip ("4 × fits the instrument's 16 voices"). */
  limitNote?: string
  /** The most step dots a stepped knob draws (default 32). */
  stepsMax?: number
  /** Applied to every value the control sends, before its callbacks (a value that lands on steps). */
  snap?: (value: number) => number
  /** What the control does, in a sentence: its tooltip (`data-hint` on the knob). */
  hint?: string
  /** A short tag after the caption, in the accent — e.g. what is driving the control. */
  tag?: string
  /** Draw the compass rose, as the navigation knob does: a knob that turns an Orbiter's axis. */
  rose?: boolean
  /** The tag struck through and dimmed: what it names is there but silenced (a muted mapping). */
  tagMuted?: boolean
  /** A word shown in bold after the caption, e.g. which filter the knob is opening. */
  side?: string
  /** Locks this control alone (padlock), on top of the panel's own gate. The value is kept. */
  locked?: boolean
  /** Why it is locked, in its tooltip ("Needs the full track"). */
  lockNote?: string
  /**
   * Changing it rebuilds the sound (an instrument's voice count): it locks, with its padlock, while
   * the panel's `playing` is set. The value is kept.
   */
  structural?: boolean
  /**
   * Not applicable: the parameter exists but the current setting ignores it (a gain on a cut).
   * Dimmed, takes no input, reads "n/a", and keeps its value. Not the padlock: locked means the
   * value can't change right now; this means it doesn't matter right now.
   */
  na?: boolean
  /** Why it doesn't apply, in the tooltip ("not used by cuts or the notch"). */
  naNote?: string
  /**
   * Keeps its place, drawn as nothing: a place several parameters take in turn (Morph or Drive),
   * none of which applies right now. The group's width never changes as they swap.
   */
  empty?: boolean
  format?: (value: number) => string
  /** A `keys` control's scale. */
  keys?: ModulePanelKeys
  /** A `menu` control's button and list. */
  menu?: ModulePanelMenu
  onValueChange?: (value: number) => void
  onValueCommit?: (value: number) => void
}

export type ModulePanelGroup = {
  id: string
  title: string
  /** A glyph before the title (a module glyph's name, or a drawn icon): a body's, on a group of its controls. It goes with the title (a title hidden at Compact hides it). */
  icon?: ModuleGlyphName | React.ReactNode
  /** One or more exclusive choices, drawn as buttons at the top of the group. */
  modes?: ModulePanelModes | readonly ModulePanelModes[]
  /** The choices share the title row, at its right, instead of a row of their own. */
  modesInline?: boolean
  /**
   * The choices as a grid of this many equal columns filling the group (a Utility's switches, two
   * by two): every button and menu takes a cell of the same width, a set of buttons as many cells as
   * it shows, so a hidden set frees its cells. Without it the sets sit in one row.
   */
  modeGrid?: number
  /**
   * Its choices at the left and its controls at their right, in its vertical middle, instead of the
   * controls under the choices: a tall grid of switches beside its knobs (a Utility's), so the knobs
   * keep their size in the smallest drawer.
   */
  modesBeside?: boolean
  /**
   * With the panel's `drawerHeight`, its title shows only from the Medium drawer up: the smallest
   * drawer gives the line to the controls. A plain group or a column strip (whose screen names its
   * page); a foldable, tabbed or flashing group keeps its title. No `drawerHeight`, no hiding.
   */
  titleWhenRoom?: boolean
  /**
   * The module's primary: one 88 px knob leading the group, the value its screen's number shows.
   * One per module at most. Drawn before `controls`.
   */
  hero?: ModulePanelControl
  /** The controls in one knob-wide column instead of a row, e.g. a stepped knob over a number box. */
  stack?: boolean
  /**
   * The controls and switches in these columns, left to right, by id (a control's id, a switch set's
   * id), each column's cells top to bottom in its middle: the order a screen beside it draws them in
   * (a channel: Level, then Pre/Post over Solo, then the sends). An id nothing shows is left out of
   * its column, and an empty column is dropped.
   */
  columns?: readonly (readonly string[])[]
  /**
   * The controls in this many rows (a kit's four knobs as 2 × 2) instead of one, filled row by row.
   */
  rows?: number
  /**
   * The controls in a grid of this many columns, filled row by row (instead of `rows`): rows of
   * three knobs side by side, a row that doesn't fit the drawer at the right of the first.
   */
  cols?: number
  controls: readonly ModulePanelControl[]
  /**
   * Several items that share one editor (an EQ's bands): one page per item. The group shows the
   * selected page's controls, and its own `modes`, `hero` and `controls` are not drawn. Pages
   * are shown as a strip: one column per page with its menu set (as a glyph), its enable set
   * (as a toggle) and its title, which selects it.
   */
  pages?: readonly ModulePanelPage[]
  /** The selected page. Omit it and the group keeps its own selection. */
  page?: number
  onPageChange?: (index: number) => void
  /**
   * Where the strip sits: above the selected page's controls; or "none", no strip at all, for pages
   * picked elsewhere (a kit's pads, picked on the screen): the title reads the group's title and the
   * selected page's ("Pad 01"), with the page's choices at its right. While the screen can't pick
   * (hidden, or the panel read-only, disabled or locked) the title row holds a menu of the pages.
   */
  strip?: "top" | "none"
  /**
   * The pages as a tab row instead of a strip, for a few pages that are different things (an LFO
   * and an envelope): each tab is its page's enable toggle and its title, which selects it without
   * switching. The row replaces the group's title; the group is as wide as its widest page.
   */
  tabs?: boolean
  /** The pages' enable toggle, in the strip or the tabs: a hexagon (default) or a square. */
  stripToggle?: "hexagon" | "square"
  /**
   * Tabs: every page keeps one shape, so nothing moves when the tab changes: the line above the
   * controls is kept when any page has one, and empty places pad the shorter pages.
   */
  steady?: boolean
  /** Tabs: "selected" names only the selected tab; the others show their icon (the name in their tooltip). */
  tabLabels?: "selected"
  /**
   * The group folds to a thin column (34 px): its title read bottom to top, and under it the tags
   * of its controls (the axes driving them), so a folded group never hides a mapping. Pressing the
   * column opens it; pressing the open group's title folds it. Folded at first.
   */
  collapsible?: boolean
  /** Open or folded, for a host that keeps it. Omit it and the group keeps its own. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /**
   * What the module is doing now, read in the title row while the screen is hidden (the smallest
   * drawer): a thin bar and a number, e.g. a compressor's gain reduction. With the screen shown the
   * screen says it, so it isn't drawn.
   */
  reading?: ModulePanelReading
  /**
   * A light after the title: a faint square at rest, lit in the accent while true (a Range that
   * just dropped a note). Its place is always kept, so nothing moves when it lights. Not a button.
   */
  flash?: boolean
  /**
   * One short line under the group's choices, while there is something to say about them (a mod
   * wheel set to fade an LFO in: how loud the LFO is at rest). Empty or absent: no line.
   */
  hint?: string
  /**
   * The hint always takes this many lines, no more and no less (longer text is cut with an ellipsis):
   * for a hint that changes with the choice (a description of what is picked), so picking never
   * changes the group's height or how the drawer lays the groups out.
   */
  hintLines?: number
  /** An envelope drawn with the group's controls (see ModulePanelEnvelope): an amp or a filter's ADSR. */
  envelope?: ModulePanelEnvelope
  /**
   * Like items as a table, every row in view (ModuleRows): an FM synth's operators. Drawn under the
   * group's choices, before its envelope and controls; its cells and switches are ordinary controls
   * and choices, so a folded group still shows their axis tags.
   */
  table?: ModuleRowsTable
  /** The group's width, px, when its contents should not set it (room kept for a hint's longest line). */
  width?: number
  /**
   * Tabs: each page's hint (from a 296 px drawer up: a shorter one has no line for it), its line above
   * and its envelope or wave are one block, centred between
   * the tab line and the controls row, and the controls row is held `row` px tall on every page, so
   * the graph stays put when the tab changes (an LFO tab beside envelope tabs). Grown, the graphs
   * take a fixed share of the room over the smallest drawer.
   */
  center?: { row: number }
  /**
   * An on / off switch at the right of the title row, for a group that is a part of the module the
   * author turns on or off as a whole (a device's Panel in the Visual step). Off dims the group's
   * choices and controls, which stay editable: what is picked while off comes back when it is on.
   */
  power?: {
    on: boolean
    onToggle?: () => void
    /** Its accessible name (default: the group's title). */
    label?: string
  }
}

/**
 * An ADSR envelope as a module group control (ModuleEnvelope): the library Envelope's three points
 * over four ordinary parameters, each with its own default, mapping and number box. Or an AD (two
 * stages): a rise and a fall back to 0, whatever the key does (a filter envelope every strike restarts).
 */
export type ModulePanelEnvelope = (
  | {
    /** Attack, decay, sustain, release, in that order. A time stage with `log` travels on its log scale. */
    stages: readonly [ModulePanelControl, ModulePanelControl, ModulePanelControl, ModulePanelControl]
    /**
     * The bends of attack, decay and release, in that order: controls from −max to max (−100 … 100 %),
     * 0 straight, + fast at the start, − slow (`curveShape`, the curve the engine plays). Each sloped
     * segment gets a hollow handle at its middle: drag it across the segment to bend it, double-click
     * to straighten it; it fills once bent. Every envelope should pass them; without, it is straight.
     */
    curves?: readonly [ModulePanelControl, ModulePanelControl, ModulePanelControl]
  }
  | {
    /** An AD: attack and decay, a rise and a fall back to 0. */
    stages: readonly [ModulePanelControl, ModulePanelControl]
    /** The bends of attack and decay, as an ADSR's. */
    curves?: readonly [ModulePanelControl, ModulePanelControl]
  }
) & {
  /** Above the group's knob row (default), or beside it. */
  place?: "above" | "side"
  /** The graph's size, px (default 286 × 36: across four knob columns). */
  width?: number
  height?: number
  /**
   * The four values under the graph: on one line, caption then number (default); stacked, the
   * caption over the number; or each a small knob.
   */
  cells?: "inline" | "stacked" | "knobs"
  /**
   * The note it shapes, while one sounds: seconds since it began, and since when it was let go
   * (null while held). A dot follows it along the envelope (an AD runs on whether let go or not; it
   * draws each note from 0, though a shared AD the engine restarts rises from the level it is at).
   */
  note?: { t: number; off: number | null } | null
}

/** A group's live reading: `value` over `min` … `max` fills the bar from the left; `text` is the number. */
export type ModulePanelReading = {
  value: number
  min?: number
  max: number
  /** Pre-formatted ("−6.0 dB"). */
  text: string
  /** Accessible name ("Gain reduction"). */
  label?: string
}

/** One item of a paged group: its title (a band's number), its choices and its controls. */
export type ModulePanelPage = {
  title: string
  /** A glyph before the title in a tab (a module glyph's name, or a drawn icon). */
  icon?: ModuleGlyphName | React.ReactNode
  modes?: ModulePanelModes | readonly ModulePanelModes[]
  hero?: ModulePanelControl
  controls: readonly ModulePanelControl[]
  /** The controls in a grid of this many columns (four lane lengths as 2 × 2) instead of one row. */
  cols?: number
  /**
   * In a panel given its `drawerHeight`, in a drawer shorter than `under` px: the controls in a grid of
   * `cols` columns (a whole number of 1 or more), for a page too tall for the smallest drawer. With
   * `beside`, the grid stands at the right of the page's table (or the group's) instead of under it,
   * its knobs sized to the drawer and their rows (two rows: 30 px at the smallest), and a group with a
   * `width` is that much wider on every page, so a tab switch moves nothing. For plain knobs: a hero,
   * keys or a row menu take more than the room added. `beside` is left out without a table, beside a
   * scrolling table, and in a `center` group; a stacked group has no compact pages.
   */
  compact?: { under: number; cols: number; beside?: boolean }
  /**
   * The page's own envelope (tabs of an amp and a timbre envelope), in place of the group's while it
   * is selected. A page without one shows the group's.
   */
  envelope?: ModulePanelEnvelope
  /** The page's own hint line (see the group's `hint`), in place of the group's while it is selected. */
  hint?: string
  /** The page's waveform (an LFO's cycles), drawn where an envelope would be, in place of the group's. */
  wave?: ModulePanelWave
  /** The page's own table (a matrix a tab), in place of the group's while it is selected. */
  table?: ModuleRowsTable
}

/**
 * A waveform drawn like an envelope (no frame, a faint centre line, the line in the accent): an LFO's
 * cycles. `path` gives the line in a box `width` × `height` px (y down), and while a note plays the
 * mark riding it (a small filled shape).
 */
export type ModulePanelWave = {
  width: number
  height: number
  path: (width: number, height: number) => { d: string; mark?: string }
}

/**
 * The panel's screen, and optionally a second, narrower plot beside it (a modulator next to the
 * response it moves). The two share the screen row and hide together.
 */
export type ModulePanelScreen = ModuleScreenProps & {
  side?: ModuleScreenProps
  /** The side plot's share of the screen row (default 0.36). */
  sideRatio?: number
}

export type ModulePanelProps = {
  className?: string
  /**
   * The module's width in px, when it is more than its controls need: the room goes to the screen.
   * Never less than the controls' own width (nor MODULE_MIN_WIDTH).
   */
  width?: number
  /** The module's name (its real type). */
  name: string
  /** A second line under the name, e.g. a fantasy name or a preset. */
  sub?: string
  /** Where it sits, e.g. "2 of 3". */
  stage?: string
  /**
   * A line about the module itself, in the header's hint (the tooltip on its title), before what
   * the header does when it drags or folds: e.g. how late the module plays its input.
   */
  hint?: string
  kind?: ModuleKind
  /** Drawn in the header instead of the kind glyph, for a module that isn't one of the kinds. */
  icon?: React.ReactNode
  /**
   * The module's category. "one", a one-knob module: the header shows the One badge (the One mark,
   * a circle, and the word One) in the kind glyph's place, and the screen may draw a `scene`. A screen's
   * scene is dropped on any other module, which keeps its plots.
   */
  category?: "one"
  /**
   * The screen is a picture: its `scene` is drawn in place of plots (a MIDI effect's notes), as on a
   * One module.
   */
  picture?: boolean
  /**
   * The drawer's height, 240–400 px, the same for every module in it: the panel takes exactly this
   * height. Header and controls keep their size; the screen gets what is left and hides when that
   * is under 40 px of plot, and the controls then stretch to the bottom. Omit it and the panel is
   * as tall as its content. A module must fit its header and controls in 240 px.
   */
  drawerHeight?: number
  /**
   * The selected module in a chain: its header (or folded column) in the accent, no border. Omit
   * it inside a `selectable`
   * ModuleChain and the chain's selection decides (with `selectionId`).
   */
  focused?: boolean
  /**
   * This module's id in a `selectable` ModuleChain's selection: a press selects it, Shift + a press
   * on its header adds or removes it, ← / → on its header move to the neighbour.
   */
  selectionId?: string
  /**
   * The power (bypass) button. Omit it and the header shows none; `on: false` dims the
   * controls. It only reports the press: bypassing the sound is the host's job.
   */
  power?: {
    on: boolean
    onToggle?: () => void
    label?: string
    /**
     * Driven by something outside the panel (a jam toggle), named here: the button locks and names it
     * in its tooltip. The header shows no letters of its own (they crowded the title); the host's
     * switch overlay carries the mapping.
     */
    lockedBy?: string
  }
  /**
   * A press-once action beside the power, in its face (ModuleHeaderButton): a generator's To piano
   * roll. It shows in the power's corner (alone when there is no power); read-only, disabled, locked or
   * with a driven power it takes no press.
   */
  powerAction?: { icon: string; label: string; hint?: string; onPress?: () => void; disabled?: boolean }
  /**
   * Arm (ModuleArmButton) after the power and its action: the module records into the host's REC.
   * Read-only, disabled or locked it takes no press.
   */
  arm?: { armed: boolean; recording?: boolean; onArmedChange?: (armed: boolean) => void; hint?: string }
  /** Header actions at the right edge, e.g. a menu trigger. */
  actions?: React.ReactNode
  /**
   * Makes the whole header the module's drag surface, for reordering: no handle, the header itself
   * grabs. A press that starts on one of the header's own buttons (power, the actions menu) stays
   * that button's and never reaches `onPointerDown`. The header also takes focus, and `onKeyDown`
   * hears the keys pressed on it (the host decides what they do: select a neighbour, remove the
   * module…). Moving it is the host's job.
   */
  headerDrag?: ModulePanelHeaderDrag
  /**
   * While the host drags this module by its header: it lifts (shadow, a little see-through) and
   * follows the pointer, `offset` px along the chain from where it sits. The host moves it on drop.
   */
  dragging?: { offset: number }
  /**
   * Where a module being dragged would land, next to this one: an accent bar on that edge. The host
   * works out which panel and which side.
   */
  dropMark?: "before" | "after"
  /**
   * Makes the module foldable. The header gets slimmer (30 px) and centres the name, and `sub`
   * replaces the name while the header is hovered; `stage` is not shown. Folded, the module is one
   * column at the drawer's height holding the header's parts (power, kind, name read bottom to top,
   * actions), 28 px wide (44 px on touch). A double-click on the header or the column, anywhere
   * that isn't a button, calls `onToggle`. Folding changes nothing but the view.
   */
  fold?: ModulePanelFold
  /** The screen strip under the header; omit for a module without one. */
  screen?: ModulePanelScreen
  /** Plot height when there is no drawer: s = 64 px, m = 84 px (default). */
  screenSize?: "s" | "m"
  groups?: readonly ModulePanelGroup[]
  /**
   * The module's own controls, drawn in the controls area instead of `groups`, for a module whose
   * controls aren't parameter groups. Measured like the groups, so the drawer height fits it too.
   */
  children?: React.ReactNode
  /**
   * The module's own tiles before its `groups` (a colour row before a group of knobs), in the same
   * row and measured with them. Use ModulePanelTile for each, so they read as groups.
   */
  lead?: React.ReactNode
  /**
   * Drawn over a control (caption, control and value), filling it, e.g. the host's badge for
   * assigning the control to something. The control takes no edits under it. Return nothing to
   * leave the control bare.
   */
  controlOverlay?: (control: ModulePanelControl) => React.ReactNode
  /**
   * The same for the switches: drawn over a set of choices (its buttons or its menu), a page's
   * enable toggle in the tabs or the strip, or the power button, filling it (a little past a small
   * one, so a badge's word fits). The switch takes no press under it. Return nothing to leave it bare.
   */
  switchOverlay?: (target: ModulePanelSwitch) => React.ReactNode
  /**
   * A right-click (or long-press menu) on a control: the host opens its own menu for it, e.g. one to
   * mute, move or remove what drives it. The browser's menu is kept for controls this leaves alone.
   */
  onControlMenu?: (control: ModulePanelControl, event: React.MouseEvent<HTMLElement>) => void
  /** The accent, any CSS color (default: the preset's --highlight, weighted like ModuleScreen's). */
  accent?: string
  /** Passed to every Knob's `colors` (default: the module knob in the panel's accent). */
  knobColors?: string
  /** A voice is playing: structural modes lock until it stops. */
  playing?: boolean
  /**
   * Something the module needs before some of its controls work, as a notice in the header: a
   * padlock, the reason, and the one action that meets it. Lock the controls it holds back with
   * their own `locked`.
   */
  requirement?: ModulePanelRequirement
  /** The requirement's action was pressed. Meeting it is the host's job. */
  onRequirement?: () => void
  /**
   * What the module plays besides its parameters (a sampler's instrument), as a button in the header
   * beside the title: its name, and while it loads a progress line and the percentage, or "Failed"
   * and Retry. The list it opens is the host's (`InstrumentPicker`). Costs the panel no height.
   */
  asset?: ModulePanelAsset
  /** The asset's button was pressed: open (or close) the host's list. */
  onAssetOpen?: () => void
  /** Retry was pressed on a failed asset. */
  onAssetRetry?: () => void
  /**
   * The module is getting ready (its program building) and plays as before until it is: a thin line
   * in the accent sweeps under the header (folded, across its top), and assistive tech hears
   * "Loading" once. Its controls keep working. Costs the panel no height.
   */
  loading?: boolean
  /** Borderless buttons: no outline at rest, the accent fill when on. */
  flat?: boolean
  /**
   * The screen as a column left of the groups, under the header, at the drawer's full height,
   * instead of a strip above them. It shows at every drawer height, Compact included.
   */
  screenSide?: "left"
  /**
   * Each group's content is one block in its vertical middle (its table; or its envelope with its
   * knobs under it; or the line above with its knobs), and its knobs share the free width, at most
   * 112 px a control apart, so a few controls stay together.
   */
  spread?: boolean
  /**
   * The groups' graphs and tables grow with the drawer (`drawerHeight`), so a tall drawer is filled,
   * not padded; knobs keep their sizes. From the Medium drawer (328 px) up `row` menus move to the line
   * above; at every height an envelope takes a share of the room over the smallest drawer (70 % of it
   * below Medium, 45 % from Medium up), and a table's `rowGap` range grows. So in a paged group the
   * envelope sits at the same height on every page.
   */
  grow?: boolean
} & ArrowGateProps &
  Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">

export type ModulePanelAsset = {
  /** What it is, for the button's tooltip ("Instrument"). */
  caption: string
  /** The one in use ("Kawai grand"). */
  name: string
  /** Absent = ready. `room`: loading on this device while a room's peers already play it. */
  state?: "ready" | "loading" | "room" | "failed"
  /** 0 … 1 while it loads. */
  progress?: number
  /** Why it failed, or what the load is ("Loading on this device"): in the tooltip. */
  note?: string
  /** The host's list is open: the button reads pressed. */
  open?: boolean
}

export type ModulePanelRequirement = {
  /** What is missing, in a word or two ("Streamed"). */
  reason: string
  /** The action that meets it ("Load full track"), then what it is doing ("Loading…"). */
  action: string
  /** The whole story, in the notice's tooltip. */
  detail?: string
  /** The action is under way: the button waits and takes no press. */
  busy?: boolean
}

export type ModulePanelHeaderDrag = {
  /** What dragging does, as the header's tooltip and hint (default "Drag to reorder"). */
  label?: string
  /** No dragging (default: a read-only or disabled panel). */
  disabled?: boolean
  onPointerDown?: (event: React.PointerEvent<HTMLDivElement>) => void
  onKeyDown?: (event: React.KeyboardEvent<HTMLDivElement>) => void
  /** The keys `onKeyDown` answers, announced to assistive tech (aria-keyshortcuts), e.g. "ArrowLeft ArrowRight Delete". */
  keys?: string
}

export type ModulePanelFold = {
  folded: boolean
  onToggle?: () => void
}

// A double tap and a tap's slop are the screens' own (one rule for every panel and screen control).
const TAP_SLOP = TAP_SLOP_PX

/** A press on something the header holds that is its own control, not the drag surface. */
const OWN_CONTROL =
  "button, a, input, select, textarea, [role='button'], [role='menuitem'], [role='switch'], [role='checkbox'], [role='radio'], [role='tab'], [role='slider'], [data-no-drag]"

/** The host's handler and the panel's own, both called (host first); a missing one is skipped. */
function both<E>(host: ((event: E) => void) | undefined, own: ((event: E) => void) | undefined) {
  if (!host || !own) return host ?? own
  return (event: E) => {
    host(event)
    own(event)
  }
}

// The module knob in the accent: needle/fill, track, disc, lit step dot, unlit step dot, rim marks.
const knobColorsFor = (accent: string) => `${accent};${fg(22)};${fg(8)};${accent};${fg(25)};${fg(60)}`
const SMALL_KINDS: ReadonlySet<ModulePanelControlKind> = new Set(["knob-s", "vslider"])
const useIsoLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect
// A touch screen gets a 44 px target around a small header button, without changing how it looks.
/** Read by assistive tech, not drawn. */
const VISUALLY_HIDDEN: React.CSSProperties = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }
const TOUCH_TARGET =
  "relative [@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:top-1/2 [@media(pointer:coarse)]:before:left-1/2 [@media(pointer:coarse)]:before:size-11 [@media(pointer:coarse)]:before:-translate-1/2 [@media(pointer:coarse)]:before:content-['']"
// Tabs sit side by side: the target grows only in height, so a toggle and its label never overlap.
const TAB_TOUCH_TARGET =
  "relative [@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:inset-x-0 [@media(pointer:coarse)]:before:top-1/2 [@media(pointer:coarse)]:before:h-11 [@media(pointer:coarse)]:before:-translate-y-1/2 [@media(pointer:coarse)]:before:content-['']"
// The same target on each header action (the host's buttons), not on the row around them.
const ACTIONS_TOUCH_TARGET =
  "[&>*]:relative [@media(pointer:coarse)]:[&>*]:before:absolute [@media(pointer:coarse)]:[&>*]:before:top-1/2 [@media(pointer:coarse)]:[&>*]:before:left-1/2 [@media(pointer:coarse)]:[&>*]:before:size-11 [@media(pointer:coarse)]:[&>*]:before:-translate-1/2 [@media(pointer:coarse)]:[&>*]:before:content-['']"

/** The screen's fixed overhead in the drawer (its frame and padding), and its plot's range. */
export const SCREEN_CHROME = 43
export const PLOT_MIN = 40
/**
 * What a screen over the groups keeps of the drawer before an envelope or a wave grows into it: its
 * smallest plot and its frame. Kept only where that leaves the screen in view: so the screen shows
 * from about the Medium drawer up, and a few px lost (the chain's scroll bar) never hide it; under
 * that, with no screen either way, the graphs grow as before.
 */
const SCREEN_KEEPS = PLOT_MIN + SCREEN_CHROME
const PLOT_MAX = 116

/**
 * One module in a chain, as its panel: a header (power, kind, name, place, actions), the
 * module's screen, and its parameter groups — mode buttons over Knob + ghost Param cells.
 * Pure and controlled, like the arrow controls it is built from: every value comes in,
 * every change goes out through the control's own callbacks.
 */
export function ModulePanel({
  className,
  name,
  sub,
  stage,
  hint,
  kind = "audio-effect",
  icon,
  category,
  picture = false,
  drawerHeight,
  focused: focusedProp,
  selectionId,
  power,
  powerAction,
  arm,
  actions,
  headerDrag,
  dragging,
  dropMark,
  fold: foldProp,
  screen,
  screenSize = "m",
  groups = [],
  children,
  lead,
  controlOverlay,
  switchOverlay,
  onControlMenu,
  accent: accentProp,
  knobColors: knobColorsProp,
  playing = false,
  requirement,
  asset,
  onAssetOpen,
  onAssetRetry,
  loading = false,
  onRequirement,
  flat = false,
  screenSide,
  spread = false,
  grow = false,
  style,
  readOnly = false,
  disabled = false,
  locked = false,
  width,
  ...rest
}: ModulePanelProps) {
  const chainSelection = React.useContext(ModuleChainSelectionContext)
  const selecting = chainSelection && selectionId != null ? chainSelection : null
  const focused = focusedProp ?? (selecting ? selecting.has(selectionId!) : false)
  // In a selectable chain every module folds; the host's own fold, when it keeps one, wins.
  const fold = foldProp ?? (selecting ? { folded: selecting.folded(selectionId!), onToggle: () => selecting.toggleFold(selectionId!) } : undefined)
  // The chain's selection gestures, beside the host's own handlers (which still run).
  const selectProps = selecting ? {
    "data-selection-id": selectionId,
    onPointerDownCapture: both(rest.onPointerDownCapture, (event: React.PointerEvent<HTMLDivElement>) => selecting.press(selectionId!, event)),
    onFocusCapture: both(rest.onFocusCapture, () => selecting.focusIn(selectionId!)),
  } : {}
  const selectKey = selecting ? (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return
    if (!(event.target instanceof Element) || !event.target.matches(MODULE_HEAD)) return
    if (selecting.step(selectionId!, event.key === "ArrowLeft" ? -1 : 1)) event.preventDefault()
  } : undefined
  const accent = accentProp ?? ACCENT
  const knobColors = knobColorsProp ?? knobColorsFor(accent)
  const on = power?.on !== false
  // One object per gate state, so a group whose props didn't change skips its render.
  const gate = React.useMemo(() => ({ readOnly, disabled, locked }), [readOnly, disabled, locked])
  const drag = headerDrag && !(headerDrag.disabled ?? (readOnly || disabled)) ? headerDrag : null
  const header = focused ? `color-mix(in oklch, ${accent} 26%, transparent)` : fg(8)
  const folded = !!fold?.folded
  // Folded, there is nothing to fit; opening again re-measures.
  const besideScreen = screenSide === "left" && !!screen
  // In a drawer the sections stack into columns where they fit; a screen over them would trade its
  // height against theirs, so only a panel with its screen beside them, or none, packs.
  const pack = !!drawerHeight && children == null && groups.length > 1 && (besideScreen || !screen)
  const fit = useDrawerFit(folded ? undefined : drawerHeight, besideScreen, pack, lead != null)
  const tap = React.useRef<{ down: { x: number; y: number } | null; last: { at: number; x: number; y: number } | null; toggled: number }>({ down: null, last: null, toggled: -Infinity })
  // A screen beside the groups has the drawer's whole height: it always shows.
  const showScreen = !!screen && (besideScreen || !fit.drawer || fit.drawer.show)
  // The room the groups grow into, and whether the graphs leave the screen its part of it: only while
  // that keeps a screen in view. Where the screen can't show either way, the graphs take all of it.
  const room = grow && drawerHeight ? Math.max(0, drawerHeight - DRAWER_STOPS.compact) : 0
  const overGroups = !!screen && !besideScreen && room > 0 && !folded
  const [screenKeeps, setScreenKeeps] = React.useState(false)
  // The drawer and the groups' full height at the last try that left no room: not tried again until one changes.
  const failed = React.useRef<{ drawer: number; full: number } | null>(null)
  const full = React.useRef(0)
  // Just switched on: the groups are measured again before the plot is judged (two frames).
  const settling = React.useRef(false)
  const [settled, setSettled] = React.useState(0)
  React.useEffect(() => {
    if (!screenKeeps || typeof requestAnimationFrame === "undefined") return
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        settling.current = false
        setSettled(n => n + 1)
      })
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [screenKeeps])
  useIsoLayoutEffect(() => {
    if (!overGroups || !drawerHeight) {
      if (screenKeeps) setScreenKeeps(false)
      return
    }
    const plot = drawerHeight - fit.size.header - fit.size.controls - SCREEN_CHROME
    if (screenKeeps) {
      if (plot >= PLOT_MIN || settling.current) return
      failed.current = { drawer: drawerHeight, full: full.current }
      setScreenKeeps(false)
      return
    }
    full.current = fit.size.controls
    // What the tallest graph could give back, at the largest share a graph grows with: a try that
    // leaves no room is not made again (`failed`), so guessing high costs one frame, guessing low a screen.
    const share = 0.7
    const back = Math.floor(room * share) - Math.floor(Math.max(0, room - SCREEN_KEEPS) * share)
    const tried = failed.current && failed.current.drawer === drawerHeight && Math.abs(failed.current.full - fit.size.controls) < 0.5
    if (plot + back >= PLOT_MIN && !tried) {
      settling.current = typeof requestAnimationFrame !== "undefined"
      setScreenKeeps(true)
    }
  }, [overGroups, drawerHeight, fit.size.header, fit.size.controls, screenKeeps, room, settled])
  const { side: sideProps, sideRatio, ...mainProps } = screen ?? {}
  // Pictures belong to the One series and to modules that ask for one: every other module keeps its plots.
  const one = category === "one"
  const pictured = one || picture
  const main = pictured || !mainProps.scene ? mainProps : { ...mainProps, scene: undefined }
  const side = pictured || !sideProps?.scene ? sideProps : { ...sideProps, scene: undefined }
  const onDoubleClick = fold?.onToggle ? (event: React.MouseEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest?.(OWN_CONTROL)) return
    // A double tap already toggled it; a browser that also sends the double-click mustn't undo it.
    if (performance.now() - tap.current.toggled < DOUBLE_TAP_MS * 2) return
    fold.onToggle?.()
  } : undefined
  // Touch and pen send no double-click: two quick taps in the same place fold or open.
  const onTapDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") tap.current.down = { x: event.clientX, y: event.clientY }
  }
  const onTapUp = fold?.onToggle ? (event: React.PointerEvent<HTMLDivElement>) => {
    const t = tap.current
    const down = t.down
    t.down = null
    if (event.pointerType === "mouse" || !down || (event.target as Element).closest?.(OWN_CONTROL)) return
    // A drag is not a tap.
    if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > TAP_SLOP) return
    const now = performance.now()
    const last = t.last
    if (last && now - last.at < DOUBLE_TAP_MS && Math.hypot(event.clientX - last.x, event.clientY - last.y) < TAP_SLOP * 3) {
      t.last = null
      t.toggled = now
      fold.onToggle?.()
    } else {
      t.last = { at: now, x: event.clientX, y: event.clientY }
    }
  } : undefined
  // Enter or Space on the focused header (or column) folds or opens it, as a double-click does.
  const onFoldKey = fold?.onToggle ? (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || event.defaultPrevented) return
    if (event.key !== "Enter" && event.key !== " ") return
    event.preventDefault()
    fold.onToggle?.()
  } : undefined
  const dragProps = {
    "data-draggable": drag ? true : undefined,
    // In a selectable chain the header takes the keyboard too, for ← / → between modules.
    tabIndex: drag || fold?.onToggle || selecting ? 0 : undefined,
    "aria-expanded": fold?.onToggle ? !folded : undefined,
    "data-hint": [hint || null, drag ? drag.label ?? "Drag to reorder" : null, fold?.onToggle ? `double-click to ${folded ? "open" : "fold"}` : null].filter(Boolean).join(" · ") || undefined,
    "aria-keyshortcuts": [drag?.keys, fold?.onToggle ? "Enter Space" : null, selecting ? "ArrowLeft ArrowRight" : null].filter(Boolean).join(" ") || undefined,
    onPointerDown: drag?.onPointerDown || onTapUp ? (event: React.PointerEvent<HTMLDivElement>) => {
      if ((event.target as Element).closest?.(OWN_CONTROL)) return
      onTapDown(event)
      drag?.onPointerDown?.(event)
    } : undefined,
    onPointerUp: onTapUp,
    onKeyDown: both(drag?.onKeyDown ? (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.target === event.currentTarget) drag.onKeyDown?.(event)
    } : undefined, onFoldKey),
    onDoubleClick,
  }
  const lift: React.CSSProperties = dragging ? {
    transform: `translateX(${dragging.offset}px)`,
    zIndex: 20,
    opacity: 0.85,
    boxShadow: `0 10px 28px color-mix(in oklab, black 45%, transparent), 0 0 0 1px ${accent}`,
    cursor: "grabbing",
  } : {}
  const dropBar = dropMark && (
    <span
      data-slot="module-panel-drop-mark"
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 z-10"
      style={{ [dropMark === "before" ? "left" : "right"]: 0, width: 3, background: accent }}
    />
  )
  const powerButton = (power || powerAction || arm) && (
    <>
    {power && (
    <Overlaid overlay={switchOverlay?.(POWER)} bleed={4}>
    <ModulePowerButton
      on={on}
      label={power.label ?? "Power"}
      hint={powerHint(power.label ?? "Power", power.lockedBy)}
      disabled={!power.onToggle || !!disabled || !!locked || !!readOnly || !!power.lockedBy}
      onToggle={power.onToggle}
      small={!!fold}
      accent={accent}
    />
    </Overlaid>
    )}
    {powerAction && (
      <ModuleHeaderButton
        icon={powerAction.icon}
        label={powerAction.label}
        hint={powerAction.hint}
        onPress={powerAction.onPress}
        // A power something else drives (`lockedBy`) holds the action too: it switches the module off.
        disabled={!!powerAction.disabled || !!disabled || !!locked || !!readOnly || !!power?.lockedBy}
        small={!!fold}
        accent={accent}
      />
    )}
    {arm && (
      <ModuleArmButton
        armed={arm.armed}
        recording={arm.recording}
        onArmedChange={arm.onArmedChange}
        hint={arm.hint}
        disabled={!!disabled || !!locked || !!readOnly}
        small={!!fold}
      />
    )}
    </>
  )
  const kindMark = icon ?? (one
    ? folded ? <ModuleOneIcon size={13} style={{ color: fg(58) }} /> : <ModuleOneBadge />
    : <ModuleGlyph name={kind} width={15} height={10} style={{ color: fg(58) }} />)
  // One line of title when foldable: the name, and the preset in its place while hovered.
  const swapTitle = (vertical: boolean) => (
    <span className="grid items-center justify-items-center" style={vertical ? { writingMode: "vertical-rl", transform: "rotate(180deg)", maxHeight: "100%" } : { maxWidth: "100%" }}>
      <span
        data-slot="module-panel-name"
        className={cn("max-w-full max-h-full overflow-hidden text-[12px] leading-none font-bold text-ellipsis whitespace-nowrap transition-opacity duration-[180ms] ease-out [grid-area:1/1]", sub && "group-hover/title:opacity-0")}
      >
        {name}
      </span>
      {sub && (
        <span
          data-slot="module-panel-sub"
          className="max-w-full max-h-full overflow-hidden text-[11px] leading-none text-ellipsis whitespace-nowrap opacity-0 transition-opacity duration-[180ms] ease-out [grid-area:1/1] group-hover/title:opacity-100"
        >
          {sub}
        </span>
      )}
    </span>
  )

  const screenStrip = (
    // w-0 + min-w-full: the screen fills the panel but never sets its width, so a
    // longer readout can't widen the module.
    <div data-slot="module-panel-screen" className="flex w-0 min-w-full flex-none gap-0.5 px-0.5 pt-0.5">
      {[main, side].map((plot, i) => plot && (
        <ModuleScreen
          key={i}
          data-side={i === 1 || undefined}
          size={screenSize}
          colors={accentProp ? `${accentProp};var(--foreground)` : undefined}
          {...plot}
          // In a drawer the plot gets what the drawer leaves, whatever the screen asks for.
          plotHeight={fit.drawer ? fit.drawer.plot : plot.plotHeight}
          className={cn("min-w-0", i === 1 && "flex-none", plot.className)}
          style={i === 1 ? { width: `${(sideRatio ?? 0.36) * 100}%`, ...plot.style } : plot.style}
          // The panel's gate always wins over the screen's own.
          readOnly={readOnly || !!plot.readOnly}
          disabled={disabled || !!plot.disabled}
          locked={locked || !!plot.locked}
        />
      ))}
    </div>
  )
  const controlsArea = (
    <Controls ref={fit.controlsRef} on={on} fill={!!drawerHeight} beside={!!besideScreen} grid={fit.layout?.grid}>
    {/* A module with a width keeps it: its flexible tiles share that width, their content never sets it. */}
    <ModuleWidthFixed.Provider value={width != null}>
      {children ?? (lead != null && pack ? <div data-slot="module-panel-lead" className="flex" style={{ gridColumn: 1, gridRow: "1 / -1" }}>{lead}</div> : lead)}
    </ModuleWidthFixed.Provider>
    {children == null && groups.map(group => (
      <PanelGroup
        key={group.id}
        group={group}
        place={fit.layout?.place.get(group.id)}
        accent={accent}
        knobColors={knobColors}
        gate={gate}
        playing={playing}
        flat={flat}
        controlOverlay={controlOverlay}
        switchOverlay={switchOverlay}
        onControlMenu={onControlMenu}
        screenHidden={!showScreen}
        screenInert={readOnly || disabled || locked || !!screen?.readOnly || !!screen?.disabled || !!screen?.locked}
        spread={spread}
        room={room}
        // A screen over the groups keeps its smallest plot before a graph grows into the drawer.
        graphRoom={screenKeeps ? Math.max(0, room - SCREEN_KEEPS) : room}
        grow={grow && !!drawerHeight}
        drawerHeight={drawerHeight}
      />
    ))}
    </Controls>
  )

  // Over the top of the body, so the panel keeps its height while it shows. Its controls keep
  // working, so the panel is not marked busy: a polite status says it once instead.
  const loadingLine = loading && (
    <div data-slot="module-panel-loading" className="pointer-events-none relative h-0 flex-none">
      <span aria-hidden className="ps-loading-line absolute inset-x-0 top-0 h-[2px] overflow-hidden">
        <span style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} />
      </span>
      <span role="status" style={VISUALLY_HIDDEN}>Loading</span>
    </div>
  )

  if (folded) {
    return (
      <div
        data-slot="module-panel"
        data-folded=""
        data-loading={loading || undefined}
        data-focused={focused || undefined}
        data-power={power ? (on ? "on" : "off") : undefined}
        data-dragging={dragging ? true : undefined}
        role="group"
        aria-label={name}
        className={cn("group/title box-border flex w-7 flex-none flex-col items-center gap-2 pt-2 font-sans text-foreground select-none [@media(pointer:coarse)]:w-11", className)}
        {...rest}
        {...dragProps}
        // Folded, the column is the header too: the host's own handlers run alongside the panel's.
        onPointerDown={both(rest.onPointerDown, dragProps.onPointerDown)}
        onPointerUp={both(rest.onPointerUp, dragProps.onPointerUp)}
        onKeyDown={both(both(rest.onKeyDown, dragProps.onKeyDown), selectKey)}
        {...selectProps}
        onDoubleClick={both(rest.onDoubleClick, dragProps.onDoubleClick)}
        style={{
          background: header,
          borderRadius: MODULE_RADIUS,
          height: drawerHeight,
          position: "relative",
          ...(drag ? { cursor: dragging ? "grabbing" : "grab", touchAction: "none" } : {}),
          ...lift,
          ...style,
        }}
      >
        {dropBar}
        {loadingLine}
        {powerButton}
        {kindMark}
        <span className="flex min-h-0 w-full flex-auto justify-center overflow-hidden pt-0.5" style={{ opacity: on ? 1 : 0.45 }}>
          {swapTitle(true)}
        </span>
        {actions && <div data-slot="module-panel-actions" className={cn("flex w-full flex-none flex-col items-stretch pb-1", ACTIONS_TOUCH_TARGET)}>{actions}</div>}
      </div>
    )
  }

  return (
    <div
      data-slot="module-panel"
      data-drawer-height={drawerHeight}
      data-loading={loading || undefined}
      data-focused={focused || undefined}
      data-power={power ? (on ? "on" : "off") : undefined}
      data-dragging={dragging ? true : undefined}
      role="group"
      aria-label={name}
      className={cn("box-border flex w-max flex-none flex-col font-sans text-foreground", drawerHeight && "overflow-hidden", className)}
      {...rest}
      {...selectProps}
      onKeyDown={both(rest.onKeyDown, selectKey)}
      style={{
        background: fg(4.5),
        borderRadius: MODULE_RADIUS,
        minWidth: Math.max(MODULE_MIN_WIDTH, width ?? 0),
        height: drawerHeight,
        position: "relative",
        ...lift,
        ...style,
      }}
    >
      {dropBar}
      <div
        ref={fit.headerRef}
        data-slot="module-panel-header"
        {...dragProps}
        // w-0 + min-w-full, like the screen: the header fills the module but never sets its width, so
        // a longer name, preset, track or loading state truncates there instead of widening the module.
        className={cn("flex w-0 min-w-full flex-none items-stretch", fold && "group/title relative select-none")}
        // A touch drag on the header moves the module, not the page.
        // Its top corners follow the module's.
        style={{ background: header, borderRadius: `${MODULE_RADIUS} ${MODULE_RADIUS} 0 0`, ...(drag ? { cursor: dragging ? "grabbing" : "grab", touchAction: "none" } : {}) }}
      >
        {/* One height for every header, with or without a power button (the button sets 30 px). */}
        <div className="flex min-h-[30px] min-w-0 flex-1 items-center gap-2 px-[9px] py-1.5">
          {powerButton}
          {kindMark}
          {fold && requirement ? (
            // The requirement notice takes the right of the header: the title keeps to its own room.
            <span className="pointer-events-none flex min-w-0 overflow-hidden">{swapTitle(false)}</span>
          ) : fold ? (
            // Centred on the header whatever sits either side; it never takes a press.
            <span className="pointer-events-none absolute top-1/2 left-1/2 flex -translate-1/2 justify-center" style={{ maxWidth: arm ? "calc(100% - 210px)" : "calc(100% - 120px)" }}>
              {swapTitle(false)}
            </span>
          ) : (
            <>
              <span className="flex min-w-0 flex-[0_1_auto] flex-col items-start leading-[1.25]">
                <span className="max-w-full truncate text-[12.5px] font-bold">{name}</span>
                {sub && <span className="max-w-full truncate text-[9px]" style={{ color: fg(55) }}>{sub}</span>}
              </span>
              {stage && (
                <span className="min-w-0 overflow-hidden text-[9px] text-ellipsis whitespace-nowrap" style={{ color: fg(45) }}>
                  {stage}
                </span>
              )}
            </>
          )}
        </div>
        {asset && (
          <AssetButton asset={asset} onOpen={readOnly || disabled ? undefined : onAssetOpen} onRetry={readOnly || disabled ? undefined : onAssetRetry} accent={accent} />
        )}
        {requirement && (
          <Requirement requirement={requirement} onRequirement={readOnly || disabled || locked ? undefined : onRequirement} accent={accent} flat={flat} />
        )}
        {actions && <div data-slot="module-panel-actions" className={cn("flex flex-none items-stretch", ACTIONS_TOUCH_TARGET)}>{actions}</div>}
      </div>
      {loadingLine}
      {besideScreen ? (
        <div data-slot="module-panel-body" className={cn("flex", drawerHeight && "min-h-0 flex-[1_1_auto]")}>
          <SideScreen screen={main} fit={fit.side} size={screenSize} accent={accentProp} gate={gate} />
          {controlsArea}
        </div>
      ) : (
        <>
          {screen && showScreen && screenStrip}
          {controlsArea}
        </>
      )}
    </div>
  )
}

type Gate = Required<ArrowGateProps>

/** A group's reading in its title row: a thin bar filled from the left, then the number. */
function GroupReading({ reading, accent }: { reading: ModulePanelReading; accent: string }) {
  const min = reading.min ?? 0
  const span = reading.max - min
  const share = span > 0 ? Math.max(0, Math.min(1, (reading.value - min) / span)) : 0
  return (
    <span
      data-slot="module-panel-group-reading"
      role="meter"
      aria-label={reading.label}
      aria-valuemin={min}
      aria-valuemax={reading.max}
      aria-valuenow={reading.value}
      aria-valuetext={reading.text}
      className="flex flex-none items-center gap-1.5"
    >
      <span className="relative h-[3px] w-8 overflow-hidden" style={{ background: fg(12) }}>
        <span className="absolute inset-y-0 left-0" style={{ width: `${share * 100}%`, background: accent }} />
      </span>
      <span className="text-[10px] leading-none whitespace-nowrap tabular-nums" style={{ color: share > 0 ? accent : fg(55) }}>
        {reading.text}
      </span>
    </span>
  )
}


const PADLOCK = mark("module-padlock", 11)
/** An option's name in a list: its own, or its label's last part ("Shape · Bell" → "Bell"). */
const nameOf = (option: ModulePanelOption) => option.name ?? option.label.split(" · ").pop() ?? option.label

/**
 * One parameter group as a tile: its title, its choices, then its controls. A paged group shows
 * its pages as a strip, or as tabs in place of its title, and the selected page's controls under a
 * hairline. Memoized, so a screen that redraws often (a live spectrum) doesn't re-render the
 * controls under it.
 */
const PanelGroup = React.memo(function PanelGroup({
  group,
  accent,
  knobColors,
  gate,
  playing,
  flat,
  controlOverlay,
  switchOverlay,
  onControlMenu,
  screenHidden = false,
  screenInert = false,
  spread = false,
  room = 0,
  graphRoom = 0,
  grow = false,
  drawerHeight,
  place,
}: {
  group: ModulePanelGroup
  accent: string
  knobColors: string
  gate: Gate
  playing: boolean
  flat: boolean
  controlOverlay?: (control: ModulePanelControl) => React.ReactNode
  switchOverlay?: ModulePanelProps["switchOverlay"]
  onControlMenu?: ModulePanelProps["onControlMenu"]
  /** The panel shows no screen (the smallest drawer): the group's reading takes its place. */
  screenHidden?: boolean
  /** The screen shows but takes no taps (read-only, disabled or locked, the panel's or its own). */
  screenInert?: boolean
  /** The controls share the tile's free width evenly and sit in its vertical middle. */
  spread?: boolean
  /** Under `grow`: the drawer's height over the smallest, px. */
  room?: number
  /** The part of `room` a graph (an envelope, a wave) may grow into: `room` less what the panel's screen keeps. */
  graphRoom?: number
  /** The panel's `grow`. */
  grow?: boolean
  /** The panel's `drawerHeight`: what a title kept for a taller drawer (`titleWhenRoom`) reads. */
  drawerHeight?: number
  /** Its cell in the controls' grid, when the panel stacks sections into columns. */
  place?: TilePlace
}) {
  const [ownPage, setOwnPage] = React.useState(0)
  const [ownOpen, setOwnOpen] = React.useState(false)
  const open = !group.collapsible || (group.open ?? ownOpen)
  const setOpen = (next: boolean) => {
    if (group.open === undefined) setOwnOpen(next)
    group.onOpenChange?.(next)
  }
  const pages = group.pages?.length ? group.pages : null
  const index = pages ? Math.max(0, Math.min(pages.length - 1, Math.round(group.page ?? ownPage))) : 0
  const select = (i: number) => {
    if (group.page === undefined) setOwnPage(i)
    if (i !== index) group.onPageChange?.(i)
  }
  const page = pages ? pages[index] : null
  // A page too tall for this drawer: its controls in the columns it names there (whole columns only).
  const compactOf = (p: ModulePanelPage | null | undefined) =>
    p?.compact && drawerHeight && drawerHeight < p.compact.under && Number.isInteger(p.compact.cols) && p.compact.cols >= 1 && !group.stack ? p.compact : undefined
  const compact = compactOf(page)
  const tabs = !!pages && !!group.tabs
  const pageSets = toList(page?.modes ?? [])
  // Grown to the Medium drawer: row menus on the line above.
  const big = grow && room >= DRAWER_STOPS.medium - DRAWER_STOPS.compact
  const inRow = (set: ModulePanelModes) => !!set.row && !big
  const onAbove = (set: ModulePanelModes) => !!set.above || (!!set.row && big)
  const ownSets = !page ? toList(group.modes ?? []) : pageSets
  // In tabs, a page's enable set is its tab's toggle and an `above` set has a line of its own; a
  // `row` set sits in the controls row, or on the line above once grown.
  // A stack's `after` sets end its column, under the knobs.
  // In `columns`: each column's cells by id, the switches in them out of the caption's row.
  const columned = group.columns && !page
    ? group.columns.map(ids => ids.flatMap((id): GridCell[] => {
        const control = (group.hero?.id === id ? group.hero : undefined) ?? group.controls.find(c => c.id === id)
        if (control) return [{ control }]
        const set = ownSets.find(m => m.id === id)
        return set ? [{ set }] : []
      })).filter(column => column.length > 0)
    : null
  const columnSets = new Set(columned?.flatMap(column => column.flatMap(cell => (cell.set ? [cell.set] : []))) ?? [])
  // In `columns` the grid draws only its listed cells: an `after` set left out of them keeps the caption's row.
  const afterSets = group.stack && !page && !columned ? ownSets.filter(set => !!set.after) : []
  const sets = tabs ? pageSets.filter(set => !set.enable && !onAbove(set) && !inRow(set)) : ownSets.filter(set => !inRow(set) && !(set.row && big) && !afterSets.includes(set) && !columnSets.has(set))
  const above = tabs ? pageSets.filter(onAbove) : ownSets.filter(set => !!set.row && big)
  const rowSets = ownSets.filter(inRow)
  // Steady tabs keep the line above while any page has one, and pad the controls to the longest page.
  const steady = tabs && !!group.steady
  const keepAbove = steady && pages.some(p => toList(p.modes ?? []).some(onAbove))
  const longest = steady ? Math.max(...pages.map(p => p.controls.length + (p.hero ? 1 : 0))) : 0
  // A page in columns pads only to the tallest page's rows: more cells would add a row.
  const rowsOf = (p: ModulePanelPage) => (p.cols && p.cols > 0 && !group.stack ? Math.ceil((p.controls.length + (p.hero ? 1 : 0)) / p.cols) : 1)
  // …and a compact page is not padded: empty cells would add a row to the drawer it is too tall for.
  const target = compact ? 0 : steady && page?.cols && page.cols > 0 && !group.stack ? Math.min(longest, Math.max(...pages.map(rowsOf)) * page.cols) : longest
  const enable = tabs ? pageSets.find(set => set.enable) : undefined
  // A page switched off stays editable, dimmed, so its amounts can be set before it is on.
  const pageOff = !!enable && enable.value !== "on"
  // A group switched off by its own power stays editable too, dimmed.
  const groupOff = !!group.power && !group.power.on
  const hero = page ? page.hero : group.hero
  const own = [...(hero ? [hero] : []), ...(page ? page.controls : group.controls)]
  const controls = own.length < target
    ? [...own, ...Array.from({ length: target - own.length }, (_, i): ModulePanelControl => ({ id: `steady-${i}`, label: "", value: 0, min: 0, max: 1, empty: true }))]
    : own
  // From the page's own controls: the padding cells must not change its spacing.
  const small = !hero && own.length > 0 && own.every(c => SMALL_KINDS.has(c.kind ?? "knob"))
  // Pages picked elsewhere (on the screen): no strip, the page named in the title row.
  const picked = !!pages && !tabs && group.strip === "none"
  // …and with no screen to pick on (hidden, or its taps off while the panel can't be edited), a page
  // menu there instead. Picking a page edits nothing, so the menu works locked, as the strip does.
  const pickHere = picked && (screenHidden || screenInert)
  const strip = !!pages && !tabs && !picked
  // Tabs and picked pages: as wide as the widest page, so switching never changes the module's width.
  // A group with its own width has that on every page already (and its row may share the width with menus).
  const drawn = (p: ModulePanelPage) => [...(p.hero ? [p.hero] : []), ...p.controls].slice(0, p.cols ?? Infinity)
  const widest = (tabs || picked) && !group.stack && !group.width ? Math.max(...pages.map(p => rowWidth(drawn(p), !!p.hero))) : undefined
  // A page's envelope beside its controls: every page's envelope and row together as wide as the widest.
  const pageEnvelope = (p: ModulePanelPage) => p.envelope ?? group.envelope
  const sideWidest = tabs && pages.some(p => pageEnvelope(p)?.place === "side")
    ? Math.max(...pages.map(p => {
        const e = pageEnvelope(p)
        const row = rowWidth([...(p.hero ? [p.hero] : []), ...p.controls].slice(0, p.cols ?? Infinity), !!p.hero)
        return e?.place === "side" ? (e.width ?? 286) + ENVELOPE_SIDE_GAP + row : Math.max(row, e?.width ?? 0)
      }))
    : undefined
  // A narrow column: a grid of switches over a few stacked controls (a Voice section), close together.
  const narrow = !!group.stack && !!group.modeGrid && !page
  const table = page?.table ?? group.table
  // Beside its table: not in a centred group, whose controls row keeps its own height under the block,
  // and not beside a scrolling table, whose height the column gives it.
  const besideOf = (p: ModulePanelPage | null | undefined) => {
    const c = compactOf(p)
    const t = p?.table ?? group.table
    return c?.beside && t && !t.scroll && !group.center ? c : undefined
  }
  const beside = !!besideOf(page)
  // Every page's, not the selected one's: a tab switch never changes the group's width.
  const besideWidth = Math.max(0, ...(pages ?? []).map(p => { const c = besideOf(p); return c ? BESIDE_GAP + c.cols * CELL_WIDTH.knob + (c.cols - 1) * BESIDE_COLUMN_GAP : 0 }))
  const cols = compact
    ? compact.cols
    : page?.cols && page.cols > 0 && !group.stack
    ? page.cols
    : !page && group.cols && group.cols > 0 && !group.stack
    ? group.cols
    : !page && group.rows && group.rows > 1 && !group.stack && own.length > 1 ? Math.ceil(own.length / group.rows) : null
  // The selected page's table (above), or the group's; folded, every page's.
  const tables = [...(group.table ? [group.table] : []), ...(pages ?? []).flatMap(p => (p.table ? [p.table] : []))]
  if (!open) {
    // Every page's controls, not only the selected one's: folded, no mapping is ever out of sight.
    const envelopeControls = (e: ModulePanelEnvelope | undefined) => [...(e?.stages ?? []), ...(e?.curves ?? [])]
    const all = [
      ...(pages
        ? pages.flatMap(p => [...(p.hero ? [p.hero] : []), ...p.controls, ...envelopeControls(p.envelope)])
        : [...(group.hero ? [group.hero] : []), ...group.controls]),
      ...envelopeControls(group.envelope),
      ...tables.flatMap(moduleRowsControls),
    ]
    const tags = new Map<string, boolean>()
    for (const c of all) if (c.tag) tags.set(c.tag, (tags.get(c.tag) ?? true) && !!c.tagMuted)
    // A switch a toggle drives (a row's On) is a mapping too.
    for (const set of tables.flatMap(moduleRowsModes)) if (set.lockedBy) tags.set(set.lockedBy, tags.get(set.lockedBy) ?? false)
    return (
      <button
        type="button"
        data-slot="module-panel-group"
        data-folded=""
        aria-expanded={false}
        aria-label={group.title}
        data-hint={`Open ${group.title}`}
        data-mp-tile=""
        data-group-id={group.id}
        className="flex w-[34px] flex-[0_0_auto] cursor-pointer flex-col items-center gap-1.5 pt-2 pb-[9px]"
        style={{ background: fg(4.5), ...(place ? { gridColumn: place.column, gridRow: place.row } : {}) }}
        onClick={() => setOpen(true)}
      >
        <span data-slot="module-panel-group-title" className="rotate-180 text-[10px] whitespace-nowrap [writing-mode:vertical-rl]" style={{ color: fg(55) }}>
          {group.title}
        </span>
        {[...tags].map(([tag, muted]) => (
          <span
            key={tag}
            data-slot="module-panel-group-tag"
            data-muted={muted || undefined}
            className={cn("text-[10px] leading-none font-bold", muted && "line-through opacity-50")}
            style={{ color: accent }}
          >
            {tag}
          </span>
        ))}
      </button>
    )
  }
  // A plain group's title only (a fold button, a page's name or an activity light keep theirs).
  const titleHidden = !!group.titleWhenRoom && !!drawerHeight && drawerHeight < DRAWER_STOPS.medium && !tabs && !group.collapsible && group.flash === undefined
  const titleText = titleHidden ? "" : page && strip ? stripTitle(group.title, page) : page && picked && !pickHere ? pageTitle(group.title, page) : group.title
  // An untitled group (a one-knob module's only one) takes no line for its title.
  const title = !titleText ? null : group.collapsible ? (
    <button
      type="button"
      data-slot="module-panel-group-title"
      aria-expanded
      data-hint={`Fold ${group.title}`}
      className="cursor-pointer text-left text-[10px] whitespace-nowrap"
      style={{ color: fg(55) }}
      onClick={() => setOpen(false)}
    >
      {group.icon !== undefined && <span className="mr-1 inline-flex align-middle">{isModuleGlyph(group.icon) ? <ModuleGlyph name={group.icon} width={15} height={10} /> : group.icon}</span>}
      {titleText} ‹
    </button>
  ) : (
    <span data-slot="module-panel-group-title" className="inline-flex items-center gap-1 text-[10px] whitespace-nowrap" style={{ color: fg(55) }}>
      {group.icon !== undefined && (isModuleGlyph(group.icon) ? <ModuleGlyph name={group.icon} width={15} height={10} /> : group.icon)}
      {titleText}
    </span>
  )
  // Beside the knobs only in a plain row: a centred block or a side envelope keeps them in the caption's row.
  const modesBeside = !!group.modesBeside && !pages && !group.center && group.envelope?.place !== "side" && sets.length > 0
  const modeSets = sets.length > 0 && <ModeSets sets={sets} accent={accent} gate={gate} playing={playing} flat={flat} overlay={switchOverlay} off={groupOff} grid={group.modeGrid} />
  const reading = screenHidden && group.reading && !tabs && !strip ? <GroupReading reading={group.reading} accent={accent} /> : null
  const flash = group.flash !== undefined && (
    <span
      data-slot="module-panel-group-flash"
      data-lit={group.flash || undefined}
      aria-hidden="true"
      className="size-[5px] flex-none"
      style={{ background: group.flash ? accent : fg(18) }}
    />
  )
  const flashed = flash && title ? <span className="flex items-center gap-1.5">{title}{flash}</span> : title
  const power = group.power && (
    <Switch
      data-slot="module-panel-group-power"
      checked={group.power.on}
      onCheckedChange={() => group.power?.onToggle?.()}
      disabled={gate.readOnly || gate.disabled || gate.locked || !group.power.onToggle}
      aria-label={group.power.label ?? group.title}
      className="ml-auto"
    />
  )
  const pageMenu = pickHere && (
    <ModeMenu
      modes={{
        label: group.title || "Page",
        value: String(index),
        options: pages.map((p, i) => ({ value: String(i), label: pageTitle(group.title, p), text: p.title, name: p.title })),
        onValueChange: value => select(Number(value)),
        maxRows: 8,
      }}
      accent={accent}
      gate={{ ...gate, readOnly: false, disabled: false, locked: false }}
      held={false}
    />
  )
  const named = pageMenu ? <span className="flex items-center gap-1">{flashed}{pageMenu}</span> : flashed
  const titled = power ? <div className="flex items-center gap-2">{named}{power}</div> : named
  const baseEnvelope = page?.envelope ?? group.envelope
  // Grown: the envelope takes a share of the room over the smallest drawer (less once the knobs took
  // theirs; a centred group's knob row keeps one height, so its graph takes the same share always).
  const share = group.center && tabs ? CENTER_GROWTH : big ? 0.45 : 0.7
  const envelope = baseEnvelope && grow && graphRoom > 0
    ? { ...baseEnvelope, height: (baseEnvelope.height ?? 36) + Math.floor(graphRoom * share) }
    : baseEnvelope
  const wave = page?.wave && !page.envelope
    ? (grow && graphRoom > 0 ? { ...page.wave, height: page.wave.height + Math.floor(graphRoom * share) } : page.wave)
    : undefined
  const hint = page?.hint ?? group.hint
  // Spread: the group's content is one block in its vertical middle. The block starts with the line
  // above, the table or the envelope, whichever comes first; the knobs end it.
  const leadsBlock = spread && !strip
  const blockStart = leadsBlock ? (table || (envelope && envelope.place !== "side") ? "table" : above.length > 0 || keepAbove ? "above" : "row") : null
  const knobs = columned ? (
    <div
      data-slot="module-panel-columns"
      className="my-auto flex items-center justify-center"
      style={{ columnGap: COLUMNS_GAP_X, ...(pageOff || groupOff ? { opacity: 0.4 } : {}) }}
    >
      {columned.map((column, x) => (
        <div key={x} data-column={x} className="flex flex-col items-center justify-center gap-1.5">
          {column.map(cell => cell.control ? (
            <ControlCell
              key={cell.control.id}
              control={cell.control}
              hero={false}
              accent={accent}
              knobColors={knobColors}
              gate={{ ...gate, locked: gate.locked || !!cell.control.locked || (playing && !!cell.control.structural) }}
              overlay={controlOverlay?.(cell.control)}
              onMenu={onControlMenu}
            />
          ) : (
            <Overlaid key={cell.set!.id ?? cell.set!.label} overlay={switchOverlay?.(modesSwitch(cell.set!))}>
              <Modes modes={cell.set!} accent={accent} gate={gate} held={isHeld(cell.set!, playing)} />
            </Overlaid>
          ))}
        </div>
      ))}
    </div>
  ) : (
    <div
      className={cn(
        rowSets.length > 0 || spread ? "" : "mt-auto",
        cols
          ? cn("grid items-end justify-center", small ? "gap-x-1 gap-y-1.5" : "gap-x-2.5 gap-y-1.5")
          : group.stack
            ? cn("flex flex-col items-center", narrow ? "gap-[5px]" : "gap-[9px]")
            // Menus in the row take their share of the width: the knobs close up to the narrow gap.
            : cn("flex items-end", spread ? "flex-[1_1_auto] items-center justify-evenly" : "justify-center", small ? (spread ? "gap-2" : "gap-1") : strip ? "gap-3" : rowSets.length > 0 ? "gap-2" : spread ? "gap-3.5" : "gap-2.5"),
        strip && !beside && "border-t pt-1.5",
      )}
      style={{
        ...(strip ? { borderColor: fg(10) } : {}),
        ...(pageOff || groupOff ? { opacity: 0.4 } : {}),
        // Spread, the knobs share the width, at most 112 px a control apart: a few stay together.
        ...(spread && !cols && !group.stack ? { maxWidth: controls.length * SPREAD_MAX_PER_CONTROL } : {}),
        // A column is never narrower than a knob's cell: a small knob's caption needs it too.
        ...(cols ? { gridTemplateColumns: `repeat(${cols}, minmax(${CELL_WIDTH.knob}px, max-content))`, justifyItems: "center" } : {}),
        // Beside an envelope the pair carries the width; a page without one there still keeps it.
        minWidth: compact ? undefined : sideWidest === undefined ? widest : envelope?.place === "side" ? undefined : sideWidest,
      }}
    >
      {controls.map(control => (
        <ControlCell
          key={control.id}
          control={control}
          hero={control === hero}
          accent={accent}
          knobColors={knobColors}
          gate={{ ...gate, locked: gate.locked || !!control.locked || (playing && !!control.structural) }}
          overlay={controlOverlay?.(control)}
          onMenu={onControlMenu}
        />
      ))}
      {afterSets.map(set => (
        // Wrapped into two columns: a whole row under the knobs, not a cell beside the last one.
        <div key={set.id ?? set.label} className="flex justify-center" style={cols ? { gridColumn: "1 / -1" } : undefined}>
          <Overlaid overlay={switchOverlay?.(modesSwitch(set))}>
            <Modes modes={set} accent={accent} gate={gate} held={isHeld(set, playing)} />
          </Overlaid>
        </div>
      ))}
    </div>
  )
  // The controls row: its menus (a `row` set: caption over menu), then the knobs. Spread, it ends the
  // centred block: right under what starts it, or centred itself when it is all there is.
  // Spread with nothing for the row (a group that is all table): no row at all, so the block centres.
  const row = rowSets.length === 0 && controls.length === 0 && spread ? null : rowSets.length === 0 && !spread ? knobs : (
    <div
      data-slot="module-panel-row"
      className={cn("flex items-end justify-center gap-3", !spread && "mt-auto")}
      style={!spread ? undefined : strip ? { marginTop: "auto", marginBottom: "auto" } : { marginTop: blockStart === "row" ? "auto" : 6, marginBottom: "auto" }}
    >
      {rowSets.map(set => (
        <span key={set.id ?? set.label} data-slot="module-panel-row-menu" className="flex flex-none flex-col items-center gap-[3px] self-stretch" style={pageOff || groupOff ? { opacity: 0.4 } : undefined}>
          <span className="text-[9.5px] leading-[13px] whitespace-nowrap" style={{ color: fg(55) }}>{set.label}</span>
          <span className="flex flex-1 items-center">
            <Overlaid overlay={switchOverlay?.(modesSwitch(set))}>
              <Modes modes={set} accent={accent} gate={gate} held={isHeld(set, playing)} />
            </Overlaid>
          </span>
        </span>
      ))}
      {knobs}
    </div>
  )
  const envelopeEl = envelope && (
    <ModuleEnvelope
      envelope={envelope}
      accent={accent}
      playing={playing}
      readOnly={gate.readOnly}
      disabled={gate.disabled}
      locked={gate.locked}
      controlOverlay={controlOverlay}
      onControlMenu={onControlMenu}
    />
  )
  const waveEl = wave && <ModuleWave wave={wave} accent={accent} />
  // Tabs with a held controls row: the hint, the line above and the graph as one centred block.
  const centered = !!group.center && tabs
  // A short drawer has no line to spare over a centred block: its hint waits for a taller one.
  const hintEl = hint && !(centered && !!drawerHeight && drawerHeight < CENTRED_HINT_MIN_DRAWER) && (
    <span
      data-slot="module-panel-group-hint"
      className="w-0 min-w-full self-stretch text-[9.5px] leading-[1.35] text-pretty"
      style={{
        color: fg(66),
        ...(group.hintLines
          ? { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: group.hintLines, overflow: "hidden", minHeight: `calc(${group.hintLines} * 1.35 * 9.5px)` }
          : {}),
      }}
    >
      {hint}
    </span>
  )
  const aboveEl = (above.length > 0 || keepAbove) && (
    <div
      data-slot="module-panel-above"
      className="flex min-h-6 items-center gap-3.5"
      style={{ ...(pageOff || groupOff ? { opacity: 0.4 } : {}), ...(blockStart === "above" && !centered ? { marginTop: "auto" } : {}) }}
    >
      {above.map(set => (
        <span key={set.label} className="flex items-center gap-1.5">
          {/* A menu says what it sets; buttons show their choices. */}
          {set.menu && <span className="text-[9.5px] whitespace-nowrap" style={{ color: fg(55) }}>{set.label}</span>}
          <Overlaid overlay={switchOverlay?.(modesSwitch(set))}>
            <Modes modes={set} accent={accent} gate={gate} held={isHeld(set, playing)} />
          </Overlaid>
        </span>
      ))}
    </div>
  )
  // A page's own table (a matrix a tab) starts right under its tabs, in every panel: a block in the
  // group's vertical middle would sit at a different height from one module to the next.
  const tableEl = table && (
    <div
      className={cn("flex justify-center", table.scroll && "min-h-0 flex-[0_1_auto]")}
      style={{ ...(groupOff ? { opacity: 0.4 } : {}), ...(blockStart === "table" && !centered && !page?.table && !beside ? { marginTop: "auto", ...(controls.length === 0 && rowSets.length === 0 ? { marginBottom: "auto" } : {}) } : {}) }}
    >
      <ModuleRows
        table={table}
        accent={accent}
        playing={playing}
        room={room}
        controlOverlay={controlOverlay}
        switchOverlay={switchOverlay}
        onControlMenu={onControlMenu}
        {...gate}
      />
    </div>
  )
  // The envelope above the controls, or the page's wave in its place.
  const graphEl = ((envelope && envelope.place !== "side") || waveEl) && (
    <div className="flex justify-center" style={{ ...(groupOff ? { opacity: 0.4 } : {}), ...(blockStart === "table" && !table && !centered ? { marginTop: "auto" } : {}) }}>
      {envelope && envelope.place !== "side" ? envelopeEl : waveEl}
    </div>
  )
  return (
    <div
      role="group"
      data-slot="module-panel-group"
      data-stack={group.stack || undefined}
      data-paged={pages ? "" : undefined}
      data-tabs={tabs || undefined}
      aria-label={group.title}
      data-mp-tile=""
      data-group-id={group.id}
      className={cn("flex flex-col gap-1.5 px-[11px] pt-2 pb-[9px]", group.width ? "flex-none" : "flex-[1_0_auto]")}
      style={{
        background: fg(4.5),
        // Stacked, a fixed width is only its least: it fills its column like its neighbours.
        ...(group.width ? { [place?.stacked ? "minWidth" : "width"]: group.width + besideWidth } : {}),
        ...(place ? { gridColumn: place.column, gridRow: place.row } : {}),
      }}
    >
      {tabs ? (
        // The hairline runs right under the tabs.
        <div className="flex items-center justify-between gap-2 border-b" style={{ borderColor: fg(10) }}>
          <div className="flex min-w-0 items-center gap-1">
            {group.collapsible && (
              // Tabs take the title's place, so the fold arrow stands before them.
              <button
                type="button"
                data-slot="module-panel-group-fold"
                aria-expanded
                aria-label={`Fold ${group.title}`}
                data-hint={`Fold ${group.title}`}
                className="flex h-6 w-4 flex-none cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[10px]"
                style={{ color: fg(55) }}
                onClick={() => setOpen(false)}
              >
                ‹
              </button>
            )}
            <Tabs group={group} pages={pages} index={index} select={select} accent={accent} gate={gate} playing={playing} overlay={switchOverlay} />
          </div>
          {modeSets}
          {power}
        </div>
      ) : (group.modesInline && !pages) || picked ? (
        <div className="flex items-center justify-between gap-2">
          {titled}
          {modeSets}
        </div>
      ) : (
        <>
          {reading ? (
            // w-0 + min-w-full: a live reading ("0.0 dB" → "12.5 dB") never widens its group.
            <div className="flex w-0 min-w-full items-center justify-between gap-2">
              {titled}
              {reading}
            </div>
          ) : titled}
          {strip ? (
            <div style={groupOff ? { opacity: 0.4 } : undefined}>
              <Strip group={group} pages={pages} index={index} select={select} accent={accent} gate={gate} playing={playing} overlay={switchOverlay} />
            </div>
          ) : modesBeside ? null : modeSets}
        </>
      )}
      {centered ? (
        <>
          <div data-slot="module-panel-centred" className="flex flex-1 flex-col justify-center gap-1.5">
            {hintEl}
            {aboveEl}
            {tableEl}
            {graphEl}
          </div>
          <div data-slot="module-panel-centred-row" className="flex flex-none items-end justify-center" style={{ height: group.center!.row, ...(envelope?.place === "side" ? { gap: ENVELOPE_SIDE_GAP } : {}) }}>
            {envelope?.place === "side" && envelopeEl}
            {row}
          </div>
        </>
      ) : (
        <>
          {hintEl}
          {aboveEl}
          {beside ? (
            // A short drawer: the table and the page's knobs side by side, centred in what is left.
            <div data-slot="module-panel-beside" className="my-auto flex items-center justify-between" style={{ gap: BESIDE_GAP }}>
              {tableEl}
              <div className="flex flex-none">{row}</div>
            </div>
          ) : tableEl}
          {graphEl}
          {envelope?.place === "side" ? (
            <div className="mt-auto flex items-end" style={{ gap: ENVELOPE_SIDE_GAP, minWidth: sideWidest, ...(groupOff ? { opacity: 0.4 } : {}) }}>
              {envelopeEl}
              {beside ? null : row}
            </div>
          ) : beside ? null : modesBeside ? (
            <div data-slot="module-panel-modes-beside" className="my-auto flex items-center justify-center gap-3.5">
              {modeSets}
              {row}
            </div>
          ) : row}
        </>
      )}
    </div>
  )
})

/** Between a table and the knobs a short drawer puts beside it (`ModulePanelPage.compact`), px. */
const BESIDE_GAP = 12
/** Between the columns of knobs beside a table, px (the grid's own gap). */
const BESIDE_COLUMN_GAP = 10
/** The shortest drawer, px, where a centred block has a line for its hint over the graph. */
const CENTRED_HINT_MIN_DRAWER = 296

/** Between an envelope placed beside its controls and them, px. */
const ENVELOPE_SIDE_GAP = 12

/** A centred group's graphs grow by this share of the room over the smallest drawer (34 → 120 px at Full). */
const CENTER_GROWTH = 0.65

/** A page's waveform: drawn like an envelope, no frame, a faint centre line, the line and its mark in the accent. */
function ModuleWave({ wave, accent }: { wave: ModulePanelWave; accent: string }) {
  const { width, height } = wave
  const { d, mark } = wave.path(width, height)
  return (
    <svg data-slot="module-panel-wave" aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block flex-none overflow-visible">
      <line x1={0} x2={width} y1={height / 2} y2={height / 2} stroke={fg(12)} strokeWidth={1} />
      <path d={d} fill="none" stroke={accent} strokeWidth={1.5} strokeLinejoin="round" />
      {mark && <path data-slot="module-panel-wave-mark" d={mark} fill={accent} />}
    </svg>
  )
}

/** Spread: the most room a control's place takes in a row, px. */
const SPREAD_MAX_PER_CONTROL = 112


/** Between a group's `columns`, px. */
const COLUMNS_GAP_X = 14
/** Under this knob size a sized cell's caption and value close up to their text (`tight`). */
const TIGHT_KNOB = 40

/** One cell of a group's `columns`: a control or a switch set. */
type GridCell = { control?: ModulePanelControl; set?: ModulePanelModes }

/** Each control's cell width, px, as ControlCell draws it. */
const CELL_WIDTH: Readonly<Record<ModulePanelControlKind, number>> = {
  knob: 64, stepped: 64, box: 64, slider: 64, vslider: 40, "knob-s": 40, keys: 100, amount: 40, menu: 64,
}
/** A row of controls' width, px: its cells and the gaps ControlCell's row puts between them. */
function rowWidth(controls: readonly ModulePanelControl[], hasHero: boolean) {
  if (!controls.length) return 0
  const small = !hasHero && controls.every(c => SMALL_KINDS.has(c.kind ?? "knob"))
  // A menu stays a menu in the hero's place: its own width, not the hero knob's.
  const cells = controls.reduce((sum, c, i) => sum + (hasHero && i === 0 && c.kind !== "menu" ? 108 : CELL_WIDTH[c.kind ?? "knob"]), 0)
  return cells + (controls.length - 1) * (small ? 4 : 10)
}

/**
 * The pages as tabs: each tab its page's enable toggle (which also selects it) and its title,
 * which selects it without switching. The selected tab sits on a faint wash. Structural toggles
 * lock while a voice plays, with one padlock after the tabs, its place always kept.
 */
function Tabs({
  group,
  pages,
  index,
  select,
  accent,
  gate,
  playing,
  overlay,
}: {
  group: ModulePanelGroup
  pages: readonly ModulePanelPage[]
  index: number
  select: (i: number) => void
  accent: string
  gate: Gate
  playing: boolean
  overlay?: ModulePanelProps["switchOverlay"]
}) {
  const shape = group.stripToggle === "square" ? SQUARE : HEXAGON
  const inert = gate.readOnly || gate.disabled || gate.locked
  const enables = pages.map(p => toList(p.modes ?? []).find(set => set.enable))
  const held = enables.some(set => isHeld(set, playing))
  // Its place is kept only where a tab's toggle can lock.
  const lockable = enables.some(set => set && (set.structural || set.lockedBy || set.locked))
  return (
    <div data-slot="module-panel-tabs" className="flex items-center gap-1.5">
      {pages.map((p, i) => {
        const enable = enables[i]
        const selected = i === index
        const on = enable?.value === "on"
        const enableHeld = isHeld(enable, playing)
        const enableInert = inert || enableHeld || !enable?.onValueChange
        const state = `${p.title} · ${on ? "on, switch off" : "off, switch on"}`
        return (
          <div
            key={p.title}
            data-slot="module-panel-tab"
            data-selected={selected || undefined}
            className="flex h-6 items-center gap-[3px] px-1.5 text-[10.5px] whitespace-nowrap"
            style={{ background: selected ? fg(7) : "transparent", color: selected ? "var(--foreground)" : fg(55), fontWeight: selected ? 700 : 400 }}
          >
            {enable && (
              <Overlaid overlay={overlay?.(modesSwitch(enable))} bleed={3} className="self-stretch">
              <button
                type="button"
                data-slot="module-panel-tab-toggle"
                aria-pressed={on}
                aria-disabled={enableInert || undefined}
                aria-label={state}
                data-hint={`${state}${enableHeld && enable ? heldNote(enable) : ""}`}
                onClick={() => {
                  select(i)
                  if (!enableInert) enable.onValueChange?.(on ? "off" : "on")
                }}
                className={cn("-ml-[3px] flex h-full w-[18px] flex-none items-center justify-center border-0 bg-transparent p-0", TAB_TOUCH_TARGET, enableHeld ? "cursor-not-allowed" : "cursor-pointer")}
                style={enableHeld ? { opacity: 0.55 } : undefined}
              >
                <svg aria-hidden="true" width={12} height={12} viewBox="0 0 26 24">
                  <path d={shape} strokeWidth={2} stroke={on ? accent : fg(50)} fill={on ? accent : "transparent"} />
                </svg>
              </button>
              </Overlaid>
            )}
            <button
              type="button"
              data-slot="module-panel-tab-label"
              aria-pressed={selected}
              aria-label={`Show ${p.title}`}
              data-hint={`Show ${p.title}${enable ? (on ? " · on" : " · off") : ""}`}
              onClick={() => select(i)}
              className={cn("flex h-full cursor-pointer items-center border-0 bg-transparent p-0", TAB_TOUCH_TARGET)}
              style={{ font: "inherit", color: "inherit" }}
            >
              {p.icon !== undefined && (
                <span data-slot="module-panel-tab-icon" aria-hidden="true" className={cn("flex flex-none", (selected || group.tabLabels !== "selected") && "mr-1")}>
                  {isModuleGlyph(p.icon) ? <ModuleGlyph name={p.icon} width={15} height={10} /> : p.icon}
                </span>
              )}
              {(selected || group.tabLabels !== "selected" || p.icon === undefined) && (
                // Keeps its bold width picked or not (a hidden bold copy under it, as a pseudo-element
                // so the label's text stays the title alone): switching tabs never widens the row, its
                // group or its module.
                <span data-text={p.title} className="grid after:invisible after:h-0 after:font-bold after:content-[attr(data-text)] after:[grid-area:1/1]">
                  <span className="[grid-area:1/1]">{p.title}</span>
                </span>
              )}
            </button>
            <DrivenTag by={enable?.lockedBy} accent={accent} />
          </div>
        )
      })}
      {lockable && (
        <span data-slot="module-panel-lock" data-hint={heldTitle(enables, playing)} className="flex" style={{ color: fg(60), visibility: held ? "visible" : "hidden" }}>
          {PADLOCK}
        </span>
      )}
    </div>
  )
}

/** A page's name under its group's: "Pad 01"; the page's alone when the group has no title. */
function pageTitle(title: string, page: ModulePanelPage) {
  return title ? `${title} ${page.title}` : page.title
}

/** A paged group's title names the selected page: "Band 4 · Bell", "Band 1 · Low cut 24 · off". */
function stripTitle(title: string, page: ModulePanelPage) {
  const sets = toList(page.modes ?? [])
  const menu = sets.find(set => set.menu)
  const enable = sets.find(set => set.enable)
  const option = menu?.options.find(o => o.value === menu.value)
  return `${pageTitle(title, page)}${option ? ` · ${nameOf(option)}` : ""}${enable && enable.value !== "on" ? " · off" : ""}`
}

const HEXAGON = "M13 1.5L22.5 7V17L13 22.5L3.5 17V7Z"
const SQUARE = "M4.5 3.5H21.5V20.5H4.5Z"

/**
 * Every page at once, one 40 px column each: its menu set as a borderless glyph menu, its enable
 * set as a toggle (which also selects the page), and its title, which selects it without switching.
 * The selected column is washed. Structural sets lock while a voice plays, with one padlock.
 */
function Strip({
  group,
  pages,
  index,
  select,
  accent,
  gate,
  playing,
  overlay,
}: {
  group: ModulePanelGroup
  pages: readonly ModulePanelPage[]
  index: number
  select: (i: number) => void
  accent: string
  gate: Gate
  playing: boolean
  overlay?: ModulePanelProps["switchOverlay"]
}) {
  const shape = group.stripToggle === "square" ? SQUARE : HEXAGON
  const sets = pages.flatMap(p => toList(p.modes ?? []))
  const held = sets.some(set => isHeld(set, playing))
  const inert = gate.readOnly || gate.disabled || gate.locked
  return (
    <div data-slot="module-panel-strip" className="flex justify-center">
      <div className="flex flex-none items-start gap-1">
        {pages.map((p, i) => {
          const sets = toList(p.modes ?? [])
          const menu = sets.find(set => set.menu)
          const enable = sets.find(set => set.enable)
          const selected = i === index
          const on = enable?.value === "on"
          const enableHeld = isHeld(enable, playing)
          const enableInert = inert || enableHeld || !enable?.onValueChange
          const name = `${group.title} ${p.title}`
            return (
            <div
              key={p.title}
              data-slot="module-panel-strip-column"
              data-selected={selected || undefined}
              className="flex w-10 flex-none flex-col items-center gap-px"
              style={{ background: selected ? fg(7) : "transparent" }}
            >
              {menu && (
                <Overlaid overlay={overlay?.(modesSwitch(menu))}>
                <ModeMenu
                  modes={menu}
                  accent={accent}
                  gate={gate}
                  held={isHeld(menu, playing)}
                  compact
                  align={i >= pages.length / 2 ? "end" : "start"}
                  label={`${name} ${menu.label}`}
                />
                </Overlaid>
              )}
              {enable && (
                <Overlaid overlay={overlay?.(modesSwitch(enable))}>
                <button
                  type="button"
                  data-slot="module-panel-strip-toggle"
                  aria-pressed={on}
                  aria-disabled={enableInert || undefined}
                  aria-label={`${name} · ${on ? "on, switch off" : "off, switch on"}`}
                  data-hint={`${name} · ${on ? "on, switch off" : "off, switch on"}${enableHeld && enable ? heldNote(enable) : ""}`}
                  onClick={() => {
                    select(i)
                    if (!enableInert) enable.onValueChange?.(on ? "off" : "on")
                  }}
                  className={cn("flex h-[22px] w-10 items-center justify-center border-0 bg-transparent p-0", enableHeld ? "cursor-not-allowed" : "cursor-pointer")}
                  style={enableHeld ? { opacity: 0.55 } : undefined}
                >
                  <svg aria-hidden="true" width={22} height={20} viewBox="0 0 26 24">
                    <path d={shape} strokeWidth={1} stroke={on ? accent : fg(45)} fill={on ? accent : "transparent"} />
                  </svg>
                </button>
                </Overlaid>
              )}
              <button
                type="button"
                data-slot="module-panel-strip-tab"
                aria-pressed={selected}
                aria-label={`Show ${name.toLowerCase()}`}
                data-hint={`Show ${name.toLowerCase()}`}
                onClick={() => select(i)}
                className="flex h-3.5 w-10 cursor-pointer items-center justify-center border-0 bg-transparent px-[3px] text-[10.5px] leading-3 tabular-nums"
                style={{ color: selected ? "var(--foreground)" : fg(55), fontWeight: selected ? 700 : 400 }}
              >
                {p.title}
              </button>
              <DrivenTag by={enable?.lockedBy} accent={accent} />
            </div>
          )
        })}
        <span
          data-slot="module-panel-lock"
          data-hint={heldTitle(sets, playing)}
          className="flex self-center"
          style={{ color: fg(60), visibility: held ? "visible" : "hidden" }}
        >
          {PADLOCK}
        </span>
      </div>
    </div>
  )
}

/**
 * A choice as one button showing the current option, which opens the list: borderless, its face
 * (glyph, text or both) and a chevron, washed while the list is open. The button is as wide as its
 * longest face, so nothing shifts when the choice changes. Compact: the glyph and a chevron in a
 * 40 px button (a strip column). An option that can't be picked right now is dimmed, its reason
 * after its name.
 */
function ModeMenu({
  modes,
  accent,
  gate,
  held,
  compact = false,
  align = "start",
  label,
  fill = false,
}: {
  modes: ModulePanelModes
  accent: string
  gate: Gate
  held: boolean
  compact?: boolean
  align?: "start" | "end"
  label?: string
  /** In a mode grid: as wide as its cell. */
  fill?: boolean
}) {
  const inert = gate.readOnly || gate.disabled || gate.locked || held || !modes.onValueChange
  const current = modes.options.find(o => o.value === modes.value) ?? modes.options[0]
  // Inline size and colour: the menu's own item styles size and tint any bare svg.
  const glyph = (option: ModulePanelOption) =>
    isModuleGlyph(option.icon)
      ? <ModuleGlyph name={option.icon} width={18} height={12} style={{ width: 18, height: 12, color: "inherit" }} />
      : option.icon
  if (!current) return null
  const title = `${nameOf(current)}${held ? heldNote(modes) : ""}`
  const face = (option: ModulePanelOption) => (
    <>
      {glyph(option)}
      {option.text && <span className="text-left text-[10.5px] font-bold whitespace-nowrap">{option.text}</span>}
    </>
  )
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild disabled={inert}>
        <button
          type="button"
          data-slot="module-panel-menu"
          data-held={held || undefined}
          aria-label={`${label ?? modes.label}: ${nameOf(current)}`}
          data-hint={title}
          className={cn(
            "flex h-6 items-center border border-transparent bg-transparent disabled:cursor-default data-[state=open]:bg-foreground/10",
            inert ? "cursor-default" : "cursor-pointer",
            compact ? "w-10 justify-center gap-px px-[3px]" : "gap-1 px-1.5",
            fill && "w-full min-w-0 overflow-hidden",
          )}
          style={{ color: "var(--foreground)", opacity: held ? 0.55 : undefined }}
        >
          {compact ? glyph(current) : <StackedFaces options={modes.options} current={current} face={face} className="flex-1" />}
          {chevron(compact ? 7 : 8)}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        sideOffset={2}
        data-slot="module-panel-menu-list"
        className={cn("min-w-[132px] rounded-none border p-0 shadow-none", modes.maxRows && "overflow-y-auto")}
        // A row is 26 px and its hairline: the list shows maxRows of them, then scrolls.
        style={{ ...MENU_LIST_STYLE, ...(modes.maxRows ? { maxHeight: modes.maxRows * 27 + 2 } : {}) }}
      >
        <DropdownMenuRadioGroup
          value={modes.value}
          onValueChange={value => {
            if (value !== modes.value) modes.onValueChange?.(value)
          }}
        >
          {modes.options.map(option => {
            const selected = option.value === modes.value
            return (
              // The design's square mark instead of the menu's dot.
              <DropdownMenuRadioItem
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                // A menu item draws in a portal, out of reach of the host's tooltips: the browser's own title.
                title={option.disabled && option.disabledNote ? `${nameOf(option)} · ${option.disabledNote}` : undefined}
                indicator="none"
                // The picked row's wash only while it isn't the hovered one: the hover's inverted ink
                // needs the hover's own background, or the label vanishes into the wash.
                className="min-h-[26px] gap-[7px] rounded-none px-[9px] py-0 text-[11px] whitespace-nowrap not-focus:data-[state=checked]:bg-(--module-menu-picked)"
                style={{ "--module-menu-picked": fg(7), borderBottom: `1px solid ${fg(7)}` } as React.CSSProperties}
              >
                <span aria-hidden="true" className="size-1.5 flex-none" style={{ background: selected ? accent : "transparent" }} />
                {glyph(option)}
                <span className="flex-1 text-left">{nameOf(option)}</span>
                {option.disabled && option.disabledNote && (
                  <span className="text-[9px]" style={{ color: fg(50) }}>{option.disabledNote}</span>
                )}
              </DropdownMenuRadioItem>
            )
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}


/**
 * Fits a panel to the drawer: measures the header and the controls' natural height, and gives the
 * screen what is left of the drawer height (hidden under 40 px of plot, at most 116).
 */
function useDrawerFit(drawerHeight: number | undefined, beside = false, pack = false, lead = false) {
  const headerRef = React.useRef<HTMLDivElement | null>(null)
  const controlsRef = React.useRef<HTMLDivElement | null>(null)
  // The design's first measure, until the real one lands: a 39 px header, 201 px of controls.
  const [size, setSize] = React.useState({ header: 39, controls: 201 })
  // With `pack`: each section's own size, and the height the controls have, for the columns.
  const [sections, setSections] = React.useState<PackTile[] | null>(null)
  const [room, setRoom] = React.useState(0)

  useIsoLayoutEffect(() => {
    if (!drawerHeight && !beside) return
    const header = headerRef.current
    const controls = controlsRef.current
    if (!header || !controls) return
    const measure = () => {
      const next = { header: header.getBoundingClientRect().height, controls: naturalHeight(controls) }
      setSize(prev => (Math.abs(prev.header - next.header) < 0.5 && Math.abs(prev.controls - next.controls) < 0.5 ? prev : next))
      if (pack) setRoom(innerHeight(controls))
    }
    // The sections' own sizes change with their content, not with the drawer: measured when this runs
    // (a new drawer height) and when the content changes, never on every resize of a drag.
    const measureSections = () => {
      if (!pack) return
      const next = measureTiles(controls)
      setSections(prev => (prev && sameTiles(prev, next) ? prev : next))
    }
    measure()
    measureSections()
    if (typeof ResizeObserver === "undefined") return
    // Watch the header, the row, each tile and what is in each tile: a tile stretched to the
    // drawer keeps its own box when its content changes, so the content is what has to be watched.
    const ro = new ResizeObserver(measure)
    const watch = () => {
      ro.disconnect()
      ro.observe(header)
      ro.observe(controls)
      for (const tile of Array.from(controls.children)) {
        ro.observe(tile)
        for (const part of Array.from(tile.children)) ro.observe(part)
      }
    }
    watch()
    // Groups or body parts added, removed or replaced: watch the new ones and measure again.
    // Overlays sit on top of their control (absolute), so their churn can't change the fit.
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(records => {
      if (records.every(overlayOnly)) return
      watch()
      measure()
      measureSections()
    })
    mo?.observe(controls, { childList: true, subtree: true })
    return () => {
      ro.disconnect()
      mo?.disconnect()
    }
    // A new height re-runs this in the same frame (before paint), so the fit never trails the drawer:
    // left to the observers, it lands a frame late while the drawer is dragged.
  }, [drawerHeight, beside, pack])

  const drawer = drawerHeight
    ? (() => {
        const plot = drawerHeight - size.header - size.controls - SCREEN_CHROME
        return { show: plot >= PLOT_MIN, plot: Math.min(PLOT_MAX, Math.max(PLOT_MIN, plot)) }
      })()
    : null
  // A screen beside the groups: its column is the drawer's height under the header (the controls'
  // own height without a drawer), less its padding; the plot gets the rest after the screen's frame.
  // One rule for every module: the screen is 1.5 times as wide as it is tall, so a bigger drawer
  // gives a bigger screen and every screen is landscape. The panel is as wide as the screen and its
  // controls together, so the controls keep their own room beside it.
  const side = beside
    ? (() => {
        const plot = Math.max(PLOT_MIN, (drawerHeight ? drawerHeight - size.header : size.controls) - SIDE_PAD - SCREEN_CHROME)
        return { plot, width: Math.round((plot + SCREEN_CHROME) * SIDE_RATIO) }
      })()
    : null
  const layout = React.useMemo(() => (pack && sections && room > 0 ? gridOf(sections, room, lead) : null), [pack, sections, room, lead])
  return { headerRef, controlsRef, drawer, side, size, layout }
}

/** A section's own size, in reading order. */
type PackTile = { id: string; width: number; height: number; folded: boolean }
/** Where a section sits in the controls' grid; `stacked` when it shares its column. */
type TilePlace = { column: number; row: string; stacked: boolean }
/** The controls' grid when sections stack: its column and row templates. */
type ControlsGrid = { columns: string; rows: string }

const sameTiles = (a: PackTile[], b: PackTile[]) =>
  a.length === b.length && a.every((t, i) => {
    const u = b[i]
    return t.id === u.id && t.folded === u.folded && Math.abs(t.width - u.width) < 0.5 && Math.abs(t.height - u.height) < 0.5
  })

/** An element's height inside its padding. */
function innerHeight(el: HTMLElement) {
  const style = getComputedStyle(el)
  return el.clientHeight - (parseFloat(style.paddingTop) || 0) - (parseFloat(style.paddingBottom) || 0)
}

/** The three properties `measureTiles` lets go of while it reads a section. */
const LOOSE = [["width", "max-content"], ["flex-grow", "0"], ["align-self", "flex-start"]] as const

/**
 * The sections' own sizes: each is let go of the row's (or the grid's) stretch for one reflow, its
 * width and height to its content, read, and given back its own values before anything paints.
 */
function measureTiles(controls: HTMLElement): PackTile[] {
  const els = Array.from(controls.querySelectorAll<HTMLElement>(":scope > [data-group-id]"))
  const saved = els.map(el => LOOSE.map(([name]) => el.style.getPropertyValue(name)))
  for (const el of els) for (const [name, value] of LOOSE) {
    // A section with its own width keeps it.
    if (name !== "width" || !el.style.width) el.style.setProperty(name, value)
  }
  const tiles = els.map(el => {
    const box = el.getBoundingClientRect()
    return { id: el.dataset.groupId ?? "", width: box.width, height: box.height, folded: el.hasAttribute("data-folded") }
  })
  els.forEach((el, i) => LOOSE.forEach(([name], k) => el.style.setProperty(name, saved[i][k])))
  return tiles
}

/** Between two sections, side by side or stacked (the controls' `gap-0.5`), px. */
const PACK_GAP = 2
/** What a stack keeps spare: a stacked column's sections round a few px over their measured sum. */
const PACK_MARGIN = 4

/**
 * The sections in columns: in their order, read down a column then across, each column as many
 * neighbours as fit its height, and of all such splits the narrowest. Folded strips stand alone.
 * The last section (Output) can only end the last column, so it never sits above anything.
 * Returns the columns, each as the index of its first section and the one after its last.
 */
function packColumns(tiles: PackTile[], room: number): [number, number][] {
  const n = tiles.length
  // best[j]: the narrowest width of the first j sections; from[j]: where its last column starts.
  const best = new Array<number>(n + 1).fill(Infinity)
  const from = new Array<number>(n + 1).fill(0)
  best[0] = 0
  for (let j = 1; j <= n; j++) {
    let width = 0
    let height = -PACK_GAP
    for (let i = j - 1; i >= 0; i--) {
      const t = tiles[i]
      width = Math.max(width, t.width)
      height += t.height + PACK_GAP
      const alone = i === j - 1
      if (!alone && (t.folded || tiles[j - 1].folded || height + PACK_MARGIN > room)) break
      const total = best[i] + width + (i > 0 ? PACK_GAP : 0)
      if (total < best[j] - 0.5) {
        best[j] = total
        from[j] = i
      }
    }
  }
  const runs: [number, number][] = []
  for (let j = n; j > 0; j = from[j]) runs.unshift([from[j], j])
  return runs
}

/**
 * The controls as a grid, when any column stacks: one grid column per column of sections, and row
 * lines wherever a stacked column's sections meet. In a column each section gets its own height and
 * an equal share of what is spare, with a 2 px divider, as the columns have. A lone section spans
 * every row. The rows are fractions of the room, so the grid fills it exactly.
 */
function gridOf(tiles: PackTile[], room: number, lead: boolean): { grid: ControlsGrid; place: Map<string, TilePlace> } | null {
  const runs = packColumns(tiles, room)
  if (runs.every(([a, b]) => b - a === 1)) return null
  const at = (y: number) => Math.round(y * 2) / 2
  const lines = new Set([0, at(room)])
  const spans: [number, number][] = []
  for (const [a, b] of runs) {
    if (b - a === 1) continue
    const spare = (room - PACK_GAP * (b - a - 1) - tiles.slice(a, b).reduce((sum, t) => sum + t.height, 0)) / (b - a)
    let y = 0
    for (let i = a; i < b; i++) {
      const end = i === b - 1 ? room : y + tiles[i].height + spare
      spans[i] = [at(y), at(end)]
      lines.add(at(y)).add(at(end))
      y = end + PACK_GAP
    }
  }
  const sorted = [...lines].sort((x, y) => x - y)
  const line = (y: number) => sorted.indexOf(y) + 1
  const place = new Map<string, TilePlace>()
  // A lead (a tile the host puts before the groups) takes the first column.
  const first = lead ? 2 : 1
  runs.forEach(([a, b], c) => {
    for (let i = a; i < b; i++) {
      const stacked = b - a > 1
      place.set(tiles[i].id, { column: c + first, row: stacked ? `${line(spans[i][0])} / ${line(spans[i][1])}` : "1 / -1", stacked })
    }
  })
  const rows = sorted.slice(1).map((y, k) => `minmax(0, ${y - sorted[k]}fr)`).join(" ")
  return { grid: { columns: `repeat(${runs.length + first - 1}, auto)`, rows }, place }
}

/** The side column's padding below the screen (its top is in SCREEN_CHROME). */
const SIDE_PAD = 2
/** The side screen's width to its height. */
/** A drawer screen's width over its height, for every module (the Drum Sequencer's own column too). */
export const SIDE_RATIO = 1.5

/**
 * The screen as a column left of the groups, at the panel's height under the header, as wide as the
 * fit gives it (1.5 times its height, see `useDrawerFit`).
 */
function SideScreen({
  screen,
  fit,
  size,
  accent,
  gate,
}: {
  screen: ModuleScreenProps
  fit: { plot: number; width: number } | null
  size: "s" | "m"
  accent: string | undefined
  gate: Gate
}) {
  const plot = fit?.plot
  const columnWidth = fit?.width ?? Math.round((PLOT_MIN + SCREEN_CHROME) * SIDE_RATIO)
  return (
    <div data-slot="module-panel-screen" data-beside="" className="flex flex-none px-0.5 pt-0.5" style={{ width: columnWidth + 2, paddingBottom: SIDE_PAD }}>
      <ModuleScreen
        size={size}
        colors={accent ? `${accent};var(--foreground)` : undefined}
        {...screen}
        plotHeight={plot ?? screen.plotHeight}
        className={cn("min-w-0 flex-1", screen.className)}
        readOnly={gate.readOnly || !!screen.readOnly}
        disabled={gate.disabled || !!screen.disabled}
        locked={gate.locked || !!screen.locked}
      />
    </div>
  )
}

const OVERLAY_SLOT = '[data-slot="module-panel-overlay"]'

/** A mutation inside a control overlay, or one that only adds / removes an overlay. */
function overlayOnly(record: MutationRecord) {
  const target = record.target instanceof Element ? record.target : record.target.parentElement
  if (target?.closest(OVERLAY_SLOT)) return true
  const nodes = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)]
  return nodes.length > 0 && nodes.every(n => n instanceof Element && n.matches(OVERLAY_SLOT))
}

/**
 * The controls' height before they stretch: the tallest tile's content (its children, the gaps
 * between them and its padding), plus the row's own padding.
 */
function naturalHeight(row: HTMLElement) {
  const px = (value: string) => parseFloat(value) || 0
  const rowStyle = getComputedStyle(row)
  let tallest = 0
  for (const tile of Array.from(row.children) as HTMLElement[]) {
    const style = getComputedStyle(tile)
    const kids = Array.from(tile.children) as HTMLElement[]
    const content = kids.reduce((sum, kid) => sum + kid.getBoundingClientRect().height, 0)
    const gaps = style.display.includes("flex") && style.flexDirection.startsWith("column") ? px(style.rowGap) * Math.max(0, kids.length - 1) : 0
    const own = kids.length ? content + gaps + px(style.paddingTop) + px(style.paddingBottom) : tile.getBoundingClientRect().height
    tallest = Math.max(tallest, own)
  }
  return tallest + px(rowStyle.paddingTop) + px(rowStyle.paddingBottom)
}

/**
 * The controls row: the groups side by side, never wrapping; the module is as wide as they are.
 * In a drawer it fills the height the screen leaves, and the tiles stretch to the bottom.
 */
const Controls = React.forwardRef<HTMLDivElement, { on: boolean; fill: boolean; beside?: boolean; grid?: ControlsGrid; children: React.ReactNode }>(function Controls(
  { on, fill, beside = false, grid, children },
  ref,
) {
  return (
    <div
      ref={ref}
      data-slot="module-panel-groups"
      // Beside a screen the row takes what the screen leaves: 100 % of the body would count the
      // screen's width twice and push the last group out of the panel.
      className={cn("box-border flex w-max items-stretch gap-0.5 p-0.5", beside ? "flex-[1_0_auto]" : "min-w-full", fill && "min-h-0 flex-[1_1_auto]")}
      // Sections stacked into columns: one grid, each section placed in it, so none is drawn anew
      // when the packing changes. The rows' lines are where each column's sections meet.
      style={{ opacity: on ? 1 : 0.45, ...(grid ? { display: "grid", gridTemplateColumns: grid.columns, gridTemplateRows: grid.rows, rowGap: 0 } : {}) }}
    >
      {children}
    </div>
  )
})

/** Each field alike: a cell's control and gate are rebuilt on every render of its group. */
const shallowSame = <T extends object>(a: T, b: T) =>
  a === b || (Object.keys(a).length === Object.keys(b).length && (Object.keys(a) as (keyof T)[]).every(key => a[key] === b[key]))

type ControlCellProps = {
  control: ModulePanelControl
  hero: boolean
  accent: string
  knobColors: string
  gate: Gate
  overlay?: React.ReactNode
  onMenu?: ModulePanelProps["onControlMenu"]
  /** A knob of this many px, in a column at least {@link CONTROL_MIN_WIDTH} wide (a body that sizes its knobs to its drawer). */
  size?: number
}

/** A cell redraws only when what it shows changed, not whenever its group does. */
const sameCell = (a: ControlCellProps, b: ControlCellProps) =>
  shallowSame(a.control, b.control) && shallowSame(a.gate, b.gate) && a.hero === b.hero && a.accent === b.accent
  && a.knobColors === b.knobColors && a.overlay === b.overlay && a.onMenu === b.onMenu && a.size === b.size

/** A sized control's narrowest column: its caption and one-line value fit under a small knob. */
export const CONTROL_MIN_WIDTH = 58
/** From this knob size on, a sized control's caption and value read larger. */
const LARGE_KNOB = 70

/** The panel menus' chevron, `size` px. */
function chevron(size = 8, className = "flex-none") {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" className={className} aria-hidden="true">
      <path d="M1 2.5L4 5.5L7 2.5" fill="none" stroke="currentColor" strokeWidth={1} />
    </svg>
  )
}

/** The panel menus' list look: square, hairline, flat, on the page's own colours. */
const MENU_LIST_STYLE: React.CSSProperties = { background: "var(--background)", color: "var(--foreground)", borderColor: fg(28) }

/**
 * A menu control (`kind: "menu"`): its words on a button that opens the host's list, its value under
 * it. Held (read-only, disabled, locked) it takes no press, and a list open while held closes, telling
 * the host (`onOpenChange(false)`): a host that follows it never sees the list outlive the hold nor
 * come back when it lifts. With nothing to open it only takes no press: a host may open its list
 * before it fills it.
 */
function MenuControl({ control, gate, accent }: { control: ModulePanelControl; gate: Gate; accent: string }) {
  const menu = control.menu
  const lit = !!menu?.lit && !control.na
  // Held: it takes no press, and an open list closes. With nothing to open yet it only takes no press,
  // so a host may open its list before it fills it.
  const held = gate.readOnly || gate.disabled || gate.locked
  const inert = held || !menu?.content
  const [ownOpen, setOwnOpen] = React.useState(false)
  const wanted = menu?.open ?? ownOpen
  const open = wanted && !inert
  // The latest host callback, so closing on a hold never depends on a menu object made anew each render.
  const tell = React.useRef(menu?.onOpenChange)
  tell.current = menu?.onOpenChange
  const controlled = menu?.open !== undefined
  const setOpen = React.useCallback((next: boolean) => {
    if (!controlled) setOwnOpen(next)
    tell.current?.(next)
  }, [controlled])
  // Open while held (held as it opened, or opened by the host while held): the list closes and the
  // host hears it, once each time, never again on each render while it stays so.
  const closing = held && wanted
  React.useEffect(() => {
    if (closing) setOpen(false)
  }, [closing, setOpen])
  // Its words under it: the host's, or the value's; "n/a" when it doesn't apply.
  const value = control.na ? "n/a" : menu?.sub ?? control.format?.(control.value)
  const face = menu?.text ?? control.format?.(control.value)
  // Open shows on every face: a lit one deepens its wash.
  const background = lit ? `color-mix(in oklab, ${accent} ${open ? 30 : 18}%, transparent)` : open ? fg(14) : fg(7)
  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild disabled={inert}>
          <button
            type="button"
            data-slot="module-panel-control-menu"
            aria-label={`${control.label} · ${value ?? face ?? ""}`}
            data-hint={hintOf(control, gate)}
            data-lit={lit || undefined}
            className="mt-1.5 flex h-7 min-w-11 max-w-16 items-center justify-center gap-1 border border-transparent px-1.5 text-[12px] font-bold tabular-nums disabled:opacity-50"
            style={{ background, color: lit ? accent : undefined }}
          >
            <span className="truncate">{face}</span>
            {chevron(7, "flex-none opacity-70")}
          </button>
        </PopoverTrigger>
        {menu?.content && (
          <PopoverContent side="bottom" align="start" sideOffset={2} data-slot="module-panel-control-menu-list"
            className="w-auto rounded-none border p-1.5 shadow-none" style={MENU_LIST_STYLE}>
            {menu.content}
          </PopoverContent>
        )}
      </Popover>
      <span className="mt-1.5 max-w-16 truncate text-[11px] font-bold leading-none" style={lit ? { color: accent } : undefined}>
        {value}
      </span>
    </>
  )
}

/** One control: what it is on top, the control, then its value underneath. */
const ControlCell = React.memo(function ControlCell({
  control,
  hero,
  accent,
  knobColors,
  gate,
  overlay,
  onMenu,
  size,
}: ControlCellProps) {
  const kind = control.kind ?? "knob"
  // A kept place: as wide as its kind, nothing in it.
  if (control.empty) {
    return <div data-slot="module-panel-control" data-kind={kind} data-empty="" aria-hidden="true" className="flex-none" style={{ width: CELL_WIDTH[kind] }} />
  }
  // Not applicable: no input, the value kept but read as "n/a", the reason in the tooltip.
  if (control.na) {
    control = { ...control, format: () => "n/a" }
    gate = { ...gate, readOnly: true }
  }
  // A fixed cell: the group's width comes from its controls, never from a value.
  const large = !!size && size >= LARGE_KNOB
  // A small sized knob: its caption and value close up to their text, so a short drawer holds it.
  const tight = !!size && size < TIGHT_KNOB
  const cell = (width: string, body: React.ReactNode, value = true, style?: React.CSSProperties) => (
    <div
      data-slot="module-panel-control"
      data-kind={kind}
      data-hero={hero || undefined}
      data-na={control.na || undefined}
      onContextMenu={onMenu ? (event) => onMenu(control, event) : undefined}
      // Dimmed but still hovered (its tooltip says why) and still reachable by an overlay; its controls take no input.
      className={cn("relative flex flex-none flex-col items-center whitespace-nowrap", tight ? "gap-px" : "gap-0.5", width, control.na && "opacity-30")}
      style={style}
    >
      <Caption control={control} accent={accent} className={cn(large ? "text-[11px]" : "text-[9.5px]", tight && "leading-none")} />
      {body}
      {value && <Param {...paramProps(control, gate)} data-hint={undefined} className={cn(COMPACT_PARAM, large && "[&_[data-slot=param-display]]:text-[13px] font-bold", tight && "leading-none [&_*]:leading-none")} />}
      {/* Over the whole control, value included: while it shows, the control takes no edits. */}
      {overlay && <div data-slot="module-panel-overlay" className="absolute inset-0">{overlay}</div>}
    </div>
  )
  const sliderColors = `${accent};${fg(22)};${accent};${accent};var(--input)`

  // A menu is never a knob, hero or not (a Rate that can follow another dimension).
  if (hero && kind !== "menu") return cell("w-[108px]", <Knob {...knobProps(control, knobColors, gate)} steps={kind === "stepped"} className="size-[88px]" />)
  // A sized knob (a knob of any kind): its column is the knob, never narrower than its caption and value.
  if (size && kind !== "box" && kind !== "slider" && kind !== "vslider" && kind !== "keys" && kind !== "menu") {
    return cell("", <Knob {...knobProps(control, knobColors, gate)} steps={kind === "stepped"} style={{ width: size, height: size }} className="flex-none" />, true, { width: Math.max(size, CONTROL_MIN_WIDTH) })
  }
  switch (kind) {
    case "box":
      // The number box is the value.
      return cell(
        "w-16 gap-[3px]",
        // A number box has no knob to carry the padlock: it shows its own.
        <Param {...paramProps(control, gate)} variant="chip" showLockIcon className={COMPACT_PARAM} aria-label={control.label} />,
        false,
      )
    case "knob-s":
      return cell("w-10", <Knob {...knobProps(control, knobColors, gate)} className="size-[38px]" />)
    case "slider":
      return cell(
        "w-16 items-stretch gap-[3px] [&>[data-slot=webaudio-param]]:self-end",
        <Slider {...sliderProps(control, sliderColors, gate)} className="h-[18px] w-16" />,
      )
    case "keys": {
      const k = control.keys ?? { root: 0, mask: 4095 }
      const intervals = Array.from({ length: 12 }, (_, i) => i).filter(i => (k.mask >> i) & 1)
      const inert = gate.readOnly || gate.disabled || gate.locked || !k.editable || !control.onValueChange
      const flip = (pitchClass: number) => {
        const bit = 1 << ((((pitchClass - k.root) % 12) + 12) % 12)
        const next = (k.mask ^ bit) | 1
        control.onValueChange?.(next)
        control.onValueCommit?.(next)
      }
      return cell(
        "w-[100px]",
        <Keys
          data-hint={hintOf(control, gate)}
          range={12}
          keyWidth={14}
          octave={2}
          octaveControls={false}
          velocity={false}
          pointer={false}
          labels="none"
          scale={{ root: k.root, intervals }}
          scaleMarks
          notes={(k.held ?? []).map(pc => ({ note: 48 + pc, velocity: 127, source: "midi" as const }))}
          onScaleToggle={inert ? undefined : flip}
          readOnly={gate.readOnly || !k.editable}
          disabled={gate.disabled}
          locked={gate.locked}
          aria-label={control.label}
          className="h-16"
        />,
        false,
      )
    }
    case "menu":
      return cell("w-16", <MenuControl control={control} gate={gate} accent={accent} />, false)
    case "vslider":
      return cell(
        "w-10 gap-[3px]",
        <Slider {...sliderProps(control, sliderColors, gate)} direction="vert" className="h-[58px] w-5 flex-none" />,
      )
    default:
      return cell("w-16", <Knob {...knobProps(control, knobColors, gate)} steps={kind === "stepped"} className="size-16" />)
  }
}, sameCell)

/**
 * One control as a module's panel draws it, its caption over it and its value under it, outside a
 * panel's group: for a module body that lays out its own controls (a drum kit's). `size` sets a
 * knob's px (the column is at least {@link CONTROL_MIN_WIDTH}); without it the control takes its
 * kind's own size. `playing` locks a structural control, as the panel does.
 */
export function ModuleControl({ control, size, playing = false, overlay, onMenu, readOnly = false, disabled = false, locked = false }: {
  control: ModulePanelControl
  size?: number
  playing?: boolean
  overlay?: React.ReactNode
  onMenu?: ModulePanelProps["onControlMenu"]
} & ArrowGateProps) {
  const gate = { readOnly, disabled, locked: locked || !!control.locked || (playing && !!control.structural) }
  return <ControlCell control={control} hero={false} accent={ACCENT} knobColors={knobColorsFor(ACCENT)} gate={gate} overlay={overlay} onMenu={onMenu} size={size} />
}

/**
 * One control's knob on its own, as a module's panel draws it (the module knob: a soft disc, no
 * compass rose, the module's colours), `size` px square. For a module's surface beside its panel (an
 * arpeggiator's Gate, a knob left of its number); the caption and value are the host's.
 */
export function ModuleKnob({ control, size = 36, className, readOnly = false, disabled = false, locked = false }: {
  control: ModulePanelControl
  size?: number
  className?: string
} & ArrowGateProps) {
  return (
    <Knob
      {...knobProps(control, knobColorsFor(ACCENT), { readOnly, disabled, locked: locked || !!control.locked })}
      steps={control.kind === "stepped"}
      className={cn("flex-none", className)}
      style={{ width: size, height: size }}
    />
  )
}

/** Why the control takes no turn right now, or how far it goes: the tail of its tooltip. */
function noteOf(control: ModulePanelControl, gate: Gate): string | undefined {
  if (control.na) return control.naNote ?? "not used here"
  if (control.locked && control.lockNote) return control.lockNote
  if (control.structural && gate.locked) return "locked while a voice plays"
  if (control.limit && control.limitNote) return control.limitNote
  return undefined
}

/**
 * The control's tooltip (`data-hint`, which the host's tooltips read before its name): what it does,
 * then why it takes no turn right now. A note without a hint names the control.
 */
function hintOf(control: ModulePanelControl, gate: Gate): string | undefined {
  const note = noteOf(control, gate)
  return [control.hint ?? (note ? control.label : undefined), note].filter(Boolean).join(" · ") || undefined
}

function knobProps(control: ModulePanelControl, colors: string, gate: Gate) {
  return {
    value: control.value,
    defaultValue: control.defaultValue,
    min: control.min,
    max: control.max,
    step: control.step,
    precision: control.precision,
    log: control.log,
    knee: control.knee,
    origin: control.origin ?? (control.min < 0 && control.max > 0 ? "center" as const : "start" as const),
    originValue: control.originValue,
    sweep: control.sweep,
    detent: control.detent,
    mappedRange: control.mappedRange,
    marks: control.marks,
    limit: control.limit,
    stepsMax: control.stepsMax,
    // The control runs the snap itself, so a key or wheel step moves on to the next snapped value.
    snap: control.snap,
    format: control.format,
    colors,
    // The module knob: a soft disc, no compass rose (an axis's knob keeps it).
    rose: !!control.rose,
    onValueChange: control.onValueChange,
    onValueCommit: control.onValueCommit,
    "aria-label": control.label,
    "data-hint": hintOf(control, gate),
    ...gate,
  }
}

function sliderProps(control: ModulePanelControl, colors: string, gate: Gate) {
  return {
    value: control.value,
    defaultValue: control.defaultValue,
    min: control.min,
    max: control.max,
    step: control.step,
    precision: control.precision,
    log: control.log,
    format: control.format,
    colors,
    snap: control.snap,
    limit: control.limit,
    onValueChange: control.onValueChange,
    onValueCommit: control.onValueCommit,
    "aria-label": control.label,
    "data-hint": hintOf(control, gate),
    ...gate,
  }
}

function paramProps(control: ModulePanelControl, gate: Gate) {
  return {
    variant: "ghost" as const,
    // A module's floor is a value (1×, 0 dB), not "off": a log control still reads its number.
    showInfinityAtMin: false,
    // The knob beside it already shows the padlock.
    showLockIcon: false,
    // Typed on the app's numeric keypad where one is mounted, never the system keyboard.
    keypad: true,
    value: control.value,
    defaultValue: control.defaultValue,
    min: control.min,
    max: control.max,
    step: control.step,
    precision: control.precision,
    log: control.log,
    format: control.format,
    snap: control.snap,
    limit: control.limit,
    onValueChange: control.onValueChange,
    onValueCommit: control.onValueCommit,
    "data-hint": hintOf(control, gate),
    ...gate,
  }
}

// ── Envelope ─────────────────────────────────────────────────────────────────

/** Each stage's share of the graph's width: dragging one stage never moves the others. */
const ENVELOPE_SHARES = [0.26, 0.26, 0.16, 0.32] as const
const ENVELOPE_PAD_TOP = 4
/** The handles' press target, px square; the point drawn in it is 7 px. */
const ENVELOPE_HIT = 24

const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
/** A stage's place along its travel, 0 … 1: a log stage (a time) on its log scale. */
function stageTravel(c: ModulePanelControl, value = c.value) {
  if (c.log && c.min > 0 && c.max > c.min) return clamp01(Math.log(value / c.min) / Math.log(c.max / c.min))
  return c.max > c.min ? clamp01((value - c.min) / (c.max - c.min)) : 0
}
/** The value at a place along a stage's travel, on its step. */
function stageValue(c: ModulePanelControl, t: number) {
  const u = clamp01(t)
  const raw = c.log && c.min > 0 ? c.min * Math.exp(u * Math.log(c.max / c.min)) : c.min + u * (c.max - c.min)
  const stepped = c.step && c.step > 0 ? Math.round(raw / c.step) * c.step : raw
  return Math.max(c.min, Math.min(c.max, Number(stepped.toFixed(c.precision ?? 3))))
}

/** A curve control's bend, −1 … 1 (0 without one). */
function bendOf(c: ModulePanelControl | undefined, value = c?.value ?? 0) {
  const span = c ? Math.max(Math.abs(c.min), Math.abs(c.max)) : 0
  return span > 0 ? Math.max(-1, Math.min(1, value / span)) : 0
}
/** A curve handle's press target, px square: smaller than a point's, which wins where they meet. */
const CURVE_HIT = 16
/** Pixels of drag across a segment that bend it all the way. */
const CURVE_DRAG_PX = 60

/** Where the note is on the envelope: x px and its level 0 … 1, or null once its release ended. */
function envelopeDotAt(
  stages: ModulePanelEnvelope["stages"],
  bends: readonly [number, number, number],
  note: { t: number; off: number | null },
  g: { xP: number; xC: number; xSE: number; xE: number },
) {
  if (stages.length === 2) {
    // An AD: up, then down to 0 over its decay, the key let go or not.
    const A = Math.max(0.001, stages[0].value / 1000)
    const D = Math.max(0.001, stages[1].value / 1000)
    if (note.t < A) return { x: g.xP * (note.t / A), level: curveShape(bends[0], note.t / A) }
    const f = (note.t - A) / D
    return f >= 1 ? null : { x: g.xP + (g.xC - g.xP) * f, level: 1 - curveShape(bends[1], f) }
  }
  const [a, d, s, r] = stages
  const A = Math.max(0.001, a.value / 1000)
  const D = Math.max(0.001, d.value / 1000)
  const R = Math.max(0.001, r.value / 1000)
  const S = stageTravel(s)
  // The level at time u of a held note, and where it is drawn, each segment along its bend. On the
  // plateau the dot walks to its end over a second, then stays: a held note's sustain has no length.
  const held = (u: number) => {
    if (u < A) return { x: g.xP * (u / A), level: curveShape(bends[0], u / A) }
    if (u < A + D) {
      const f = (u - A) / D
      return { x: g.xP + (g.xC - g.xP) * f, level: 1 - (1 - S) * curveShape(bends[1], f) }
    }
    return { x: g.xC + (g.xSE - g.xC) * Math.min(1, u - A - D), level: S }
  }
  if (note.off === null || note.t < note.off) return held(note.t)
  const f = (note.t - note.off) / R
  if (f >= 1) return null
  return { x: g.xSE + (g.xE - g.xSE) * f, level: held(note.off).level * (1 - curveShape(bends[2], f)) }
}

/**
 * An ADSR envelope in a module's panel: the library Envelope's three points (the peak sets Attack,
 * the corner Decay sideways and Sustain up and down, the end Release) over four ordinary
 * parameters. An AD has two: the peak sets Attack, the end Decay; each takes half the width. Each stage owns a fixed share of the width and travels on its own scale (a time on
 * its log scale), so the graph, the number boxes and an axis's mapped range all read the same
 * travel. Under the graph each stage's caption, axis tag and number box (drag a digit or type).
 * Double-click a point resets its stage(s). A mapped stage shows its range as a bar: along the
 * bottom for a time, up the plateau for Sustain. With `curves`, attack, decay and release each bend
 * from a hollow handle at their middle (see ModulePanelEnvelope).
 */
export function ModuleEnvelope({
  envelope,
  accent = ACCENT,
  readOnly = false,
  disabled = false,
  locked = false,
  playing = false,
  controlOverlay,
  onControlMenu,
  className,
}: {
  envelope: ModulePanelEnvelope
  accent?: string
  /** The panel's `playing`: a structural stage locks while it is set. */
  playing?: boolean
  controlOverlay?: ModulePanelProps["controlOverlay"]
  onControlMenu?: ModulePanelProps["onControlMenu"]
  className?: string
} & ArrowGateProps) {
  const { stages, curves, width: W = 286, height: H = 36, cells = "inline", note = null } = envelope
  const graph = React.useRef<HTMLDivElement>(null)
  const stop = React.useRef<(() => void) | null>(null)
  React.useEffect(() => () => stop.current?.(), [])
  const stageLocked = (c: ModulePanelControl) => locked || readOnly || disabled || !!c.locked || (playing && !!c.structural) || !c.onValueChange
  const ad = stages.length === 2
  const top = ENVELOPE_PAD_TOP
  const bot = H - 1
  const [wA, wD, wS] = ad ? [W / 2, W / 2, 0] : ENVELOPE_SHARES.map(f => f * W)
  const wR = W - wA - wD - wS
  const yOf = (level: number) => bot - (bot - top) * level
  const xP = wA * stageTravel(stages[0])
  const xC = wA + wD * stageTravel(stages[1])
  // An AD falls to 0: its corner is its end, on the floor.
  const yS = ad ? bot : yOf(stageTravel(stages[2]))
  const xSE = wA + wD + wS
  const xE = ad ? xC : xSE + wR * stageTravel(stages[3])
  const f1 = (n: number) => n.toFixed(1)
  const bends = [bendOf(curves?.[0]), bendOf(curves?.[1]), bendOf(curves?.[2])] as const
  // Attack, decay and release, each a quadratic toward its own corner; sustain a straight plateau.
  const ends = [[{ x: 0, y: bot }, { x: xP, y: top }], [{ x: xP, y: top }, { x: xC, y: yS }], [{ x: xSE, y: yS }, { x: xE, y: bot }]] as const
  const segments = ends.slice(0, ad ? 2 : 3)
    .map(([a, b], i) => {
      const ctrl = segmentControl(a, b, bends[i])
      return { i, a, b, ctrl, mid: { x: (a.x + b.x) / 2, y: a.y + (b.y - a.y) * curveShape(bends[i], 0.5) } }
    })
  const q = (g: (typeof segments)[number]) => `Q${f1(g.ctrl.x)} ${f1(g.ctrl.y)} ${f1(g.b.x)} ${f1(g.b.y)}`
  const line = ad
    ? `M0 ${f1(bot)}${q(segments[0])}${q(segments[1])}`
    : `M0 ${f1(bot)}${q(segments[0])}${q(segments[1])}L${f1(xSE)} ${f1(yS)}${q(segments[2])}`
  // A mapped stage's range: a bar under its share of the width, or up the plateau for Sustain.
  const travel = stages.map((c, i) => {
    const range = c.mappedRange
    if (!range) return ""
    const lo = stageTravel(c, range[0])
    const hi = stageTravel(c, range[range.length - 1])
    if (i === 2) return `M${f1(wA + wD + wS / 2)} ${f1(yOf(lo))}V${f1(yOf(hi))}`
    const x0 = i === 0 ? 0 : i === 1 ? wA : xSE
    const w = i === 0 ? wA : i === 1 ? wD : wR
    return `M${f1(x0 + w * lo)} ${f1(H + 2)}H${f1(x0 + w * hi)}`
  }).join("")

  // Drag a point: the stages it moves follow the pointer; each one is committed when it lets go.
  const drag = (kind: "peak" | "corner" | "end", event: React.PointerEvent) => {
    const el = graph.current
    const moved = kind === "peak" ? [0] : kind === "corner" ? (ad ? [1] : [1, 2]) : [3]
    if (!el || moved.every(i => stageLocked(stages[i]))) return
    event.preventDefault()
    stop.current?.()
    const last = new Map<number, number>()
    const set = (i: number, t: number) => {
      const c = stages[i]
      if (stageLocked(c)) return
      const v = stageValue(c, t)
      if (last.get(i) === v) return
      last.set(i, v)
      c.onValueChange?.(v)
    }
    const move = (e: PointerEvent | React.PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      if (kind === "peak") set(0, x / wA)
      if (kind === "corner") {
        set(1, (x - wA) / wD)
        if (!ad) set(2, (bot - y) / (bot - top))
      }
      if (kind === "end") set(3, (x - xSE) / wR)
    }
    const up = () => {
      stop.current?.()
      last.forEach((v, i) => stages[i].onValueCommit?.(v))
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
    stop.current = () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
      stop.current = null
    }
    move(event)
  }
  const reset = (moved: readonly number[]) => moved.forEach(i => {
    const c = stages[i]
    if (stageLocked(c) || c.defaultValue === undefined) return
    c.onValueChange?.(c.defaultValue)
    c.onValueCommit?.(c.defaultValue)
  })
  // Drag a curve handle across its segment: toward the corner that makes it fast (up for the attack,
  // down for decay and release) bends it +. Shift drags at 0.25×. Committed when it lets go.
  const bend = (i: number, event: React.PointerEvent) => {
    const c = curves?.[i]
    if (!c || stageLocked(c)) return
    event.preventDefault()
    event.stopPropagation()
    stop.current?.()
    const from = c.value
    const y0 = event.clientY
    const span = Math.max(Math.abs(c.min), Math.abs(c.max))
    let last = from
    const move = (e: PointerEvent) => {
      const towards = (i === 0 ? y0 - e.clientY : e.clientY - y0) * (e.shiftKey ? 0.25 : 1)
      const raw = from + (towards / CURVE_DRAG_PX) * span
      const stepped = c.step && c.step > 0 ? Math.round(raw / c.step) * c.step : raw
      const v = Math.max(c.min, Math.min(c.max, Number(stepped.toFixed(c.precision ?? 3))))
      if (v === last) return
      last = v
      c.onValueChange?.(v)
    }
    const up = () => {
      stop.current?.()
      if (last !== from) c.onValueCommit?.(last)
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
    stop.current = () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
      stop.current = null
    }
  }
  const straighten = (i: number) => {
    const c = curves?.[i]
    if (!c || stageLocked(c) || c.value === 0) return
    c.onValueChange?.(0)
    c.onValueCommit?.(0)
  }
  // A handle only where bending shows: a segment with some length and some rise.
  const curveHandles = curves
    ? segments.filter(g => Math.abs(g.b.x - g.a.x) >= 4 && Math.abs(g.b.y - g.a.y) >= 3)
    : []
  // An AD has its peak and its end on the floor; an ADSR its corner (Decay and Sustain) and its end.
  const handles = [
    { kind: "peak" as const, x: xP, y: top, moved: [0], title: `${stages[0].label} · drag sideways` },
    ad
      ? { kind: "corner" as const, x: xC, y: bot, moved: [1], title: `${stages[1].label} · drag sideways` }
      : { kind: "corner" as const, x: xC, y: yS, moved: [1, 2], title: `${stages[1].label} sideways · ${stages[2].label} up and down` },
    ...(ad ? [] : [{ kind: "end" as const, x: xE, y: bot, moved: [3], title: `${stages[3].label} · drag sideways` }]),
  ]
  const dot = note ? envelopeDotAt(stages, bends, note, { xP, xC, xSE, xE }) : null

  return (
    <div data-slot="module-envelope" data-cells={cells} className={cn("flex flex-none flex-col gap-[3px]", className)} style={{ width: W }}>
      <div
        ref={graph}
        data-slot="module-envelope-graph"
        className="relative block flex-none select-none border-b"
        style={{ width: W, height: H + 4, borderColor: fg(14) }}
      >
        <svg aria-hidden="true" width={W} height={H + 4} viewBox={`0 0 ${W} ${H + 4}`} className="absolute inset-0 block overflow-visible">
          <path d={ad ? `M${f1(wA)} 0V${H}` : `M${f1(wA + wD)} 0V${H}M${f1(xSE)} 0V${H}`} fill="none" stroke={fg(10)} strokeWidth={1} />
          <path d={`${line}Z`} fill={accent} opacity={0.14} />
          <path d={line} fill="none" stroke={accent} strokeWidth={1.5} strokeLinejoin="round" />
          {travel && <path data-slot="module-envelope-travel" d={travel} fill="none" stroke={accent} strokeWidth={2} opacity={0.75} />}
        </svg>
        {/* Under the points: where they overlap (a short attack), a press drags the point. */}
        {curves && curveHandles.map(g => {
          const c = curves[g.i]
          const inert = stageLocked(c)
          const bent = Math.abs(bends[g.i]) >= 0.005
          const text = c.format ? c.format(c.value) : `${c.value > 0 ? "+" : c.value < 0 ? "−" : ""}${Math.abs(Math.round(c.value))} %`
          return (
            <span
              key={c.id}
              data-slot="module-envelope-curve"
              data-curve={["attack", "decay", "release"][g.i]}
              data-bent={bent || undefined}
              data-hint={inert ? `${c.label}: ${text}` : `${c.label}: ${bent ? text : "straight"}. Drag across to bend, double-click to straighten`}
              role="slider"
              aria-label={c.label}
              aria-valuemin={c.min}
              aria-valuemax={c.max}
              aria-valuenow={c.value}
              aria-valuetext={bent ? text : "straight"}
              onPointerDown={event => bend(g.i, event)}
              onDoubleClick={() => straighten(g.i)}
              onContextMenu={onControlMenu ? (event) => onControlMenu(c, event) : undefined}
              className="absolute flex items-center justify-center"
              style={{ left: g.mid.x - CURVE_HIT / 2, top: g.mid.y - CURVE_HIT / 2, width: CURVE_HIT, height: CURVE_HIT, cursor: inert ? "default" : "ns-resize", touchAction: "none" }}
            >
              <span
                className="size-[7px] rounded-full border"
                style={{ borderColor: accent, background: bent ? accent : "var(--background)", ...(c.tag ? { boxShadow: `0 0 0 2px ${fg(25)}` } : {}) }}
              />
            </span>
          )
        })}
        {handles.map(h => {
          const inert = h.moved.every(i => stageLocked(stages[i]))
          return (
            <span
              key={h.kind}
              data-slot="module-envelope-point"
              data-point={h.kind}
              data-hint={h.title}
              onPointerDown={event => drag(h.kind, event)}
              onDoubleClick={() => reset(h.moved)}
              className="absolute flex items-center justify-center"
              style={{ left: h.x - ENVELOPE_HIT / 2, top: h.y - ENVELOPE_HIT / 2, width: ENVELOPE_HIT, height: ENVELOPE_HIT, cursor: inert ? "default" : "grab", touchAction: "none" }}
            >
              <span className="size-[7px]" style={{ background: accent }} />
            </span>
          )
        })}
        {dot && (
          <span
            data-slot="module-envelope-dot"
            aria-hidden="true"
            className="pointer-events-none absolute size-1.5"
            style={{ left: dot.x - 3, top: yOf(dot.level) - 3, background: "var(--foreground)" }}
          />
        )}
      </div>
      <EnvelopeCells
        stages={stages}
        cells={cells}
        width={W}
        accent={accent}
        readOnly={readOnly}
        disabled={disabled}
        locked={locked}
        playing={playing}
        controlOverlay={controlOverlay}
        onControlMenu={onControlMenu}
      />
    </div>
  )
}

/**
 * Under an envelope's graph, each stage's caption, axis tag and number box (or knob). Memoized apart
 * from the graph, so the playing note's dot moving along it never redraws them.
 */
const EnvelopeCells = React.memo(function EnvelopeCells({
  stages,
  cells,
  width: W,
  accent,
  readOnly,
  disabled,
  locked,
  playing,
  controlOverlay,
  onControlMenu,
}: {
  stages: ModulePanelEnvelope["stages"]
  cells: NonNullable<ModulePanelEnvelope["cells"]>
  width: number
  accent: string
  readOnly: boolean
  disabled: boolean
  locked: boolean
  playing: boolean
  controlOverlay?: ModulePanelProps["controlOverlay"]
  onControlMenu?: ModulePanelProps["onControlMenu"]
}) {
  const cellWidth = 52
  return (
    // Stacked values size to their text and spread across the graph's width: a quarter each is too
    // narrow for a value with a decimal and its unit ("100.0 %") beside a time.
    <div className={cn("flex justify-between", cells === "stacked" && "gap-1")} style={{ width: W }}>
      {stages.map(c => {
        const gate = { readOnly, disabled, locked: locked || !!c.locked || (playing && !!c.structural) }
        const overlay = controlOverlay?.(c)
        const inline = cells === "inline"
        return (
          <div
            key={c.id}
            data-slot="module-envelope-cell"
            onContextMenu={onControlMenu ? (event) => onControlMenu(c, event) : undefined}
            className={cn("relative flex flex-none whitespace-nowrap", inline ? "h-4 items-center gap-px" : "flex-col items-center gap-px")}
            style={{ ...(cells === "knobs" ? { width: cellWidth } : {}), ...(gate.locked ? { opacity: 0.55 } : {}) }}
          >
            <Caption control={c} accent={accent} className="text-[9px] leading-[13px]" />
            {cells === "knobs" && <Knob {...knobProps(c, knobColorsFor(accent), gate)} className="size-[38px]" />}
            <Param {...paramProps(c, gate)} {...(cells === "knobs" ? { "data-hint": undefined } : {})} className={cn(COMPACT_PARAM, "[&_[data-slot=param-display]]:text-[10.5px]")} aria-label={c.label} />
            {overlay && <div data-slot="module-panel-overlay" className="absolute inset-0">{overlay}</div>}
          </div>
        )
      })}
    </div>
  )
})

/**
 * Every face in one grid cell, only the current one visible: the widest sets the width, so the
 * control never jumps when it changes.
 */
function StackedFaces({
  options,
  current,
  face,
  center = false,
  className,
}: {
  options: readonly ModulePanelOption[]
  current: ModulePanelOption
  face: (option: ModulePanelOption) => React.ReactNode
  center?: boolean
  className?: string
}) {
  return (
    <span className={cn("grid", className)}>
      {options.map(option => (
        <span
          key={option.value}
          aria-hidden={option !== current || undefined}
          className={cn("col-start-1 row-start-1 flex items-center gap-1", center && "justify-center", option !== current && "invisible")}
        >
          {face(option)}
        </span>
      ))}
    </span>
  )
}

/**
 * A set that takes no press right now: structural while a voice plays, driven from outside the
 * panel, or locked until the module has what it needs.
 */
const isHeld = (set: ModulePanelModes | undefined, playing: boolean) =>
  !!set && ((playing && !!set.structural) || !!set.lockedBy || !!set.locked)

/** Why a held set holds, for its padlock's title. */
const heldTitle = (sets: readonly (ModulePanelModes | undefined)[], playing: boolean) => {
  const locked = sets.find(set => set?.locked)
  if (locked) return locked.lockNote ?? "Locked"
  const by = sets.find(set => set?.lockedBy)?.lockedBy
  return by && !sets.some(set => playing && set?.structural) ? `Driven by ${by}` : "Locked while a voice plays"
}

/** A held set's own note, after its name in its title. */
const heldNote = (set: ModulePanelModes) =>
  set.locked ? ` · ${set.lockNote ?? "locked"}` : set.lockedBy ? drivenNote(set.lockedBy) : " · locked while a voice plays"

/**
 * The requirement notice in the header: a padlock, the reason, and the one action. Flat: the
 * action on a faint wash in the accent; otherwise outlined in the accent.
 */
function Requirement({
  requirement,
  onRequirement,
  accent,
  flat,
}: {
  requirement: ModulePanelRequirement
  onRequirement?: () => void
  accent: string
  flat: boolean
}) {
  const busy = !!requirement.busy
  return (
    <span
      data-slot="module-panel-requirement"
      data-hint={requirement.detail ?? requirement.reason}
      className="flex min-w-0 flex-[0_1_auto] items-center gap-1.5 pr-1.5 pl-2"
      style={{ color: fg(70) }}
    >
      {PADLOCK}
      <span className="min-w-0 truncate text-[10px]">{requirement.reason}</span>
      <button
        type="button"
        data-slot="module-panel-requirement-action"
        aria-busy={busy || undefined}
        disabled={busy || !onRequirement}
        onClick={onRequirement}
        className={cn("flex h-5 items-center border px-2 text-[10px] font-bold whitespace-nowrap", TOUCH_TARGET, busy ? "cursor-progress opacity-60" : "cursor-pointer disabled:cursor-default")}
        style={flat
          ? { background: fg(10), color: accent, borderColor: "transparent" }
          : { background: "transparent", color: "var(--foreground)", borderColor: accent }}
      >
        {requirement.action}
      </button>
    </span>
  )
}

const CHEVRON = chevron()

/**
 * The asset in the header: a button with its name that opens the host's list; while it loads a
 * progress line in the accent and the percentage; failed, "Failed" and Retry (the reason in the
 * tooltip).
 */
function AssetButton({ asset, onOpen, onRetry, accent }: { asset: ModulePanelAsset; onOpen?: () => void; onRetry?: () => void; accent: string }) {
  const state = asset.state ?? "ready"
  const busy = state === "loading" || state === "room"
  const failed = state === "failed"
  const percent = asset.progress == null ? null : Math.round(Math.max(0, Math.min(1, asset.progress)) * 100)
  const status = busy
    ? `${asset.note ?? (state === "room" ? "Loading on this device" : "Loading")}${percent != null ? ` · ${percent} %` : "…"}`
    : failed ? asset.note ?? "Couldn't load" : ""
  const stop = (run?: () => void) => (event: React.MouseEvent) => {
    event.stopPropagation()
    run?.()
  }
  return (
    <span data-slot="module-panel-asset" data-state={state} className="flex min-w-0 flex-[0_1_auto] items-center gap-1.5 pr-1.5 pl-2">
      <button
        type="button"
        data-slot="module-panel-asset-button"
        aria-expanded={asset.open ? true : false}
        aria-haspopup="dialog"
        disabled={!onOpen}
        data-hint={status ? `${asset.caption}: ${asset.name} · ${status}` : `${asset.caption}: ${asset.name}. Pick another`}
        onClick={stop(onOpen)}
        onPointerDown={(event) => event.stopPropagation()}
        className={cn("flex h-5 max-w-[150px] min-w-0 items-center gap-1.5 border px-[7px] text-[10.5px] font-bold", TOUCH_TARGET, onOpen ? "cursor-pointer" : "cursor-default")}
        style={{ background: asset.open ? fg(10) : "transparent", color: "var(--foreground)", borderColor: fg(asset.open ? 60 : 30) }}
      >
        <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{asset.name}</span>
        {CHEVRON}
      </button>
      {busy && percent != null && (
        <span data-slot="module-panel-asset-progress" className="relative flex h-[3px] w-14 flex-none" style={{ background: fg(16) }}>
          <span className="absolute inset-y-0 left-0" style={{ width: `${percent}%`, background: accent }} />
        </span>
      )}
      {(busy || failed) && (
        <span data-hint={status} className="text-[10px] whitespace-nowrap tabular-nums" style={{ color: failed ? "var(--foreground)" : fg(55) }}>
          {failed ? "Failed" : percent != null ? `${percent} %` : "…"}
        </span>
      )}
      {failed && onRetry && (
        <button
          type="button"
          data-slot="module-panel-asset-retry"
          data-hint={`Load the ${asset.caption.toLowerCase()} again`}
          onClick={stop(onRetry)}
          onPointerDown={(event) => event.stopPropagation()}
          className={cn("flex h-5 cursor-pointer items-center border px-2 text-[10px] font-bold whitespace-nowrap", TOUCH_TARGET)}
          style={{ background: "transparent", color: "var(--foreground)", borderColor: fg(45) }}
        >
          Retry
        </button>
      )}
    </span>
  )
}

/** Who drives a set from outside the panel, in the accent after it. */
function DrivenTag({ by, accent }: { by?: string; accent: string }) {
  if (!by) return null
  return <span data-slot="module-panel-driven" className="text-[8.5px] font-bold whitespace-nowrap" style={{ color: accent }}>{by}</span>
}

const POWER: ModulePanelSwitch = { kind: "power" }
const modesSwitch = (modes: ModulePanelModes): ModulePanelSwitch => ({ kind: "modes", modes })

const toList = (modes: ModulePanelModes | readonly ModulePanelModes[]): readonly ModulePanelModes[] =>
  Array.isArray(modes) ? modes : [modes as ModulePanelModes]

/** The caption line: label, then the side word in bold, then the tag. */
function Caption({ control, accent, className }: { control: ModulePanelControl; accent: string; className?: string }) {
  return (
    <span className={cn("flex items-center gap-1 whitespace-nowrap", className)}>
      <span style={{ color: fg(55) }}>{control.label}</span>
      {control.side && <span className="font-bold">{control.side}</span>}
      {control.tag && (
        <span
          data-slot="module-panel-tag"
          data-muted={control.tagMuted || undefined}
          className={cn("text-[8.5px] font-bold", control.tagMuted && "line-through")}
          style={{ color: accent, opacity: control.tagMuted ? 0.6 : undefined }}
        >
          {control.tag}
        </span>
      )}
    </span>
  )
}

/**
 * A set's padlock beside it. A set that can be locked (its `locked` given, true or false, or held by
 * a voice or a driver) keeps the padlock's place while unlocked, hidden, so locking or unlocking it
 * never changes the group's width.
 */
function SetLock({ set, playing }: { set: ModulePanelModes; playing: boolean }) {
  if (set.lockedBy) return null
  const lockable = set.locked !== undefined || !!set.structural
  const held = isHeld(set, playing)
  if (!lockable && !held) return null
  return (
    <span
      data-slot="module-panel-lock"
      data-hint={held ? heldTitle([set], playing) : undefined}
      aria-hidden={held ? undefined : true}
      className="flex flex-none"
      style={{ color: fg(60), visibility: held ? "visible" : "hidden" }}
    >
      {PADLOCK}
    </span>
  )
}

function ModeSets({
  sets,
  accent,
  gate,
  playing,
  flat = false,
  overlay,
  off = false,
  grid,
}: {
  sets: readonly ModulePanelModes[]
  accent: string
  gate: Gate
  playing: boolean
  flat?: boolean
  overlay?: ModulePanelProps["switchOverlay"]
  /** The group is switched off (its `power`): the choices dim and stay editable. */
  off?: boolean
  /** The group's `modeGrid`: the sets in this many equal columns. */
  grid?: number
}) {
  const heldBack = sets.some(set => isHeld(set, playing))
  // Tiles take the group's width, one set under another.
  if (sets.length > 0 && sets.every(set => set.tiles)) {
    return (
      <div data-slot="module-panel-tile-sets" className="flex flex-col gap-1">
        {sets.map(set => (
          <div key={set.label} className="flex items-center gap-1">
            <div className="min-w-0 flex-1">
              <Overlaid overlay={overlay?.(modesSwitch(set))}>
                <Tiles modes={set} accent={accent} gate={gate} held={isHeld(set, playing)} off={off} />
              </Overlaid>
            </div>
            <DrivenTag by={set.lockedBy} accent={accent} />
            <SetLock set={set} playing={playing} />
          </div>
        ))}
      </div>
    )
  }
  // Pads stack in a column; each shows who drives it inside, so no padlock place.
  if (sets.length > 0 && sets.every(set => set.big)) {
    return (
      <div data-slot="module-panel-pads" className="flex flex-col gap-1">
        {sets.map(set => (
          <Overlaid key={set.label} overlay={overlay?.(modesSwitch(set))}>
            <Pad modes={set} accent={accent} gate={gate} held={isHeld(set, playing)} />
          </Overlaid>
        ))}
      </div>
    )
  }
  // A grid of equal cells (the group's `modeGrid`; tiles and pads keep their own layouts): a menu or a
  // toggle takes one cell, a set of buttons one per option (wrapping at the grid's width, or at its
  // `cols`), so the overlay (map mode) covers the whole set and a hidden set frees its cells.
  if (grid && grid > 0 && sets.length > 0) {
    return (
      <div
        data-slot="module-panel-mode-grid"
        // 3 px between rows: four rows of buttons and a knob row fit the smallest drawer.
        className="grid gap-x-1 gap-y-[3px] self-stretch"
        style={{ gridTemplateColumns: `repeat(${grid}, minmax(0, 1fr))`, ...(off ? { opacity: 0.4 } : {}) }}
      >
        {sets.map(set => {
          const cells = set.menu || set.toggle ? 1 : set.options.length
          const span = Math.min(cells, grid)
          const held = isHeld(set, playing)
          return (
            <div key={set.label} className="flex min-w-0 items-center gap-1" style={{ gridColumn: `span ${span}` }}>
              <Overlaid overlay={overlay?.(modesSwitch(set))} className="min-w-0 flex-1">
                <Modes modes={set} accent={accent} gate={gate} held={held} flat={flat} fill={Math.min(cells, set.cols ?? span)} />
              </Overlaid>
              <DrivenTag by={set.lockedBy} accent={accent} />
              <SetLock set={set} playing={playing} />
            </div>
          )
        })}
      </div>
    )
  }
  return (
    <div className="flex items-center gap-2.5" style={off ? { opacity: 0.4 } : undefined}>
      {sets.map(set => (
        <span key={set.label} className="flex items-center gap-1">
          <Overlaid overlay={overlay?.(modesSwitch(set))}>
            <Modes modes={set} accent={accent} gate={gate} held={isHeld(set, playing)} flat={flat} />
          </Overlaid>
          <DrivenTag by={set.lockedBy} accent={accent} />
        </span>
      ))}
      {/* Its place is kept while hidden, so nothing shifts when a voice starts. */}
      {sets.some(set => set.structural || set.lockedBy || set.locked) && (
        <span
          data-slot="module-panel-lock"
          data-hint={heldTitle(sets, playing)}
          className="flex"
          style={{ color: fg(60), visibility: heldBack ? "visible" : "hidden" }}
        >
          {PADLOCK}
        </span>
      )}
    </div>
  )
}

function Modes({
  modes,
  accent,
  gate,
  held,
  flat = false,
  fill = 0,
}: {
  modes: ModulePanelModes
  accent: string
  gate: Gate
  /** A set that takes no press right now (see isHeld). */
  held: boolean
  /** Borderless: no outline at rest. */
  flat?: boolean
  /** In a mode grid: its buttons in this many equal columns, each as wide as its cell (0: a row). */
  fill?: number
}) {
  if (modes.menu) return <ModeMenu modes={modes} accent={accent} gate={gate} held={held} fill={fill > 0} />
  const inert = gate.readOnly || gate.disabled || gate.locked || held || !modes.onValueChange
  const current = Math.max(0, modes.options.findIndex(o => o.value === modes.value))
  // A toggle shows only the current option; pressing it moves to the next.
  const shown = modes.toggle ? [modes.options[current]] : modes.options
  const next = modes.options[(current + 1) % modes.options.length]
  // An option that can't be picked dims; a toggle dims when the one a press would move to can't be.
  const blocked = (option: ModulePanelOption) => !!(modes.toggle ? next.disabled : option.disabled)
  return (
    <div
      role={modes.toggle ? undefined : "radiogroup"}
      aria-label={modes.label}
      data-slot="module-panel-modes"
      data-held={held || undefined}
      className={fill ? "grid min-w-0 flex-1 gap-1" : modes.cols ? "grid gap-0.5" : "flex gap-0.5"}
      style={{
        ...(held ? { opacity: 0.55 } : {}),
        ...(fill ? { gridTemplateColumns: `repeat(${fill}, minmax(0, 1fr))` } : modes.cols ? { gridTemplateColumns: `repeat(${modes.cols}, auto)` } : {}),
      }}
    >
      {shown.filter(Boolean).map(option => {
        // An enable toggle is filled while on, like a selected option.
        const selected = modes.toggle ? !!modes.enable && modes.value === "on" : option.value === modes.value
        // A toggle draws every face in one grid cell, only the current one visible: the widest sets
        // its width, so it never jumps when it flips.
        const face = modes.toggle
          ? <StackedFaces options={modes.options} current={option} face={modeFace} center />
          : modeFace(option)
        // A toggle names where a press takes it: "Slope 24 dB/oct · switch to 12".
        const label = (modes.toggle
          ? `${option.label} · ${blocked(option) && next.disabledNote ? next.disabledNote : `switch to ${next.text ?? next.label.split(" · ").pop()}`}`
          : `${option.label}${option.disabled && option.disabledNote ? ` · ${option.disabledNote}` : ""}`)
        return (
          <button
            key={option.value}
            type="button"
            role={modes.toggle ? undefined : "radio"}
            aria-checked={modes.toggle ? undefined : selected}
            aria-label={label}
            data-hint={held ? `${label}${heldNote(modes)}` : label}
            disabled={inert || blocked(option)}
            onClick={() => {
              if (modes.toggle) modes.onValueChange?.(next.value)
              else if (!selected) modes.onValueChange?.(option.value)
            }}
            className={cn(
              "flex h-6 cursor-pointer items-center justify-center border px-[7px] disabled:cursor-default",
              "gap-1",
              fill ? "w-full min-w-0" : "min-w-8",
            )}
            style={{
              background: selected ? accent : "transparent",
              borderColor: selected ? accent : flat ? "transparent" : modes.toggle ? fg(45) : fg(20),
              color: selected ? "var(--background)" : modes.toggle ? "var(--foreground)" : fg(60),
              opacity: blocked(option) ? 0.3 : undefined,
            }}
          >
            {face}
          </button>
        )
      })}
    </div>
  )
}

/**
 * A set's options as picture tiles across the group's width (`modes.tiles`): the icon over the label,
 * the picked one outlined in the accent. Off (the group's power), the tiles dim and the picked one
 * keeps a plain outline, so the choice still reads.
 */
function Tiles({ modes, accent, gate, held, off }: {
  modes: ModulePanelModes
  accent: string
  gate: Gate
  held: boolean
  off: boolean
}) {
  const inert = gate.readOnly || gate.disabled || gate.locked || held || !modes.onValueChange
  return (
    <div
      role="radiogroup"
      aria-label={modes.label}
      data-slot="module-panel-tiles"
      data-off={off || undefined}
      data-held={held || undefined}
      className="grid h-[52px] gap-[3px]"
      style={{ gridTemplateColumns: `repeat(${modes.options.length}, minmax(0, 1fr))`, opacity: off ? 0.32 : held ? 0.55 : undefined }}
    >
      {modes.options.map(option => {
        const selected = option.value === modes.value
        const label = `${option.label}${option.disabled && option.disabledNote ? ` · ${option.disabledNote}` : ""}`
        const glyph = isModuleGlyph(option.icon) ? <ModuleGlyph name={option.icon} width={28} height={20} /> : option.icon
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={held ? `${label}${heldNote(modes)}` : label}
            data-hint={held ? `${label}${heldNote(modes)}` : label}
            disabled={inert || option.disabled}
            onClick={() => { if (!selected) modes.onValueChange?.(option.value) }}
            className="box-border flex min-w-0 cursor-pointer flex-col items-center justify-center gap-[5px] border px-1 text-[10px] leading-3 disabled:cursor-default [&_svg]:h-5 [&_svg]:w-7"
            style={{
              background: !selected ? fg(5) : off ? fg(6) : `color-mix(in oklch, ${accent} 13%, transparent)`,
              borderColor: !selected ? "transparent" : off ? fg(40) : accent,
              color: selected ? "var(--foreground)" : fg(50),
              fontWeight: selected ? 700 : undefined,
              opacity: option.disabled ? 0.3 : undefined,
            }}
          >
            {glyph && <span className="flex" style={{ color: !selected ? fg(55) : off ? fg(70) : accent }}>{glyph}</span>}
            {/* The label keeps its bold width whether picked or not (a hidden bold copy under it), so
                picking never widens a tile, its row or its module. */}
            <span className="grid max-w-full">
              <span className="truncate [grid-area:1/1]">{nameOf(option)}</span>
              <span aria-hidden="true" className="invisible h-0 truncate font-bold [grid-area:1/1]">{nameOf(option)}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * A big Off / On toggle on its own, as a module's panel draws it (`modes.big`): a borderless pad,
 * its icon over its text, a faint wash while off, the accent while on. For a module's surface beside
 * its panel (an arpeggiator's Hold and Grid next to its keys). 52 × 44 unless `className` sizes it.
 */
export function ModulePad({ modes, className, style, readOnly = false, disabled = false, locked = false }: {
  modes: ModulePanelModes
  className?: string
  style?: React.CSSProperties
} & ArrowGateProps) {
  return <Pad modes={modes} accent={ACCENT} gate={{ readOnly, disabled, locked }} held={!!modes.lockedBy || !!modes.locked} className={className} style={style} />
}

/**
 * A big two-option toggle: a borderless pad, its icon over its text, a faint wash on the first option
 * and the accent on the second (Off / On, or Thru / Mute). A press flips to the other.
 */
function Pad({ modes, accent, gate, held, className, style }: {
  modes: ModulePanelModes
  accent: string
  gate: Gate
  held: boolean
  className?: string
  style?: React.CSSProperties
}) {
  const inert = gate.readOnly || gate.disabled || gate.locked || held || !modes.onValueChange
  const [first, second] = modes.options
  const on = modes.value === (second?.value ?? "on")
  const option = modes.options.find(o => o.value === modes.value) ?? first
  const label = `${option.label}${held ? heldNote(modes) : ""}`
  const glyph = isModuleGlyph(option.icon) ? <ModuleGlyph name={option.icon} width={18} height={12} /> : option.icon
  return (
    <button
      type="button"
      data-slot="module-panel-pad"
      data-held={held || undefined}
      aria-pressed={on}
      aria-label={label}
      data-hint={label}
      disabled={inert}
      onClick={() => modes.onValueChange?.(on ? first?.value ?? "off" : second?.value ?? "on")}
      className={cn("flex h-11 w-[52px] flex-none cursor-pointer flex-col items-center justify-center gap-[3px] border-0 p-0 disabled:cursor-default", className)}
      style={{ background: on ? accent : fg(8), color: on ? "var(--background)" : "var(--foreground)", opacity: held && !modes.lockedBy ? 0.55 : undefined, ...style }}
    >
      {glyph}
      <span className="flex items-center gap-1 text-[10.5px] leading-3 font-bold">
        {option.text ?? nameOf(option)}
        {modes.lockedBy && <span data-slot="module-panel-driven" className="text-[8.5px]">{modes.lockedBy}</span>}
      </span>
    </button>
  )
}

/** An option's face on a button: the icon, then the text (a slope's curve and "24"); with neither, the label. */
function modeFace(option: ModulePanelOption) {
  const glyph = isModuleGlyph(option.icon)
    ? <ModuleGlyph name={option.icon} width={18} height={12} />
    : option.icon
  const text = option.text && <span className="text-[10.5px] leading-3 font-bold tabular-nums">{option.text}</span>
  return glyph || text ? <>{glyph}{text}</> : <span className="text-[10px]">{option.label}</span>
}
