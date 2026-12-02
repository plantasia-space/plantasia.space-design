"use client"

import * as React from 'react'

import { cn } from '../../utils'
import { ActionButtonGroup, type ActionOption } from '../../action-button-group'
import { SurfaceTitle, TabButton, surfaceCaptionNode, surfaceTitleGroup, type SurfaceOption, type SurfacePick } from './surface-title'
import { FoldRow } from './fold-row'
import { Param } from '../../arrow/arrow-param'
import { colorSlots, startWindowDrag, makeDoublePress, type StopDrag } from '../../arrow/arrow-shared'
import { isInteractive, type ArrowGateProps } from '../../arrow/types'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuShortcut, ContextMenuTrigger } from '../../context-menu'
import { Icon } from '../../icons/Icon'
import {
  AutomationLane,
  AutomationShapeMenu,
  inSelection,
  EMPTY_AUTOMATION_LANE,
  insertLaneShape,
  shapeRange,
  type AutomationControl,
  type AutomationLaneValue,
} from './automation-lane'
import { SNAP_PRESETS, quantizeStepBeats, type QuantizeGridId } from '../quantize'
import { chooseLabelStep, TIME_STEP_LADDER_SEC } from '../nice-step'
import {
  applyNoteAction,
  barBeatSixteenth,
  barsBeatsLength,
  clampPitch,
  clipExtent,
  duplicateAfter,
  editTargets,
  inScale,
  isBlackKey,
  laneRange,
  laneValue,
  moveNotes,
  newNoteId,
  noteName,
  pasteAt,
  toggleMute,
  type KeyName,
  visibleRows,
  CLIP_MAX_BEATS,
  DEFAULT_CHANCE,
  DEFAULT_RELEASE,
  type ClipLoop,
  type ClipNote,
  type NoteAction,
  type NoteLaneField,
  type NotesChangeReason,
} from '../note-model'

// ─────────────────────────────────────────────────────────────────────────────
// PianoRoll — the note editor of Arrow Controls Spec 03 (Claude Design "Piano Roll Editor"). Notes in
// beats with free start and length, a velocity / release / chance lane, the clip loop, and an
// Envelopes tab that edits automation lanes (AutomationLane). GUI only: the host owns the transport
// (it passes the position), the scale, loop on / off, the sound (onAudition) and what the lanes
// drive. Controlled: notes, loop and lanes change live and commit once per gesture.
// ─────────────────────────────────────────────────────────────────────────────

export type PianoRollTab = 'notes' | 'envelopes'

/**
 * What the editor automates over when it isn't notes (a track's audio). Its first tab, labelled
 * `label`, is the same editor as Notes, with the same zoom, loop and seek rows, but `body` in place
 * of the note grid (drawn for the beats in view) and `toolbar` in place of the note tools. On
 * Envelopes, `backdrop` draws the same window under the lane, dimmed and read only.
 */
export interface PianoRollSource {
  label: string
  body: (window: { from: number; to: number }) => React.ReactNode
  toolbar?: React.ReactNode
  backdrop?: (window: { from: number; to: number }) => React.ReactNode
}
export type PianoRollMode = 'draw' | 'select'

/** The lane bar's height: one rail. */
const LANE_BAR_H = 44
/** The notes tab's selection bar, px, and the room under it. */
const SELECTION_BAR_H = 52
const SELECTION_BAR_GAP = 4
/** One rail of tools: the least it is; a rail that wraps (a host's second row) adds its own height. */
const TOOL_RAIL_H = 44
/** The note lane when open, its picker included: one row. */
const LANE_H = 48
/** The least grid a host's height may leave: four rows of a phone's roll, a short box's last resort. */
const GRID_FLOOR = 48
/** The width the ruler's zoom mark covers at its left end (its box: the icon and its padding), px. */
const ZOOM_MARK_W = 24

export interface PianoRollProps extends ArrowGateProps {
  notes: ClipNote[]
  /** Live during a gesture. */
  onNotesChange?: (notes: ClipNote[], reason: NotesChangeReason) => void
  /** Once per gesture or action. */
  onNotesCommit?: (notes: ClipNote[], reason: NotesChangeReason) => void
  /** The clip loop, in beats. The piano roll owns it; the host plays it. */
  loop: ClipLoop
  onLoopChange?: (loop: ClipLoop) => void
  onLoopCommit?: (loop: ClipLoop) => void
  /** The timeline's length in beats when it runs past the clip and its loop (a track's): it scrolls to there. */
  length?: number
  /** Loop on / off is the host's: the band dims when off, and a tap on it asks to toggle. */
  loopActive?: boolean
  onLoopToggle?: () => void
  /** The transport position in beats (the playhead); null hides it. */
  position?: number | null
  /**
   * The transport position, read once per animation frame while `playing` (every 100 ms while not):
   * the playhead and the sounding notes follow it without re-rendering the editor, so the host never
   * has to render it for the position. Takes over from `position` when given.
   */
  readPosition?: () => number | null
  /** The transport runs: the notes under the playhead show as sounding. */
  playing?: boolean
  /** Click the loop row (or drag the playhead knob): seek intent, in beats. */
  onSeek?: (beat: number) => void
  /** What a key is called where the host says otherwise (a kit's "Snare"); null or absent: its note name. */
  keyNames?: (pitch: number) => KeyName | null
  /** A kit's keys: Fold shows them with the notes in use, and the roll opens folded while there are any. */
  kitKeys?: readonly number[]
  /** The host's scale: out-of-scale rows darken. Null: plain piano rows. */
  scale?: { root: number; intervals: readonly number[] } | null
  /** Beats per bar (default 4). */
  beatsPerBar?: number
  /** Tempo, for the clock row's labels and the zoom caption (default 120). */
  bpm?: number
  /** Controlled selection (note ids). Uncontrolled when absent. */
  selection?: string[]
  onSelectionChange?: (ids: string[]) => void
  /** A key tap or a note press: the host plays the sound. */
  onAudition?: (pitch: number, velocity: number, on: boolean) => void
  /** Ids for new notes (default a session-unique id). */
  makeNoteId?: () => string

  /** In place of the notes: another source the Envelopes tab automates over (a track's audio). */
  source?: PianoRollSource
  /** What the Envelopes tab can automate. None: the tab is hidden. */
  automationControls?: AutomationControl[]
  /** The lanes, by control id. */
  automation?: Record<string, AutomationLaneValue | undefined>
  onAutomationChange?: (controlId: string, lane: AutomationLaneValue) => void
  onAutomationCommit?: (controlId: string, lane: AutomationLaneValue) => void
  /** The control shown on Envelopes (uncontrolled when absent). */
  automationTarget?: string
  onAutomationTargetChange?: (controlId: string) => void
  /**
   * What is armed to record when the host's REC is on: Notes (what is played goes into the clip) and
   * Envelopes (the lane of every control a hand moves, several at once, each from its first move to
   * the take's end). An arm only marks a target; the host records, and draws its Arm (ModuleArmButton)
   * in the title row's left corner (`headStart`), as every module's beside its power.
   */
  armed?: { notes?: boolean; envelopes?: boolean }
  /** The host's REC is on: an armed tab records while the transport plays. */
  recording?: boolean
  /** The host's controls in the title row's left corner (its Arm), never folded. */
  headStart?: React.ReactNode
  /** The lanes the take is writing now (control ids): shown as recording. */
  recordingControls?: readonly string[]
  /** The tab shown (uncontrolled when absent). */
  tab?: PianoRollTab
  onTabChange?: (tab: PianoRollTab) => void
  /**
   * The host's input surfaces (this roll among them): the shown one is the block's title at the left of
   * its first row, a dropdown of the others when there are more; the roll's own views (Notes ·
   * Envelopes) sit at the row's right. The host swaps the editor on `onChange`.
   */
  surfaces?: SurfacePick
  /**
   * What the roll edits, in the host's words ("World I · Lead"): centred in the first row as its name
   * (SurfaceCaption), cut short with an ellipsis when the row runs out of room.
   */
  caption?: string
  /** The caption's icon in place of its dot (the body's glyph), 14 px. */
  captionIcon?: React.ReactNode
  /**
   * The host's own controls at the toolbar's right end, after the edit tools (a fold for a panel the
   * host shows with the roll), on every tab. Not over a `source`: its toolbar is the host's already.
   */
  toolbarEnd?: React.ReactNode

  defaultTab?: PianoRollTab
  defaultMode?: PianoRollMode
  defaultGrid?: QuantizeGridId
  defaultLane?: NoteLaneField
  /** Phone layout: taller rows, fewer of them, two bars in view, Start / Length on their own row.
   *  'auto' (default) follows the editor's own width. */
  compact?: boolean | 'auto'
  /**
   * The note grid's height in px (the keys beside it, and the Envelopes lane, follow). Default 352 in
   * the phone layout, 288 otherwise; a host with less room passes what it has (never below 48).
   */
  gridHeight?: number
  /** 'active; grid; dim' colour tokens. Active defaults to the ring colour; time chrome stays primary. */
  colors?: string
  /**
   * The surface level, as Panel's: "solid" (opaque, default), "frosted", "glass" or "clear" over a
   * live stage. Below solid the frame, the grid's rows and the bars let what is behind show through.
   */
  surface?: 'solid' | 'frosted' | 'glass' | 'clear'
  className?: string
  style?: React.CSSProperties
}

// Glyphs: Lucide-style paths at stroke 1.2, as drawn in the design.
const IC = {
  lanes: 'M3 20h18M6 20v-8M10 20v-12M14 20v-6M18 20v-10',
  draw: 'M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z',
  select: 'M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z',
  magnet: 'M6 15l-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3L6 15M5 8l4 4M12 15l4 4',
  fold: 'M12 22v-6M12 8V2M4 12H2M10 12H8M16 12h-2M22 12h-2M15 19l-3-3-3 3M15 5l-3 3-3-3',
  eye: 'M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  wand: 'M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5',
  up: 'M12 19V5M5 12l7-7 7 7',
  down: 'M12 5v14M19 12l-7 7-7-7',
  quantize: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  legato: 'M4 12h16M4 8v8M20 8v8',
  reverse: 'M8 3L4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4',
  invert: 'M21 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v3M21 16v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3M4 12H2M10 12H8M16 12h-2M22 12h-2',
  dice: 'M4 4h16v16H4zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01M15.5 8.5h.01M8.5 15.5h.01',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6',
  dup: 'M8 8h12v12H8zM4 16V4h12',
  close: 'M18 6L6 18M6 6l12 12',
  spline: 'M3 17c3-9 6-9 9-3s6 6 9-5',
  line: 'M3 18L9 8l6 6 6-9',
  step: 'M3 18h5v-7h6v-5h7',
  eraser: 'M7 21l-4.3-4.3a2.4 2.4 0 0 1 0-3.4l9.6-9.6a2.4 2.4 0 0 1 3.4 0l5.6 5.6a2.4 2.4 0 0 1 0 3.4L13 21M22 21H7M5 11l9 9',
  link: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  shape: 'M2 12c2.5-7 5-7 7.5 0s5 7 7.5 0 3.5-4 5-3',
  clear: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
}

function Glyph({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ display: 'block' }}>
      <path d={d} />
    </svg>
  )
}

const EDIT_ACTIONS: ReadonlyArray<readonly [NoteAction | 'delete' | 'dup' | 'mute', string, string, string?]> = [
  ['delete', 'Delete', 'Delete the selected notes (Delete key, or double-tap a note)'],
  ['dup', 'Duplicate', 'Duplicate the selection after itself (Cmd / Ctrl + D)'],
  ['mute', 'Mute', 'Mute or unmute the selected notes (0)'],
  ['up', 'Up', 'Transpose up a semitone (Up arrow)'],
  ['down', 'Down', 'Transpose down a semitone (Down arrow)'],
  ['quantize', 'Quantize', 'Move starts onto the grid (Cmd / Ctrl + U)'],
  ['legato', 'Legato', 'Stretch each note to the next'],
  ['reverse', 'Reverse', 'Play backwards in time'],
  ['invert', 'Invert', 'Flip pitches upside down'],
  ['x2', 'Longer', 'Twice as long', '×2'],
  ['half', 'Shorter', 'Half as long', '÷2'],
  ['humanize', 'Randomize', 'Randomize velocity a little'],
]

const LANES: ReadonlyArray<readonly [NoteLaneField, string]> = [['velocity', 'Velocity'], ['release', 'Release'], ['chance', 'Chance']]
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6
/** Beat steps for the bar.beat ruler: the beats that divide a bar, then 1, 2, 4… bars. */
const barLadder = (beatsPerBar: number): number[] => {
  const bpb = Math.max(1, Math.round(beatsPerBar))
  const out: number[] = []
  for (let d = 1; d < bpb; d += 1) if (bpb % d === 0) out.push(d)
  for (let bars = 1; bars <= 1024; bars *= 2) out.push(bars * bpb)
  return out
}
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const MUTED_INK = 'color-mix(in oklab, var(--foreground) 45%, transparent)'
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iP(hone|ad|od)/.test(navigator.platform)
const MOD = IS_MAC ? '⌘' : 'Ctrl '
/** A glyph as a cursor: a light halo under a dark stroke, so it reads on either theme. */
const glyphCursor = (d: string, x: number, y: number, fallback: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='none' stroke-linecap='round' stroke-linejoin='round'><path d='${d}' stroke='white' stroke-width='4'/><path d='${d}' stroke='black' stroke-width='1.6'/></svg>`)}") ${x} ${y}, ${fallback}`
const PENCIL_CURSOR = glyphCursor(IC.draw, 2, 20, 'crosshair')
const ERASER_CURSOR = glyphCursor(IC.eraser, 4, 17, 'pointer')
/** A note's edge, in px, that a press grabs to change its length. */
const EDGE_PX = 6
/** Room above and below the lane's arrows, so the top and bottom values stay whole. */
const LANE_PAD = 6

/**
 * A horizontal scrollbar for the time window: the thumb is the view's share of the clip. Drag it to
 * pan; press the track to jump there and keep dragging. For a pointer with no sideways wheel (a mouse,
 * a phone), where Shift + wheel or a trackpad swipe isn't at hand. Hidden when everything fits.
 */
function TimeScrollbar({ origin, view, extent, onPan }: { origin: number; view: number; extent: number; onPan: (origin: number) => void }) {
  const trackRef = React.useRef<HTMLDivElement>(null)
  const dragRef = React.useRef<StopDrag | null>(null)
  React.useEffect(() => () => dragRef.current?.(), [])
  if (view >= extent - 1e-6) return null
  const thumb = Math.max(0.04, view / extent)
  const at = origin / extent
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = trackRef.current
    if (!el || e.button !== 0) return
    e.preventDefault()
    const r = el.getBoundingClientRect()
    const onThumb = e.clientX - r.left >= at * r.width && e.clientX - r.left <= (at + thumb) * r.width
    const grab = onThumb ? (e.clientX - r.left) / r.width - at : thumb / 2
    const pan = (clientX: number) => onPan(Math.max(0, Math.min(extent - view, ((clientX - r.left) / r.width - grab) * extent)))
    if (!onThumb) pan(e.clientX)
    dragRef.current?.()
    dragRef.current = startWindowDrag((ev) => pan(ev.clientX), () => { dragRef.current = null }, e.pointerId)
  }
  return (
    <div ref={trackRef} data-slot="piano-roll-scrollbar" role="scrollbar" aria-orientation="horizontal" aria-valuemin={0} aria-valuemax={Math.round(extent - view)} aria-valuenow={Math.round(origin)} onPointerDown={down} style={{ position: 'relative', height: 10, marginTop: 4, touchAction: 'none', cursor: 'pointer', background: 'color-mix(in oklab, var(--foreground) 4%, transparent)' }}>
      <span aria-hidden style={{ position: 'absolute', top: 2, bottom: 2, left: `${at * 100}%`, width: `${thumb * 100}%`, background: 'color-mix(in oklab, var(--foreground) 28%, transparent)', cursor: 'grab' }} />
    </div>
  )
}

/**
 * PianoRoll — see the file header. Two tools, B switches them. Select (the default): a double-click
 * on empty space adds a note one grid step long (keep dragging for its length), a drag there is a
 * marquee (Shift adds) and a click leaves the insert point Paste uses; on a note, a click selects
 * (Shift toggles), a drag moves the selection in time and pitch, Alt-drag duplicates, a double-click
 * deletes. Draw: a press on empty space draws a note (drag for its length), a press on a note
 * removes it. In both, either edge of a note drags its length, and the cursor shows which of these a
 * press would do. Cmd / Ctrl places freely. Keys: arrows move (Shift: octave up / down, length left
 * / right; Alt: a bar left / right), Delete, 0 mutes, Cmd / Ctrl + A / C / X / V / D / U, Esc clears. A right-click opens
 * the same edits as a menu.
 */
export function PianoRoll(props: PianoRollProps) {
  const {
    notes,
    onNotesChange,
    onNotesCommit,
    loop,
    onLoopChange,
    onLoopCommit,
    loopActive = true,
    length = 0,
    onLoopToggle,
    position = null,
    playing = false,
    onSeek,
    scale = null,
    keyNames,
    kitKeys,
    beatsPerBar = 4,
    bpm = 120,
    onAudition,
    makeNoteId = newNoteId,
    automationControls,
    automation,
    source,
    onAutomationChange,
    onAutomationCommit,
    armed,
    recording = false,
    recordingControls,
    onTabChange,
    headStart,
    defaultTab = 'notes',
    defaultMode = 'select',
    defaultGrid = '1/16',
    defaultLane = 'velocity',
    compact: compactProp = 'auto',
    gridHeight,
    surfaces: surfacePick,
    caption,
    captionIcon,
    toolbarEnd,
    colors,
    surface = 'solid',
    readOnly,
    disabled,
    locked,
    className,
    style,
  } = props
  const solid = surface === 'solid'
  /** A fill over the surface: opaque on a solid one, see-through otherwise. */
  const over = (percent: number) => `color-mix(in oklab, var(--foreground) ${percent}%, ${solid ? 'var(--background)' : 'transparent'})`
  const live = isInteractive({ readOnly, disabled, locked })
  const [activeSlot] = colorSlots(colors, ['var(--highlight)'])
  const ink = disabled ? 'color-mix(in oklab, var(--foreground) 32%, var(--background))' : activeSlot
  const spb = 60 / Math.max(1, bpm)

  // ── size: the editor measures itself, not the screen ──────────────────────
  const rootRef = React.useRef<HTMLDivElement>(null)
  const gridRef = React.useRef<HTMLDivElement>(null)
  const laneRef = React.useRef<HTMLDivElement>(null)
  const [width, setWidth] = React.useState(960)
  React.useLayoutEffect(() => {
    const el = rootRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    setWidth(el.getBoundingClientRect().width || 960)
    const ro = new ResizeObserver((entries) => setWidth(entries[0]?.contentRect.width || el.getBoundingClientRect().width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const compact = compactProp === 'auto' ? width < 560 : compactProp

  // ── view state ────────────────────────────────────────────────────────────
  const [tabState, setTabState] = React.useState<PianoRollTab>(defaultTab)
  const tab = props.tab ?? tabState
  const setTab = (next: PianoRollTab) => {
    if (props.tab === undefined) setTabState(next)
    onTabChange?.(next)
  }
  const [mode, setMode] = React.useState<PianoRollMode>(defaultMode)
  const [grid, setGrid] = React.useState<QuantizeGridId>(defaultGrid)
  const kit = (kitKeys?.length ?? 0) > 0
  const [fold, setFold] = React.useState(kit)
  // A kit arriving or leaving (the instrument changed) folds or unfolds the roll, in the same render:
  // no frame of the other rows first. While it stays, the player's Fold is left alone.
  const [foldedFor, setFoldedFor] = React.useState(kit)
  if (foldedFor !== kit) {
    setFoldedFor(kit)
    setFold(kit)
  }
  const nameOf = (pitch: number) => keyNames?.(pitch)?.name ?? noteName(pitch)
  const [lane, setLane] = React.useState<NoteLaneField>(defaultLane)
  // The note lane (velocity, release, chance) shows only when asked for: the grid keeps the room.
  const [lanesOpen, setLanesOpen] = React.useState(false)
  const [zoom, setZoom] = React.useState<[number, number]>(() => (compactProp === true ? [55, 71] : [50, 73]))
  const [origin, setOrigin] = React.useState(0)
  const [view, setView] = React.useState(() => (compactProp === true ? 8 : 16))
  const [selState, setSelState] = React.useState<string[]>([])
  const selection = props.selection ?? selState
  const setSelection = React.useCallback((ids: string[]) => {
    if (props.selection === undefined) setSelState(ids)
    props.onSelectionChange?.(ids)
  }, [props.selection, props.onSelectionChange]) // eslint-disable-line react-hooks/exhaustive-deps
  const [band, setBand] = React.useState<{ x0: number; x1: number; y0: number; y1: number } | null>(null)
  const [ghost, setGhostState] = React.useState<ClipNote[] | null>(null)
  const ghostRef = React.useRef<ClipNote[] | null>(null)
  const setGhost = (g: ClipNote[] | null) => {
    ghostRef.current = g
    setGhostState(g)
  }
  const [heard, setHeard] = React.useState<number | null>(null)
  const [status, setStatusText] = React.useState<string | null>(null)
  // A tick with every message, so the same words twice are said twice (to a screen reader).
  const [statusTick, setStatusTick] = React.useState(0)
  const setStatus = React.useCallback((next: string | null) => {
    setStatusText(next)
    if (next != null) setStatusTick((t) => t + 1)
  }, [])
  const [targetState, setTargetState] = React.useState<string | undefined>(undefined)
  const [envDraw, setEnvDraw] = React.useState(false)
  const [envRange, setEnvRange] = React.useState<{ from: number; to: number } | null>(null)
  const [shapeMenu, setShapeMenu] = React.useState<null | 'bar' | { x: number; y: number }>(null)
  const [shapeCycles, setShapeCycles] = React.useState(1)

  // A phone layout chosen by width starts closer in, once (a track's timeline keeps its whole length).
  const compactSeen = React.useRef(false)
  React.useEffect(() => {
    if (compactProp !== 'auto' || compactSeen.current || !compact) return
    compactSeen.current = true
    setZoom([55, 71])
    setView((v) => (length > 0 ? v : Math.min(v, 8)))
  }, [compact, compactProp]) // eslint-disable-line react-hooks/exhaustive-deps

  // The clip's extent grows with the loop and the notes; it never shrinks on its own, except that a new
  // timeline length (another track, or the real one once it loads) starts it over.
  const extentFloor = React.useRef(0)
  const lengthSeen = React.useRef(length)
  if (lengthSeen.current !== length) {
    lengthSeen.current = length
    extentFloor.current = 0
  }
  const extent = Math.max(extentFloor.current, clipExtent(notes, loop, beatsPerBar), length)
  extentFloor.current = extent
  const fitView = () => {
    setOrigin(0)
    setView(extent)
  }

  // A track's timeline opens on the whole of it, zoomed out, and again whenever its length changes (it
  // may arrive after the editor, or the track change under it). Before paint, so it never shows closer.
  React.useLayoutEffect(() => {
    if (length > 0) fitView()
  }, [length]) // eslint-disable-line react-hooks/exhaustive-deps

  const controls = automationControls ?? []
  const hasEnvelopes = controls.length > 0
  const isEnv = hasEnvelopes && tab === 'envelopes'
  const target = controls.find((c) => c.id === (props.automationTarget ?? targetState)) ?? controls[0]
  const setTarget = (id: string) => {
    if (props.automationTarget === undefined) setTargetState(id)
    props.onAutomationTargetChange?.(id)
  }
  const targetLane: AutomationLaneValue = (target && automation?.[target.id]) || { ...EMPTY_AUTOMATION_LANE, shape: target?.binary ? 'step' : 'line' }

  // ── grid ──────────────────────────────────────────────────────────────────
  const [gridW, setGridW] = React.useState(800)
  React.useLayoutEffect(() => {
    const el = gridRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => setGridW(entries[0]?.contentRect.width || 800))
    ro.observe(el)
    return () => ro.disconnect()
  }, [isEnv])
  const stepBeats = React.useMemo((): number | null => {
    if (grid === 'none') return null
    if (grid === 'auto') {
      const ppb = gridW / view
      return [0.125, 0.25, 0.5, 1, 2, 4].find((x) => x * ppb >= 18) ?? 4
    }
    return quantizeStepBeats(grid, beatsPerBar)
  }, [grid, gridW, view, beatsPerBar])
  const snapD = (d: number, free: boolean) => (!stepBeats || free ? d : Math.round(d / stepBeats) * stepBeats)

  const rows = React.useMemo(() => visibleRows(notes, zoom, fold, kitKeys), [notes, zoom, fold, kitKeys])
  const rowOf = React.useMemo(() => new Map(rows.map((p, i) => [p, i])), [rows])
  const R = rows.length
  const rowH = 100 / R
  const pc = (b: number) => ((b - origin) / view) * 100

  const zoomAbout = React.useCallback((factor: number, frac: number) => {
    setView((v) => {
      const next = Math.max(1, Math.min(extent, v * factor))
      setOrigin((o) => Math.max(0, Math.min(extent - next, o + frac * v - frac * next)))
      return next
    })
  }, [extent])
  const scrollPitch = (d: number) => setZoom(([lo, hi]) => (lo + d < 0 || hi + d > 127 ? [lo, hi] : [lo + d, hi + d]))

  // Wheel on the grid: Ctrl / Alt / Cmd zooms time, Shift (or a sideways swipe) pans, plain scrolls pitch.
  const wheelAcc = React.useRef(0)
  const viewRef = React.useRef({ origin, view, extent })
  viewRef.current = { origin, view, extent }
  React.useEffect(() => {
    const el = gridRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      const r = el.getBoundingClientRect()
      e.preventDefault()
      const v = viewRef.current
      if (e.ctrlKey || e.metaKey || e.altKey) zoomAbout(Math.exp(e.deltaY * 0.0015), (e.clientX - r.left) / r.width)
      else if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        const d = ((e.deltaX || e.deltaY) / r.width) * v.view
        setOrigin((o) => Math.max(0, Math.min(v.extent - v.view, o + d)))
      } else {
        wheelAcc.current += e.deltaY
        if (Math.abs(wheelAcc.current) > 30) {
          scrollPitch(wheelAcc.current > 0 ? -1 : 1)
          wheelAcc.current = 0
        }
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAbout, isEnv])

  // ── edits ─────────────────────────────────────────────────────────────────
  const dragRef = React.useRef<StopDrag | null>(null)
  React.useEffect(() => () => dragRef.current?.(), [])
  const follow = (e: React.PointerEvent, move: (ev: PointerEvent) => void, end?: (ev: PointerEvent | null) => void) => {
    dragRef.current?.()
    dragRef.current = startWindowDrag(move, (ev) => {
      dragRef.current = null
      end?.(ev)
    }, e.pointerId)
  }
  const change = (next: ClipNote[], reason: NotesChangeReason) => onNotesChange?.(next, reason)
  const commit = (next: ClipNote[], reason: NotesChangeReason) => {
    onNotesChange?.(next, reason)
    onNotesCommit?.(next, reason)
  }
  // The key being heard, in a ref: a gesture's handlers outlive the render they were made in, and
  // the off has to name the key the last on struck, or that note never ends.
  const heardRef = React.useRef<number | null>(null)
  const audition = (pitch: number | null, velocity = 100) => {
    const was = heardRef.current
    if (was === pitch) return
    if (was != null) onAudition?.(was, velocity, false)
    if (pitch != null) onAudition?.(pitch, velocity, true)
    heardRef.current = pitch
    setHeard(pitch)
  }
  // Leaving (or a gate closing mid-gesture) ends whatever is still heard.
  const onAuditionRef = React.useRef(onAudition)
  onAuditionRef.current = onAudition
  React.useEffect(() => () => {
    if (heardRef.current != null) onAuditionRef.current?.(heardRef.current, 0, false)
  }, [])
  const doublePress = React.useMemo(() => makeDoublePress(320), [])

  // What a press at a point would grab: a note (topmost first) and which part of it.
  const hitAt = (clientX: number, clientY: number) => {
    const r = gridRef.current!.getBoundingClientRect()
    // A point in the grid: fractions across and down, the beat, the row. Gestures map moves with it too.
    const at = (ev: { clientX: number; clientY: number }) => {
      const x = (ev.clientX - r.left) / r.width
      const y = (ev.clientY - r.top) / r.height
      return { x, y, b: origin + x * view, ri: Math.max(0, Math.min(R - 1, Math.floor(y * R))) }
    }
    const g = at({ clientX, clientY })
    // Topmost first: the last drawn note under the point.
    let hit: ClipNote | undefined
    for (let i = notes.length - 1; i >= 0; i--) {
      const n = notes[i]
      if (rowOf.get(n.pitch) === g.ri && g.b >= n.start && g.b <= n.start + n.length) {
        hit = n
        break
      }
    }
    let zone: 'start' | 'end' | 'body' | null = null
    if (hit) {
      const px = clientX - r.left
      const startPx = ((hit.start - origin) / view) * r.width
      const widthPx = (hit.length / view) * r.width
      if (px > startPx + widthPx - EDGE_PX && widthPx > 10) zone = 'end'
      else if (px < startPx + EDGE_PX && widthPx > EDGE_PX * 3) zone = 'start'
      else zone = 'body'
    }
    return { r, at, g, hit, zone }
  }
  const cursorFor = (zone: 'start' | 'end' | 'body' | null, copy: boolean) => {
    if (!live) return 'default'
    if (zone === 'start' || zone === 'end') return 'ew-resize'
    if (zone === 'body') return mode === 'draw' ? ERASER_CURSOR : copy ? 'copy' : 'grab'
    return mode === 'draw' ? PENCIL_CURSOR : 'default'
  }
  // Hover: the cursor says what a press would do. Straight on the element, no render.
  const gridHover = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = gridRef.current
    if (!el || e.buttons) return
    el.style.cursor = cursorFor(hitAt(e.clientX, e.clientY).zone, e.altKey)
  }

  // A new note one grid step long where the press is; dragging on sets its length.
  const drawNote = (e: React.PointerEvent, b: number, ri: number, at: (ev: { clientX: number; clientY: number }) => { b: number }, free: (ev: { metaKey: boolean; ctrlKey: boolean }) => boolean) => {
    const step = stepBeats
    const len = step || 0.25
    let s0 = step && !free(e) ? Math.floor(b / step + 1e-6) * step : b
    s0 = Math.max(0, Math.min(CLIP_MAX_BEATS - len, s0))
    const note: ClipNote = { id: makeNoteId(), pitch: rows[ri], start: s0, length: len, velocity: 100, release: DEFAULT_RELEASE, chance: DEFAULT_CHANCE }
    const added = notes.concat(note)
    let latest = added
    change(added, 'add')
    setSelection([note.id])
    audition(note.pitch)
    setStatus(`Added ${nameOf(note.pitch)} at ${barBeatSixteenth(s0, beatsPerBar)}`)
    follow(e, (ev) => {
      let end = at(ev).b
      if (step && !free(ev)) end = Math.ceil(end / step - 1e-6) * step
      const length = Math.max(len, Math.min(CLIP_MAX_BEATS, end) - s0)
      latest = added.map((x) => (x.id === note.id ? { ...x, length } : x))
      change(latest, 'add')
    }, () => {
      audition(null)
      onNotesCommit?.(latest, 'add')
    })
  }

  // Where Paste puts notes: the last click on empty space (Select), else after what was copied.
  const insertRef = React.useRef<number | null>(null)
  const clipboardRef = React.useRef<ClipNote[]>([])

  const lastPointer = React.useRef('mouse')
  const gridDown = (e: React.PointerEvent<HTMLDivElement>) => {
    lastPointer.current = e.pointerType
    const el = gridRef.current
    if (!live || !el || e.button !== 0) return
    // On a Mac, Ctrl-click is a right-click: the menu opens, nothing is drawn.
    if (IS_MAC && e.ctrlKey && !e.metaKey) return
    rootRef.current?.focus({ preventScroll: true })
    e.preventDefault()
    const { at, g, hit, zone } = hitAt(e.clientX, e.clientY)
    const free = (ev: { metaKey: boolean; ctrlKey: boolean }) => ev.metaKey || ev.ctrlKey
    const pitchBy = (p: number, dRow: number) => {
      if (!fold) return clampPitch(p - dRow)
      const i = rowOf.get(p) ?? -1
      return rows[Math.max(0, Math.min(R - 1, i + dRow))]
    }

    // Draw: a press on a note's body removes it.
    if (hit && zone === 'body' && mode === 'draw') {
      commit(notes.filter((n) => n.id !== hit.id), 'delete')
      setSelection(selection.filter((i) => i !== hit.id))
      setStatus(`Removed ${nameOf(hit.pitch)}`)
      el.style.cursor = cursorFor(null, false)
      return
    }

    if (hit) {
      // A double-click on the body deletes; on an edge, two quick drags stay two resizes.
      if (mode === 'select' && zone === 'body' && doublePress(hit.id)) {
        commit(notes.filter((n) => n.id !== hit.id), 'delete')
        setSelection(selection.filter((i) => i !== hit.id))
        setStatus(`Deleted ${nameOf(hit.pitch)}`)
        el.style.cursor = cursorFor(null, false)
        return
      }
      let sel = selection
      if (e.shiftKey || (compact && mode === 'select')) sel = sel.includes(hit.id) ? sel.filter((i) => i !== hit.id) : sel.concat(hit.id)
      else if (!sel.includes(hit.id)) sel = [hit.id]
      const ids = sel.includes(hit.id) ? sel : [hit.id]
      const originals = notes.filter((n) => ids.includes(n.id))
      const dup = e.altKey && zone === 'body'
      setSelection(sel)
      setStatus(null)
      audition(hit.pitch, hit.velocity)
      el.style.cursor = zone === 'body' ? (dup ? 'copy' : 'grabbing') : 'ew-resize'
      let moved: ClipNote[] | null = null
      let reason: NotesChangeReason = 'move'
      follow(e, (ev) => {
        const g2 = at(ev)
        const d = snapD(g2.b - g.b, free(ev))
        if (zone === 'start' || zone === 'end') {
          // Either edge changes the length: the end moves the note's end, the start its start
          // (the end stays). Never shorter than a grid step (or the note, if it already is).
          const min = stepBeats || 0.125
          const next = notes.map((n) => {
            const o = originals.find((x) => x.id === n.id)
            if (!o) return n
            if (zone === 'end') return { ...n, length: Math.min(Math.max(Math.min(min, o.length), o.length + d), CLIP_MAX_BEATS - n.start) }
            const end = o.start + o.length
            const start = Math.max(0, Math.min(end - Math.min(min, o.length), o.start + d))
            return { ...n, start, length: end - start }
          })
          reason = 'length'
          moved = next
          change(next, 'length')
          const h = next.find((n) => n.id === hit.id)
          if (h) setStatus(zone === 'end' ? `Length ${+h.length.toFixed(3)} beats` : `Start ${barBeatSixteenth(h.start, beatsPerBar)} · length ${+h.length.toFixed(3)} beats`)
          return
        }
        const shifted = moveNotes(originals, d, (o) => pitchBy(o.pitch, g2.ri - g.ri))
        if (dup) {
          setGhost(shifted)
          return
        }
        const byId = new Map(shifted.map((m) => [m.id, m]))
        const next = notes.map((n) => byId.get(n.id) ?? n)
        moved = next
        change(next, 'move')
        const h = byId.get(hit.id)
        if (h) {
          audition(h.pitch, h.velocity)
          setStatus(`${nameOf(h.pitch)} at ${barBeatSixteenth(h.start, beatsPerBar)}`)
        }
      }, (ev) => {
        audition(null)
        el.style.cursor = cursorFor(zone, false)
        if (dup) {
          const gh = ghostRef.current
          setGhost(null)
          if (gh) {
            const copies = gh.map((o) => ({ ...o, id: makeNoteId() }))
            commit(notes.concat(copies), 'add')
            setSelection(copies.map((c) => c.id))
            setStatus(`${copies.length} duplicated`)
          }
          return
        }
        if (moved) onNotesCommit?.(moved, reason)
      })
      return
    }

    if (mode === 'draw') {
      drawNote(e, g.b, g.ri, at, free)
      return
    }

    // Select on empty space: a double press adds a note there; one press drags a marquee (Shift
    // adds to the selection), and a plain click clears it and leaves the insert point.
    const cell = `empty:${g.ri}:${Math.floor(g.b / (stepBeats || 0.25))}`
    if (doublePress(cell)) {
      drawNote(e, g.b, g.ri, at, free)
      return
    }
    const insertAt = stepBeats && !free(e) ? Math.floor(g.b / stepBeats + 1e-6) * stepBeats : g.b
    const base = e.shiftKey ? selection : []
    let dragged = false
    follow(e, (ev) => {
      if (!dragged && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return
      dragged = true
      const g2 = at(ev)
      const b0 = Math.min(g.b, g2.b)
      const b1 = Math.max(g.b, g2.b)
      const r0 = Math.min(g.ri, g2.ri)
      const r1 = Math.max(g.ri, g2.ri)
      const ids = notes.filter((n) => {
        const ri = rowOf.get(n.pitch) ?? -1
        return ri >= r0 && ri <= r1 && n.start < b1 && n.start + n.length > b0
      }).map((n) => n.id)
      setBand({ x0: Math.min(g.x, g2.x), x1: Math.max(g.x, g2.x), y0: Math.min(g.y, g2.y), y1: Math.max(g.y, g2.y) })
      setSelection(Array.from(new Set(base.concat(ids))))
    }, () => {
      // A plain click (not a marquee) leaves the insert point.
      if (!dragged) {
        setSelection(base)
        insertRef.current = insertAt
      }
      setBand(null)
    })
  }

  // The note lane: each value is an arrow as long as its note, at the value's height. With a
  // selection, only selected notes change; without one, the press grabs the arrow nearest in height
  // (one note of a chord), and sweeping sideways draws onto every note crossed.
  const laneDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = laneRef.current
    if (!live || !el || e.button !== 0) return
    e.preventDefault()
    const r = el.getBoundingClientRect()
    const [lo0, max] = laneRange(lane)
    const tol = (6 / r.width) * view
    const beatAt = (ev: { clientX: number }) => origin + ((ev.clientX - r.left) / r.width) * view
    const valAt = (ev: { clientY: number }) => Math.max(lo0, Math.min(max, Math.round((1 - (ev.clientY - r.top - LANE_PAD) / (r.height - LANE_PAD * 2)) * max)))
    const under = (n: ClipNote, lo: number, hi: number) => n.start - tol <= hi && n.start + Math.max(n.length, tol) >= lo
    const b0 = beatAt(e)
    let grabbed: string | null = null
    if (!selection.length) {
      const y0 = (e.clientY - r.top - LANE_PAD) / (r.height - LANE_PAD * 2)
      const cands = notes.filter((n) => under(n, b0, b0))
      if (cands.length) grabbed = cands.reduce((best, n) => (Math.abs(1 - laneValue(n, lane) / max - y0) < Math.abs(1 - laneValue(best, lane) / max - y0) ? n : best)).id
    }
    let sweeping = false
    let prev = b0
    let latest = notes
    const names = { velocity: 'Velocity', release: 'Release velocity', chance: 'Chance' }
    const apply = (ev: { clientX: number; clientY: number }) => {
      const b = beatAt(ev)
      const val = valAt(ev)
      if (!sweeping && Math.abs(ev.clientX - e.clientX) > 8) sweeping = true
      const lo = Math.min(prev, b)
      const hi = Math.max(prev, b)
      prev = b
      const hits = (n: ClipNote) => (selection.length ? selection.includes(n.id) && under(n, lo, hi) : grabbed && !sweeping ? n.id === grabbed : under(n, lo, hi))
      latest = latest.map((n) => (hits(n) ? { ...n, [lane]: val } : n))
      change(latest, 'lane')
      setStatus(`${names[lane]} ${val}${lane === 'chance' ? ' %' : ''}`)
    }
    apply(e)
    follow(e, apply, () => onNotesCommit?.(latest, 'lane'))
  }

  // Hover on the lane: near an arrow the cursor says it moves up and down. Straight on the element.
  const laneHover = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = laneRef.current
    if (!el || e.buttons) return
    const r = el.getBoundingClientRect()
    const b = origin + ((e.clientX - r.left) / r.width) * view
    const [, max] = laneRange(lane)
    const near = live && notes.some((n) => b >= n.start && b <= n.start + n.length && rowOf.has(n.pitch)
      && Math.abs(r.top + LANE_PAD + (1 - laneValue(n, lane) / max) * (r.height - LANE_PAD * 2) - e.clientY) <= 6)
    el.style.cursor = !live ? 'default' : near ? 'ns-resize' : 'crosshair'
  }

  const deleteSelection = () => {
    if (!live || !selection.length) return
    commit(notes.filter((n) => !selection.includes(n.id)), 'delete')
    setStatus(`${selection.length} ${selection.length === 1 ? 'note' : 'notes'} deleted`)
    setSelection([])
  }
  const duplicateSelection = () => {
    if (!live || !selection.length) return
    const copies = duplicateAfter(notes, selection, { makeId: makeNoteId })
    if (!copies.length) return
    commit(notes.concat(copies), 'add')
    setSelection(copies.map((c) => c.id))
    setStatus(`${copies.length} duplicated after`)
  }
  const runAction = (action: NoteAction) => {
    if (!live) return
    const ids = editTargets(notes, selection).map((n) => n.id)
    if (!ids.length) return
    commit(applyNoteAction(notes, ids, action, { step: stepBeats || 0.25 }), 'action')
    setStatus(`${action} · ${ids.length} notes`)
  }
  const muteSelection = () => {
    const ids = editTargets(notes, selection).map((n) => n.id)
    if (!live || !ids.length) return
    const next = toggleMute(notes, ids)
    commit(next, 'action')
    setStatus(`${ids.length} ${ids.length === 1 ? 'note' : 'notes'} ${next.find((n) => n.id === ids[0])?.muted ? 'muted' : 'unmuted'}`)
  }
  const copySelection = (cut: boolean) => {
    const picked = notes.filter((n) => selection.includes(n.id))
    if (!picked.length) return
    clipboardRef.current = picked
    // A new copy pastes right after itself until a click picks another place.
    insertRef.current = null
    if (cut && live) {
      commit(notes.filter((n) => !selection.includes(n.id)), 'delete')
      setSelection([])
    }
    setStatus(`${picked.length} ${picked.length === 1 ? 'note' : 'notes'} ${cut ? 'cut' : 'copied'}`)
  }
  // Paste at the insert point (or `at`), else right after what was copied; the next paste follows on.
  const paste = (at?: number) => {
    const copied = clipboardRef.current
    if (!live || !copied.length) return
    const s0 = Math.min(...copied.map((n) => n.start))
    const span = Math.max(...copied.map((n) => n.start + n.length)) - s0
    const where = at ?? insertRef.current ?? s0 + span
    const copies = pasteAt(copied, where, { makeId: makeNoteId })
    if (!copies.length) return
    commit(notes.concat(copies), 'add')
    setSelection(copies.map((c) => c.id))
    insertRef.current = where + span
    setStatus(`${copies.length} pasted at ${barBeatSixteenth(where, beatsPerBar)}`)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!live) return
    // Envelopes: Delete removes the selected points, Escape lets the selection go.
    if (isEnv) {
      if ((e.target as HTMLElement).closest('input, [contenteditable]')) return
      if ((e.key === 'Delete' || e.key === 'Backspace') && envRange) {
        e.preventDefault()
        deleteEnvPoints()
      } else if (e.key === 'Escape') setEnvRange(null)
      return
    }
    if ((e.target as HTMLElement).closest('input, [contenteditable]')) return
    const k = e.key
    const mod = e.metaKey || e.ctrlKey
    const step = stepBeats || 0.25
    if (mod && (k === 'a' || k === 'A')) {
      e.preventDefault()
      setSelection(notes.map((n) => n.id))
      return
    }
    if (mod && (k === 'v' || k === 'V')) {
      e.preventDefault()
      paste()
      return
    }
    if (!mod && (k === 'b' || k === 'B')) {
      setMode((m) => (m === 'draw' ? 'select' : 'draw'))
      return
    }
    if (k === 'Escape') {
      setSelection([])
      return
    }
    // As the Edit group's Mute and Quantize: the selection, or every note without one.
    if (!mod && k === '0') {
      e.preventDefault()
      muteSelection()
      return
    }
    if (mod && (k === 'u' || k === 'U')) {
      e.preventDefault()
      runAction('quantize')
      return
    }
    if (!selection.length) return
    const ids = selection
    const update = (fn: (n: ClipNote) => Partial<ClipNote>, reason: NotesChangeReason = 'move') => commit(notes.map((n) => (ids.includes(n.id) ? { ...n, ...fn(n) } : n)), reason)
    if (k === 'Delete' || k === 'Backspace') {
      e.preventDefault()
      deleteSelection()
    } else if (k === 'ArrowUp' || k === 'ArrowDown') {
      e.preventDefault()
      const d = (k === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 12 : 1)
      update((n) => ({ pitch: clampPitch(n.pitch + d) }))
    } else if ((k === 'ArrowLeft' || k === 'ArrowRight') && e.shiftKey) {
      // Shift: the length, a grid step at a time, never below one.
      e.preventDefault()
      const d = k === 'ArrowRight' ? step : -step
      update((n) => ({ length: Math.max(Math.min(step, n.length), Math.min(CLIP_MAX_BEATS - n.start, n.length + d)) }), 'length')
    } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
      // A grid step; Alt: a bar.
      e.preventDefault()
      const d = (k === 'ArrowRight' ? 1 : -1) * (e.altKey ? beatsPerBar : step)
      update((n) => ({ start: Math.max(0, Math.min(CLIP_MAX_BEATS - n.length, n.start + d)) }))
    } else if (mod && (k === 'd' || k === 'D')) {
      e.preventDefault()
      duplicateSelection()
    } else if (mod && (k === 'c' || k === 'C' || k === 'x' || k === 'X')) {
      e.preventDefault()
      copySelection(k === 'x' || k === 'X')
    }
  }

  // ── rulers, loop, playhead ────────────────────────────────────────────────
  const snapLoop = (x: number) => {
    const st = stepBeats || 1
    return Math.max(0, Math.min(CLIP_MAX_BEATS, Math.round(x / st) * st))
  }
  const setLoop = (next: ClipLoop, status?: string) => {
    onLoopChange?.(next)
    if (status) setStatus(status)
  }
  // A seek moves the playhead at once, without waiting for the host to render the editor again.
  const seek = (beat: number) => {
    onSeek?.(beat)
    requestAnimationFrame(() => placeRef.current())
  }
  const loopEnd = loop.start + loop.length
  // The rows above the grid, as the Track player's: zoom (drag up / down, double-click fits), loop
  // (drag empty space to draw it; on Envelopes, the range for shapes) and seek (press or drag).
  const zoomRowDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    // A double tap fits (a touch does not always send dblclick); the mouse keeps onDoubleClick.
    if (e.pointerType === 'touch' && doublePress('ruler')) {
      fitView()
      return
    }
    const r = e.currentTarget.getBoundingClientRect()
    let y = e.clientY
    follow(e, (ev) => {
      // Down zooms in, up zooms out, about the pointer.
      zoomAbout(Math.exp(-(ev.clientY - y) * 0.012), (ev.clientX - r.left) / r.width)
      y = ev.clientY
    })
  }
  const loopRowDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!live || e.button !== 0) return
    const r = e.currentTarget.getBoundingClientRect()
    const b0 = origin + ((e.clientX - r.left) / r.width) * view
    let drew = false
    let latest = loop
    follow(e, (ev) => {
      if (!drew && Math.abs(ev.clientX - e.clientX) < 3) return
      drew = true
      const b1 = origin + ((ev.clientX - r.left) / r.width) * view
      const a = snapLoop(Math.min(b0, b1))
      const z = snapLoop(Math.max(b0, b1))
      if (z <= a) return
      const span = `${barBeatSixteenth(a, beatsPerBar)} – ${barBeatSixteenth(z, beatsPerBar)}`
      latest = { start: a, length: z - a }
      setLoop(latest, `Loop ${span}`)
    }, () => {
      if (drew) {
        onLoopCommit?.(latest)
        if (!loopActive) onLoopToggle?.()
      }
    })
  }
  const seekRowDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || locked || e.button !== 0) return
    const r = e.currentTarget.getBoundingClientRect()
    // The view as it is now: playing, it can follow the playhead mid-drag.
    const at = (ev: { clientX: number }) => {
      const v = viewRef.current
      return Math.max(0, Math.min(v.extent, v.origin + ((ev.clientX - r.left) / r.width) * v.view))
    }
    seek(at(e))
    follow(e, (ev) => seek(at(ev)))
  }
  const loopBodyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation()
    if (!live || e.button !== 0) return
    const r = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect()
    const at = (ev: { clientX: number }) => origin + ((ev.clientX - r.left) / r.width) * view
    const b0 = at(e)
    const L = { ...loop }
    let moved = false
    let latest = loop
    follow(e, (ev) => {
      if (Math.abs(ev.clientX - e.clientX) < 3 && !moved) return
      moved = true
      let d = snapD(at(ev) - b0, ev.metaKey || ev.ctrlKey)
      d = Math.max(-L.start, Math.min(CLIP_MAX_BEATS - (L.start + L.length), d))
      latest = { start: L.start + d, length: L.length }
      setLoop(latest, `Loop ${barBeatSixteenth(latest.start, beatsPerBar)} – ${barBeatSixteenth(latest.start + latest.length, beatsPerBar)}`)
    }, () => {
      if (moved) onLoopCommit?.(latest)
      else onLoopToggle?.()
    })
  }
  const loopEdgeDown = (edge: 'start' | 'end') => (e: React.PointerEvent<HTMLSpanElement>) => {
    e.stopPropagation()
    if (!live || e.button !== 0) return
    const r = (e.currentTarget.parentElement?.parentElement as HTMLElement).getBoundingClientRect()
    const min = stepBeats || 1
    let latest = loop
    follow(e, (ev) => {
      const b = snapLoop(origin + ((ev.clientX - r.left) / r.width) * view)
      if (edge === 'start') {
        const a = Math.max(0, Math.min(b, loopEnd - min))
        latest = { start: a, length: loopEnd - a }
      } else {
        const z = Math.min(CLIP_MAX_BEATS, Math.max(b, loop.start + min))
        latest = { start: loop.start, length: z - loop.start }
      }
      setLoop(latest, `Loop ${barBeatSixteenth(latest.start, beatsPerBar)} – ${barBeatSixteenth(latest.start + latest.length, beatsPerBar)}`)
    }, () => onLoopCommit?.(latest))
  }
  const knobDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    e.stopPropagation()
    const p0 = readRef.current()
    if (disabled || locked || p0 == null) return
    const r = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect()
    const x0 = e.clientX
    follow(e, (ev) => seek(Math.max(0, Math.min(extent, p0 + ((ev.clientX - x0) / r.width) * viewRef.current.view))))
  }
  // Keyboard column: drag sideways to zoom pitch, up / down to scroll, tap a key to hear it.
  const keysDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || locked || e.button !== 0) return
    const x0 = e.clientX
    const y0 = e.clientY
    const z0 = zoom
    const box = e.currentTarget.getBoundingClientRect()
    const pitch = rows[Math.max(0, Math.min(R - 1, Math.floor(((e.clientY - box.top) / box.height) * R)))]
    let moved = false
    audition(pitch)
    follow(e, (ev) => {
      if (fold) return
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return
      if (!moved) audition(null)
      moved = true
      const grow = Math.round((ev.clientX - x0) / 14)
      const shift = Math.round((ev.clientY - y0) / (box.height / (z0[1] - z0[0] + 1)))
      let lo = z0[0] - grow + shift
      let hi = z0[1] + grow + shift
      if (hi - lo < 11) {
        const c = (lo + hi) / 2
        lo = Math.round(c - 5.5)
        hi = lo + 11
      }
      if (hi - lo > 47) {
        const c = (lo + hi) / 2
        lo = Math.round(c - 23.5)
        hi = lo + 47
      }
      if (lo < 0) {
        hi -= lo
        lo = 0
      }
      if (hi > 127) {
        lo -= hi - 127
        hi = 127
      }
      setZoom([lo, hi])
      setStatus(`Pitch view ${nameOf(lo)} – ${nameOf(hi)}`)
    }, () => {
      if (!moved) {
        audition(null)
        setStatus(`Heard ${nameOf(pitch)}`)
      }
    })
  }

  // ── derived view ──────────────────────────────────────────────────────────
  let lineStep = stepBeats || 0.25
  while (view / lineStep > 128) lineStep *= 2
  const lines: Array<readonly [number, number]> = []
  for (let b = Math.ceil(origin / lineStep - 1e-6) * lineStep; b <= origin + view + 1e-6; b += lineStep) {
    const bar = near(b / beatsPerBar, Math.round(b / beatsPerBar))
    const beat = near(b, Math.round(b))
    lines.push([b, bar ? 2 : beat ? 1 : 0])
  }
  const ppb = Math.max(1, gridW) / view
  // Label steps come from the zoom, with no top rung: a long clip zoomed out labels every 8, 16, 64
  // bars… rather than piling the densest capped step into one smear. Beats that divide the bar, then
  // whole bars doubling, so every label still sits on a bar or a beat. An unmeasured (0 px) grid
  // counts as 1 px, so it labels sparsely rather than every beat.
  const barStep = chooseLabelStep(ppb, barLadder(beatsPerBar), 44)
  const barLabels: Array<{ b: number; text: string; strong: boolean }> = []
  for (let b = Math.ceil(origin / barStep) * barStep; b <= origin + view + 1e-6; b += barStep) {
    const strong = near(b % beatsPerBar, 0)
    barLabels.push({ b, strong, text: strong ? String(b / beatsPerBar + 1) : `${Math.floor(b / beatsPerBar) + 1}.${Math.floor(b % beatsPerBar) + 1}` })
  }
  const pps = Math.max(1, gridW) / (view * spb)
  // Whole seconds and up: the clock reads m:ss, so a half-second step would print each second twice.
  const timeStep = chooseLabelStep(pps, TIME_STEP_LADDER_SEC, 72)
  const timeLabels: number[] = []
  for (let t = Math.ceil((origin * spb) / timeStep) * timeStep; t <= (origin + view) * spb + 1e-6; t += timeStep) timeLabels.push(t)

  const visible = notes.filter((n) => n.start + n.length > origin && n.start < origin + view && rowOf.has(n.pitch))
  const dimStyle: React.CSSProperties = { position: 'absolute', top: 0, bottom: 0, pointerEvents: 'none', background: 'color-mix(in oklab, var(--background) 55%, transparent)', zIndex: 5 }
  const loopA = Math.max(0, Math.min(100, pc(loop.start)))
  const loopB = Math.max(0, Math.min(100, pc(loopEnd)))
  const dims = loopActive ? (
    <>
      <span aria-hidden style={{ ...dimStyle, left: 0, width: `${loopA}%` }} />
      <span aria-hidden style={{ ...dimStyle, left: `${loopB}%`, right: 0 }} />
    </>
  ) : null
  // The playhead's spans are placed by `place` below (hidden until then), not by the render.
  const hasHead = props.readPosition != null || position != null
  const playhead = hasHead ? <span aria-hidden data-slot="piano-roll-playhead" data-playhead="" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, visibility: 'hidden', width: 2, marginLeft: -1, background: 'var(--primary)', pointerEvents: 'none', zIndex: 20 }} /> : null
  const vlines = (sub: boolean) => lines.filter(([, w]) => sub || w > 0).map(([b, w]) => (
    <span key={b} aria-hidden style={{ position: 'absolute', top: 0, bottom: 0, width: 1, pointerEvents: 'none', left: `${pc(b)}%`, background: `color-mix(in oklab, var(--foreground) ${w === 2 ? 22 : w === 1 ? 10 : 4}%, transparent)` }} />
  ))

  // ── playhead and sounding notes, straight on the DOM ──────────────────────
  // Playing, they move every frame: done as a render of the whole editor (every note, the rulers),
  // that is what made playback stutter. Here a render only collects the elements; `place` reads the
  // position and moves them, after each render and, with `readPosition`, on every frame while playing.
  const readRef = React.useRef<() => number | null>(() => null)
  readRef.current = props.readPosition ?? (() => position)
  const playingRef = React.useRef(playing)
  playingRef.current = playing
  const headEls = React.useRef<HTMLElement[]>([])
  const soundEls = React.useRef<HTMLElement[]>([])
  const noteById = React.useRef(new Map<string, ClipNote>())
  noteById.current = React.useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes])
  const place = React.useCallback(() => {
    const beat = readRef.current()
    const on = playingRef.current
    const v = viewRef.current
    // The view follows the transport off-screen.
    if (beat != null && on && (beat > v.origin + v.view || beat < v.origin)) {
      const next = Math.max(0, Math.min(v.extent - v.view, beat))
      viewRef.current = { ...v, origin: next }
      setOrigin(next)
    }
    const { origin: o, view: w } = viewRef.current
    const x = beat == null ? -1 : ((beat - o) / w) * 100
    const shown = x >= 0 && x <= 100
    for (const el of headEls.current) {
      el.style.visibility = shown ? 'visible' : 'hidden'
      if (shown) el.style.left = `${x}%`
    }
    for (const el of soundEls.current) {
      const n = noteById.current.get(el.dataset.soundId ?? '')
      const sounds = !!n && on && beat != null && !n.muted && beat >= n.start && beat < n.start + n.length
      if ((el.dataset.sounding === '1') === sounds) continue
      if (sounds) {
        el.dataset.sounding = '1'
        el.style.setProperty('--pr-sound', 'var(--foreground)')
      } else {
        delete el.dataset.sounding
        el.style.removeProperty('--pr-sound')
      }
    }
  }, [])
  const placeRef = React.useRef(place)
  placeRef.current = place
  React.useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    headEls.current = Array.from(root.querySelectorAll<HTMLElement>('[data-playhead]'))
    soundEls.current = Array.from(root.querySelectorAll<HTMLElement>('[data-sound-id]'))
    place()
  })
  const reading = props.readPosition != null
  React.useEffect(() => {
    if (!reading) return
    // Stopped, a seek from elsewhere (another device in a room, the host's own transport) still
    // moves the playhead: a slower check, still no render.
    if (!playing) {
      const timer = window.setInterval(place, 100)
      return () => window.clearInterval(timer)
    }
    let frame = 0
    const tick = () => {
      place()
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, reading, place])

  const selected = notes.filter((n) => selection.includes(n.id))
  let readout = status ?? (isEnv
    ? 'Click the line to add a point, drag a point to move it, double-click it to remove · drag empty space to select'
    : mode === 'draw'
      ? 'Draw: click to add a note, click a note to remove it · B for Select'
      : 'Double-click to add a note, drag notes or an edge, drag empty space to select · B for Draw')
  if (!isEnv && selected.length === 1) {
    const n = selected[0]
    readout = `${nameOf(n.pitch)} · ${barBeatSixteenth(n.start, beatsPerBar)} · ${+n.length.toFixed(3)} beats · velocity ${n.velocity} · release ${n.release ?? DEFAULT_RELEASE} · chance ${n.chance ?? DEFAULT_CHANCE} %`
  } else if (!isEnv && selected.length > 1) {
    readout = `${selected.length} notes selected · ${nameOf(Math.min(...selected.map((n) => n.pitch)))}–${nameOf(Math.max(...selected.map((n) => n.pitch)))}`
  }
  if (!live) readout = readOnly ? 'Read-only: plays and seeks, no editing' : locked ? 'Locked' : 'Disabled'
  // The source's own tab: its editor says what it does, the roll's lines say nothing.
  const onSource = !!source && !isEnv
  if (onSource) readout = ''
  // The tab shown is armed: what REC does there, while it holds.
  // What the tab shown records into, while armed: the notes on Notes, the picked control's lane on Envelopes.
  const tabArmed = (isEnv ? !!target && !!armed?.envelopes : !onSource && !!armed?.notes)
  const recState = !tabArmed ? null : !recording ? 'armed · REC records' : playing ? '● recording' : 'REC on · play to record'
  const editTarget = isEnv && target
    ? recState
      ? `${recState} ${recordingControls?.length ? controls.filter((c) => recordingControls.includes(c.id)).map((c) => c.label).join(', ') : 'the controls you move'}`
      : `${target.group} · ${target.label}${targetLane.linked ? (source ? ' · linked to the loop' : ' · linked to clip loop') : ` · own length ${targetLane.lengthBeats ?? 6} beats`}`
    : recState ? `${recState} the notes you play` : `Edit → ${selection.length ? `${selection.length} selected` : 'all notes'}`

  // Without a status line (a phone; a desktop whose head is the surface title and the views) what it
  // carried that is not a hint shows over the editing area instead: the lock
  // state and the recording state as long as they hold.
  const noStatusLine = compact || !!surfacePick || !!caption
  // The phone layout's decisions (the editor narrower than 560 px), in one place: what goes, what
  // folds into a menu, what shrinks. The render reads these, never the breakpoint again.
  const phone = {
    toolRails: compact ? 2 : 1,
    gridH: compact ? 352 : 288,
    /** The ruler row: it holds no buttons (its drag zooms), so no finger row. */
    zoomH: compact ? 20 : 16,
    /** The loop and seek rows: finger-sized on a phone. */
    rowH: compact ? 32 : 24,
    /** The left column: the keys alone on a phone, the icons' width otherwise. */
    gutterW: compact ? 40 : 56,
    /** The loop band's handles: wide for a thumb. */
    handleW: compact ? 24 : 12,
    /** The Envelopes tab's lane bar; a phone names the envelope in Control and over the lane. */
    laneBar: !compact,
    /** The lane's value axis over the plot instead of beside it. */
    axisOver: compact,
    /** View (Fold, Lanes) and Shape (Line, Step) fold into menus so the toolbar holds two rows. */
    foldView: compact,
    foldShape: compact,
    /** The toolbar's rows spread their items evenly; wide, the last menu sits at the right. */
    toolbarSpread: compact,
    toolbarGap: compact ? 2 : 10,
    loopFieldGap: compact ? 8 : 6,
    headPad: '4px 8px 0 4px',
    bodyPad: compact ? '2px 8px 6px' : '4px 8px 6px',
    /** The view tabs: the small ones on a phone. */
    bigTabs: !compact,
  }
  // Over the grid only a state that holds (locked, recording): what an edit did is never said there,
  // it is in the roll itself.
  const phoneNote = noStatusLine ? (!live ? readout : recState ? editTarget : null) : null

  // How the chrome collapses, from the editor's own width (the design's breakpoints).
  // A host's controls at the toolbar's end take their room too (about a labelled button each).
  const avail = width - (isEnv ? 180 : 140) - (toolbarEnd ? 64 : 0)
  const collapse = { mode: avail < 640, edit: avail < 1180, envtools: avail < 1000, shape: avail < 900 }
  // The selection bar: by the notes tab's width on every tab (on a source's tab its row is the body's; on
  // Envelopes the chips' or the plot's), so switching tabs never changes the editor's height; never in
  // an editor that cannot select.
  const selectionBar = !readOnly && !disabled && (compact || width - 140 < 1180)
  const notesTab = !isEnv && !onSource
  // On Envelopes the selection bar's row is the envelope chips' (no empty row under them), or, where
  // there are no chips (a phone), the plot's: the editor keeps the notes tab's height either way.
  const laneInSlot = selectionBar && phone.laneBar
  const anySelected = notesTab && selection.length > 0
  // The tool rails: one wide, two in the phone layout, the same on every tab.
  const toolRails = phone.toolRails
  const gridH = gridHeight != null && Number.isFinite(gridHeight) ? Math.max(GRID_FLOOR, Math.round(gridHeight)) : phone.gridH
  const envPlotH = gridH + (selectionBar && !phone.laneBar ? SELECTION_BAR_H + SELECTION_BAR_GAP : 0) - (!selectionBar && phone.laneBar ? LANE_BAR_H : 0)
  // A source's tab has nothing to select: the selection bar's row goes to its body (the waveform), as
  // Envelopes gives it to its plot, so the editor keeps the notes tab's height with no empty row in it.
  const sourceH = gridH + (selectionBar ? SELECTION_BAR_H + SELECTION_BAR_GAP : 0)
  // The rows above the grid: finger-sized on a phone.
  // On a phone the ruler holds no buttons (drag ↕ zooms, a double tap fits), so it needs no finger row.
  const zoomH = phone.zoomH
  const stripStyle: React.CSSProperties = { position: 'relative', height: phone.rowH, overflow: 'hidden', fontSize: 9, color: 'var(--muted-foreground)', fontVariantNumeric: 'tabular-nums', background: 'color-mix(in oklab, var(--foreground) 4%, transparent)', borderBottom: '1px solid color-mix(in oklab, var(--foreground) 10%, transparent)', boxSizing: 'border-box' }
  const rowIcon: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', height: phone.rowH }
  // The icon column beside the rows is the keys' width: Notes needs it. A track has no keys, and the
  // column took a sixth of a phone's width from the waveform: a track's editor (its Audio and its
  // Envelopes tab alike, so switching never moves the rows) has the rows take the whole width, the
  // zoom, loop and seek marks over their rows' left ends, as the Track player drew them. The marks sit
  // above the loop band and the dims and take no pointer. On a phone the Envelopes tab of a notes
  // editor is gutterless too (the lane keeps the width, its axis drawn over it), and the Notes tab
  // keeps only the keys: a narrow column.
  const gutter = !source && !(phone.axisOver && isEnv)
  const gutterW = phone.gutterW
  const rowOverlay: React.CSSProperties = { position: 'absolute', top: 0, bottom: 0, left: 0, zIndex: 11, display: 'flex', alignItems: 'center', padding: '0 4px 0 5px', background: over(3), pointerEvents: 'none' }
  // The ruler says what it does as the loop and seek rows do, one way on every tab and every size: a
  // zoom mark at its left, in the gutter or over the row. No buttons on the ruler: its drag ↕ zooms
  // time (double-click / double tap fits), Ctrl / Cmd + wheel too, and Notes' keys zoom pitch. The mark
  // takes no pointer, so a drag that starts on it still zooms.
  const zoomMark = <span role="img" aria-label="Zoom: drag the ruler up or down" data-hint="Drag ↕ to zoom" className="text-muted-foreground" style={{ display: 'flex', alignItems: 'center' }}><Icon name="zoom-in" style={{ width: 14, height: 14 }} /></span>
  const zoomOverlay = !gutter

  const gridOption = (id: QuantizeGridId) => SNAP_PRESETS.find((p) => p.id === id)
  const gridGroup = (
    <ActionButtonGroup
      labeled
      caption="Grid"
      triggerText={grid === 'none' ? 'Off' : gridOption(grid)?.label}
      triggerIcon={<Glyph d={IC.magnet} />}
      placement="top"
      align="start"
      value={grid}
      onChange={(v) => setGrid(v as QuantizeGridId)}
      options={SNAP_PRESETS.map((p) => ({ value: p.id, label: p.id === 'none' ? 'Off' : p.label }))}
      style={{ ['--abg-active' as string]: ink }}
    />
  )
  const abgStyle = { ['--abg-active' as string]: ink } as React.CSSProperties
  const modeGroup = (
    <ActionButtonGroup
      labeled
      expandable
      collapsed={collapse.mode}
      caption={mode === 'draw' ? 'Draw' : 'Select'}
      placement="top"
      align="start"
      value={mode}
      onChange={(v) => setMode(v as PianoRollMode)}
      options={[
        { value: 'draw', label: 'Draw notes (B)', short: 'Draw', icon: <Glyph d={IC.draw} /> },
        { value: 'select', label: 'Select notes (B)', short: 'Select', icon: <Glyph d={IC.select} /> },
      ]}
      style={abgStyle}
    />
  )
  const viewOptions: ActionOption[] = [
    { value: 'fold', label: kit ? "Fold to the kit's keys and the notes in use" : 'Fold to the notes in use', short: 'Fold', kind: 'toggle', checked: fold, icon: <Glyph d={IC.fold} /> },
    { value: 'lanes', label: 'Show the lane: velocity, release or chance of each note', short: 'Lanes', kind: 'toggle', checked: lanesOpen, icon: <Glyph d={IC.lanes} /> },
  ]
  const viewToggle = (v: string) => (v === 'lanes' ? setLanesOpen((o) => !o) : setFold((f) => !f))
  // On a phone the toolbar is two rows at most: the view toggles fold into one View menu, the shape
  // into the Tools menu.
  const viewGroup = (
    <ActionButtonGroup
      labeled
      expandable
      collapsed={phone.foldView}
      caption="View"
      triggerIcon={<Glyph d={IC.lanes} />}
      placement="top"
      onToggle={viewToggle}
      options={viewOptions}
      style={abgStyle}
    />
  )
  const editIcons: Record<string, string> = { delete: IC.trash, dup: IC.dup, humanize: IC.dice }
  const editGroup = (
    <ActionButtonGroup
      labeled
      expandable
      collapsed={collapse.edit}
      caption="Edit"
      triggerIcon={<Glyph d={IC.wand} />}
      placement="top"
      align="end"
      onTrigger={(v) => {
        if (v === 'delete') deleteSelection()
        else if (v === 'dup') duplicateSelection()
        else if (v === 'mute') muteSelection()
        else runAction(v as NoteAction)
      }}
      options={EDIT_ACTIONS.map(([k, short, label, glyph]): ActionOption => ({ value: k, label, short, glyph, kind: 'action', disabled: !live, icon: k === 'mute' ? <Icon name="module-mute" style={{ width: 18, height: 18 }} /> : <Glyph d={editIcons[k] ?? (IC as Record<string, string>)[k] ?? ''} /> }))}
      style={abgStyle}
    />
  )

  // Envelopes tab: its own tool groups.
  const changeLane = (next: AutomationLaneValue) => target && onAutomationChange?.(target.id, next)
  const commitLane = (next: AutomationLaneValue) => {
    if (!target) return
    onAutomationChange?.(target.id, next)
    onAutomationCommit?.(target.id, next)
  }
  const controlGroup = target && (
    <ActionButtonGroup
      labeled
      caption="Control"
      triggerText={target.label}
      triggerIcon={<Glyph d={IC.spline} />}
      placement="top"
      align="start"
      value={target.id}
      onChange={setTarget}
      options={controls.map((c) => ({ value: c.id, label: `${c.group} · ${c.label}${automation?.[c.id]?.keyframes.length ? '  ●' : ''}` }))}
      style={abgStyle}
    />
  )
  const shapeOptions: ActionOption[] = [
    { value: 'line', label: 'Ramps between points', short: 'Line', icon: <Glyph d={IC.line} /> },
    { value: 'step', label: 'Hold until the next point', short: 'Step', icon: <Glyph d={IC.step} /> },
  ]
  const setShape = (v: string) => commitLane({ ...targetLane, shape: v as AutomationLaneValue['shape'] })
  const shapeGroup = target && !target.binary && !phone.foldShape && (
    <ActionButtonGroup
      labeled
      expandable
      collapsed={collapse.shape}
      caption="Shape"
      placement="top"
      value={targetLane.shape}
      onChange={setShape}
      options={shapeOptions}
      style={abgStyle}
    />
  )
  /** The points of the shown lane inside the selection, taken out. */
  function deleteEnvPoints() {
    if (!target || !envRange) return
    const kept = targetLane.keyframes.filter((k) => !inSelection(targetLane, envRange, k.t))
    const gone = targetLane.keyframes.length - kept.length
    commitLane({ ...targetLane, keyframes: kept })
    setStatus(gone ? `${gone} ${gone === 1 ? 'point' : 'points'} removed` : 'No points in the selection')
  }
  const envTools = target && (
    <ActionButtonGroup
      labeled
      expandable
      collapsed={collapse.envtools}
      caption="Tools"
      triggerIcon={<Glyph d={IC.draw} />}
      placement="top"
      align="end"
      value={targetLane.shape}
      onChange={setShape}
      onToggle={(v) => {
        if (v === 'draw') setEnvDraw((d) => !d)
        else if (v === 'linked') commitLane({ ...targetLane, linked: !targetLane.linked, lengthBeats: targetLane.lengthBeats ?? 6 })
      }}
      onTrigger={(v) => {
        if (v === 'shape') setShapeMenu((m) => (m ? null : 'bar'))
        else if (v === 'delete') deleteEnvPoints()
        else if (v === 'clear') {
          commitLane({ ...targetLane, keyframes: [] })
          setStatus(`${target.label} cleared`)
        }
      }}
      options={([
        ...(phone.foldShape && !target.binary ? shapeOptions : []),
        { value: 'draw', label: 'Draw freehand, one value per grid step', short: 'Draw', kind: 'toggle', checked: envDraw, icon: <Glyph d={IC.draw} /> },
        { value: 'linked', label: 'Follow the clip loop (off: own length, loops independently)', short: 'Linked', kind: 'toggle', checked: targetLane.linked, icon: <Glyph d={IC.link} /> },
        { value: 'shape', label: 'Insert a shape over the selection or loop (or right-click the envelope)', short: 'Shape', kind: 'action', icon: <Glyph d={IC.shape} /> },
        { value: 'delete', label: 'Delete the selected points (Delete key)', short: 'Delete', kind: 'action', icon: <Glyph d={IC.trash} />, needsSelection: true },
        { value: 'clear', label: 'Clear this envelope', short: 'Clear', kind: 'action', icon: <Glyph d={IC.clear} /> },
      ] as Array<ActionOption & { needsSelection?: boolean }>).map(({ needsSelection, ...o }) => ({ ...o, disabled: !live || (needsSelection === true && !envRange) }))}
      style={abgStyle}
    />
  )

  const range = target ? shapeRange(targetLane, envRange, loop) : null
  const shapeMenuEl = isEnv && shapeMenu && target && range ? (
    <AutomationShapeMenu
      rangeLabel={`${range.source === 'selection' ? 'Selection' : range.source === 'loop' ? 'Loop' : 'Envelope'} · ${barBeatSixteenth(range.from, beatsPerBar)} – ${barBeatSixteenth(range.to, beatsPerBar)}`}
      cycles={shapeCycles}
      onCyclesChange={setShapeCycles}
      binary={target.binary}
      onPick={(id) => {
        commitLane(insertLaneShape(targetLane, id, range, shapeCycles))
        setShapeMenu(null)
        setStatus(`${id} · ${shapeCycles} ${shapeCycles > 1 ? 'cycles' : 'cycle'} · ${barBeatSixteenth(range.from, beatsPerBar)} – ${barBeatSixteenth(range.to, beatsPerBar)}`)
      }}
      hint={`${envRange ? 'Replaces the points in the selection.' : `No selection: fills the ${targetLane.linked ? 'loop' : 'envelope length'}. Drag empty space in the lane to pick a range.`} Bend a line by dragging its middle handle, or Alt-drag the line.`}
      style={shapeMenu === 'bar'
        ? { position: 'absolute', zIndex: 70, left: '50%', transform: 'translateX(-50%)', bottom: 66 }
        : { position: 'absolute', zIndex: 70, left: Math.max(8, Math.min(width - 272, shapeMenu.x + 68)), top: Math.max(8, shapeMenu.y + 60) }}
    />
  ) : null
  // Close the shape menu on a press outside it.
  React.useEffect(() => {
    if (!shapeMenu) return
    const close = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest?.('[data-slot="automation-shape-menu"], [data-slot="action-button-group-item"]')) setShapeMenu(null)
    }
    document.addEventListener('pointerdown', close, true)
    return () => document.removeEventListener('pointerdown', close, true)
  }, [shapeMenu])

  const loopFields = (
    // In the toolbar's row with the tools: the row wraps only when its items don't fit, so vertical
    // space (scarce where the editor lives) is spent last.
    <span data-slot="piano-roll-loop-fields" style={{ display: 'flex', alignItems: 'center', gap: phone.loopFieldGap, padding: '0 6px 0 0' }}>
      {[
        ['Start', loop.start, 0, CLIP_MAX_BEATS - (stepBeats || 0.25), (b: number) => barBeatSixteenth(b, beatsPerBar), (v: number) => {
          const a = Math.max(0, Math.min(CLIP_MAX_BEATS - loop.length, v))
          const next = { start: a, length: loop.length }
          setLoop(next, `Loop ${barBeatSixteenth(a, beatsPerBar)}`)
          onLoopCommit?.(next)
        }],
        ['Length', loop.length, stepBeats || 0.25, CLIP_MAX_BEATS - loop.start, (b: number) => barsBeatsLength(b, beatsPerBar), (v: number) => {
          const next = { start: loop.start, length: Math.min(CLIP_MAX_BEATS - loop.start, Math.max(stepBeats || 0.25, v)) }
          setLoop(next, `Length ${+(next.length / beatsPerBar).toFixed(2)} bars`)
          onLoopCommit?.(next)
        }],
        ...(isEnv && !targetLane.linked ? [['Env length', targetLane.lengthBeats ?? 6, stepBeats || 0.25, extent, (b: number) => barsBeatsLength(b, beatsPerBar), (v: number) => commitLane({ ...targetLane, lengthBeats: Math.max(0.25, Math.min(extent, v)) })] as const] : []),
      ].map(([label, value, min, max, format, set]) => (
        <span key={label as string} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          {/* A fixed width keeps the row still as a value grows; the value is centred in it, under its caption. */}
          <Param variant="ghost" value={value as number} min={min as number} max={max as number} step={stepBeats || 0.25} precision={2} format={format as (x: number) => string} onValueCommit={set as (v: number) => void} readOnly={!live} width={56} />
          <span style={{ fontSize: 10, lineHeight: 1, color: 'var(--muted-foreground)' }}>{label as string}</span>
        </span>
      ))}
    </span>
  )

  // The block's title row: the surfaces at the left, this surface's views (Notes · Envelopes) at the
  // right. Each side is a row of tabs while it fits and a title with a dropdown when not, the views
  // folding first: FoldRow measures, so three surfaces fold where one does not.
  const views: ReadonlyArray<SurfaceOption> = [{ value: 'notes', label: source?.label ?? 'Notes' }, { value: 'envelopes', label: 'Envelopes' }]
  const viewTabs = (big: boolean) => hasEnvelopes ? (
    <span data-slot="piano-roll-views" style={{ gridArea: 't', flex: 'none', display: 'flex', alignItems: 'center', gap: 2 }}>
      {views.map((v) => (
        <TabButton key={v.value} big={big} ink={ink} on={tab === v.value} onClick={() => setTab(v.value as PianoRollTab)}>{v.label}</TabButton>
      ))}
    </span>
  ) : null
  const tabs = viewTabs(phone.bigTabs)
  // The head row's ladder (big tabs → small tabs → views folded → both folded) is measured, never the
  // breakpoint's: a pixel more room never folds more.
  const headGroups = React.useMemo(() => surfacePick || caption || headStart ? [
    surfacePick ? surfaceTitleGroup(surfacePick, ink) : { full: null, folded: null },
    ...(hasEnvelopes ? [{
      full: viewTabs(true),
      small: viewTabs(false),
      folded: <SurfaceTitle options={views} value={tab} onChange={(v) => setTab(v as PianoRollTab)} ink={ink} />,
      probe: <SurfaceTitle options={views} value={tab} onChange={() => {}} probe />,
    }] : []),
  ] : null,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [surfacePick?.options, surfacePick?.value, surfacePick?.onChange, surfacePick?.tabs, !!caption, !!headStart, hasEnvelopes, tab, ink, source?.label])
  const headRow = headGroups ? <FoldRow slot="piano-roll-head" style={{ padding: phone.headPad }} groups={headGroups} center={surfaceCaptionNode(caption, captionIcon, ink)} start={headStart} /> : null

  // Right-click: the common edits on a note (it joins or becomes the selection), Paste on empty space.
  const [menuAt, setMenuAt] = React.useState<{ onNote: boolean; beat: number } | null>(null)
  const gridContext = (e: React.MouseEvent<HTMLDivElement>) => {
    // A touch long-press has already been a press (drawn, moved, removed): no menu on top of it.
    // Phones have the selection bar and the Edit group.
    if (lastPointer.current === 'touch') {
      e.preventDefault()
      return
    }
    if (!live || !gridRef.current) return
    const { g, hit } = hitAt(e.clientX, e.clientY)
    if (hit && !selection.includes(hit.id)) setSelection([hit.id])
    setMenuAt({ onNote: !!hit, beat: stepBeats ? Math.floor(g.b / stepBeats + 1e-6) * stepBeats : g.b })
  }
  const allMuted = selected.length > 0 && selected.every((n) => n.muted)
  const menuItem = (label: string, run: () => void, keys?: string, destructive?: boolean, off?: boolean) => (
    <ContextMenuItem key={label} variant={destructive ? 'destructive' : 'default'} disabled={off} onSelect={run}>
      {label}
      {keys && <ContextMenuShortcut>{keys}</ContextMenuShortcut>}
    </ContextMenuItem>
  )
  const gridMenu = (
    <ContextMenuContent data-slot="piano-roll-menu" className="min-w-[13rem]" onCloseAutoFocus={(e) => {
      e.preventDefault()
      rootRef.current?.focus({ preventScroll: true })
    }}>
      {menuAt?.onNote ? (
        <>
          {menuItem('Cut', () => copySelection(true), `${MOD}X`)}
          {menuItem('Copy', () => copySelection(false), `${MOD}C`)}
          {menuItem('Duplicate', duplicateSelection, `${MOD}D`)}
          <ContextMenuSeparator />
          {menuItem(allMuted ? 'Unmute' : 'Mute', muteSelection, '0')}
          {menuItem('Quantize', () => runAction('quantize'), `${MOD}U`)}
          <ContextMenuSeparator />
          {menuItem('Delete', deleteSelection, '⌫', true)}
        </>
      ) : (
        <>
          {menuItem('Paste here', () => paste(menuAt?.beat), `${MOD}V`, false, !clipboardRef.current.length)}
          {menuItem('Select all', () => setSelection(notes.map((n) => n.id)), `${MOD}A`, false, !notes.length)}
        </>
      )}
    </ContextMenuContent>
  )

  const loopBand = (
    <div onPointerDown={loopBodyDown} onDoubleClick={(e) => e.stopPropagation()} data-slot="piano-roll-loop" style={{ position: 'absolute', top: 3, bottom: 3, zIndex: 10, left: `${pc(loop.start)}%`, width: `${(loop.length / view) * 100}%`, background: `color-mix(in oklab, ${ink} 38%, transparent)`, boxShadow: `inset 1px 0 ${ink}, inset -1px 0 ${ink}`, cursor: 'grab', touchAction: 'none', opacity: loopActive ? 1 : 0.4 }}>
      {(['start', 'end'] as const).map((edge) => (
        <span key={edge} onPointerDown={loopEdgeDown(edge)} style={{ position: 'absolute', top: 0, bottom: 0, [edge === 'start' ? 'left' : 'right']: -phone.handleW / 2, width: phone.handleW, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'ew-resize', touchAction: 'none', color: 'var(--foreground)' }}>
          {/* ▶ at the start, ◀ at the end, as the Track player's band */}
          <svg width="6" height="8" viewBox="0 0 10 12" aria-hidden style={{ display: 'block', transform: edge === 'end' ? 'scaleX(-1)' : undefined }}><path d="M0 0L10 6L0 12Z" fill="currentColor" /></svg>
        </span>
      ))}
    </div>
  )

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      data-slot="piano-roll"
      data-compact={compact || undefined}
      className={cn('relative flex w-full flex-col outline-none select-none', !solid && `surface-${surface}`, className)}
      style={{ boxSizing: 'border-box', ...(solid ? { background: over(3) } : {}), color: 'var(--foreground)', fontFamily: 'var(--font-sans)', ...style }}
    >
      {/* Top bar: the surfaces and the views (headRow) stay on top at every size: on a phone they are
          small, the status line goes (the hints are the controls' tooltips, the edit target is
          the toolbar's Control entry, and a row of small text took a row from the grid). */}
      {headRow
        ? headRow
        : compact
        ? tabs && <div style={{ display: 'flex', justifyContent: 'center', padding: '4px 8px 0' }}>{tabs}</div>
        : <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto minmax(0,1fr)', gridTemplateAreas: "'r t e'", alignItems: 'center', gap: 12, padding: '4px 8px 0', minHeight: 18 }}>
          <span data-slot="piano-roll-status" style={{ gridArea: 'r', minWidth: 0, fontSize: 11, fontVariantNumeric: 'tabular-nums', color: 'color-mix(in oklab, var(--foreground) 60%, transparent)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{readout}</span>
          {tabs}
          <span style={{ gridArea: 'e', minWidth: 0, textAlign: 'right', fontSize: 11, fontVariantNumeric: 'tabular-nums', color: MUTED_INK, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{onSource ? '' : editTarget}</span>
        </div>}

      <div style={{ position: 'relative', padding: phone.bodyPad }}>
        {/* What an edit did is not shown over the grid, but it is still said to a screen reader. */}
        {noStatusLine && <span role="status" className="sr-only">{status ? `${status}${statusTick % 2 ? '\u200b' : ''}` : ''}</span>}
        {phoneNote && (
          <span data-slot="piano-roll-note" role="status" style={{ position: 'absolute', left: 12 + (gutter ? gutterW : 0), bottom: 14, zIndex: 23, maxWidth: 'calc(100% - 24px)', padding: '2px 6px', fontSize: 11, fontVariantNumeric: 'tabular-nums', color: 'var(--foreground)', background: over(10), pointerEvents: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{phoneNote}</span>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: gutter ? `${gutterW}px minmax(0,1fr)` : 'minmax(0,1fr)' }}>
          {/* The rows above the grid, as the Track player's: an icon at the left says what each does. */}
          {/* Zoom: drag the bar.beat ruler up / down, double-click to fit. */}
          {gutter && <span style={{ ...rowIcon, height: zoomH }}>{zoomMark}</span>}
          <div onPointerDown={zoomRowDown} onDoubleClick={() => { if (lastPointer.current !== 'touch') fitView() }} data-slot="piano-roll-zoom-row" data-hint="Drag ↕ to zoom · double-click to fit" style={{ position: 'relative', height: zoomH, overflow: 'hidden', cursor: 'zoom-in', touchAction: 'none', fontSize: 9, color: 'var(--muted-foreground)', fontVariantNumeric: 'tabular-nums' }}>
            {/* The mark's box in the loop and seek marks' shade (their row's 4 % under their box's 3 %): the
                ruler row has no shade of its own, so one column of marks reads as one. */}
            {zoomOverlay && <span style={{ ...rowOverlay, background: over(7) }}>{zoomMark}</span>}
            {barLabels.map((l) => (
              <span key={l.b} style={{ position: 'absolute', top: 0, bottom: 0, left: `${pc(l.b)}%`, color: l.strong ? 'var(--foreground)' : undefined }}>
                {/* A label under the zoom mark is left out, not moved: a moved number would sit off its bar. */}
                {!(zoomOverlay && (pc(l.b) / 100) * width < ZOOM_MARK_W) && (
                  <span style={{ position: 'absolute', bottom: 0, left: 4, whiteSpace: 'nowrap' }}>{l.text}</span>
                )}
                <span style={{ position: 'absolute', bottom: 0, left: 0, height: 4, width: 1, background: `color-mix(in oklab, var(--border) ${l.strong ? 100 : 50}%, transparent)` }} />
              </span>
            ))}
          </div>
          <>
          {/* Loop: drag empty space to draw it, drag the band to move it, its ends to resize, tap it to
              switch it on or off. On Envelopes the band only shows: the whole row draws the range for
              shapes (tap clears). */}
          {gutter && <span aria-label="Loop" data-hint="Loop" className="text-muted-foreground" style={rowIcon}><Icon name="loop-2" style={{ width: 14, height: 14 }} /></span>}
          <div onPointerDown={loopRowDown} data-slot="piano-roll-loop-row" data-hint="Drag to draw the loop" style={{ ...stripStyle, cursor: live ? 'ew-resize' : 'default', touchAction: 'none' }}>
            {loopBand}
            {!gutter && <span aria-label="Loop" className="text-muted-foreground" style={rowOverlay}><Icon name="loop-2" style={{ width: 14, height: 14 }} /></span>}
          </div>
          {/* Seek: press or drag to move the playhead; the clock reads along it. */}
          {gutter && <span aria-label="Seek to" data-hint="Seek to" className="text-muted-foreground" style={rowIcon}><Icon name="seek-to" style={{ width: 14, height: 14 }} /></span>}
          <div onPointerDown={seekRowDown} data-slot="piano-roll-seek-row" data-hint="Press or drag to seek" style={{ ...stripStyle, cursor: disabled || locked ? 'default' : 'text', touchAction: 'none' }}>
            {!gutter && <span aria-label="Seek to" className="text-muted-foreground" style={rowOverlay}><Icon name="seek-to" style={{ width: 14, height: 14 }} /></span>}
            {timeLabels.map((t) => (
              <span key={t} style={{ position: 'absolute', top: 0, bottom: 0, left: `${pc(t / spb)}%` }}>
                {/* The label at the row's left edge starts after the seek icon drawn over it. */}
                <span style={{ position: 'absolute', bottom: 3, left: !gutter && pc(t / spb) < 0.5 ? 24 : 4, whiteSpace: 'nowrap' }}>{clock(t)}</span>
                <span style={{ position: 'absolute', bottom: 0, left: 0, height: 4, width: 1, background: 'var(--border)' }} />
              </span>
            ))}
            {playhead}
            {hasHead && (
              <span onPointerDown={knobDown} data-playhead="" data-hint="Drag to scrub" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, visibility: 'hidden', width: 16, marginLeft: -8, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', cursor: 'grab', zIndex: 21, touchAction: 'none' }}>
                {/* the diamond, as the Track player's playhead */}
                <span style={{ width: 8, height: 8, marginBottom: 3, transform: 'rotate(45deg)', background: 'var(--primary)' }} />
              </span>
            )}
          </div>
          </>

          {onSource && (
            <>
              {/* As tall as the note grid with its lane closed, so switching tabs never moves the toolbar. */}
              <div ref={gridRef} data-slot="piano-roll-source" style={{ position: 'relative', height: sourceH, boxSizing: 'border-box', overflow: 'hidden' }}>
                {source.body({ from: origin, to: origin + view })}
                {vlines(false)}
                {dims}
                {playhead}
              </div>
              <TimeScrollbar origin={origin} view={view} extent={extent} onPan={setOrigin} />
            </>
          )}

          {!isEnv && !onSource && (
            <>
              {/* Keyboard column */}
              <div onPointerDown={keysDown} data-hint="Drag sideways to zoom, up / down to scroll, tap to hear" data-slot="piano-roll-keys" style={{ position: 'relative', height: gridH, boxSizing: 'border-box', overflow: 'hidden', touchAction: 'none', cursor: 'ew-resize' }}>
                {rows.map((p, ri) => {
                  const black = isBlackKey(p)
                  const lit = heard === p
                  const named = keyNames?.(p) ?? null
                  if (black && !fold) return <span key={p} title={named?.name} style={{ position: 'absolute', left: 0, width: '60%', top: `${ri * rowH}%`, height: `${rowH}%`, background: lit ? ink : 'var(--foreground)', zIndex: 2 }} />
                  const up = !fold && isBlackKey(p + 1) ? 0.5 : 0
                  const dn = !fold && isBlackKey(p - 1) ? 0.5 : 0
                  return (
                    <span key={p} style={{ position: 'absolute', left: 0, right: 0, top: `${(ri - up) * rowH}%`, height: `${(1 + up + dn) * rowH}%`, boxSizing: 'border-box', borderBottom: '1px solid var(--border)', background: lit ? ink : 'var(--background)' }}>
                      {(named || p % 12 === 0 || fold) && (
                        <span title={named?.name} style={{ position: 'absolute', right: 4, bottom: 1, maxWidth: 'calc(100% - 6px)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 8.5, opacity: named?.silent ? 0.45 : 1, color: lit ? 'var(--background)' : 'var(--muted-foreground)' }}>
                          {named ? named.short ?? named.name : noteName(p)}
                        </span>
                      )}
                    </span>
                  )
                })}
              </div>
              {/* Note grid */}
              <ContextMenu>
              <ContextMenuTrigger asChild disabled={!live} onContextMenu={gridContext}>
              <div ref={gridRef} onPointerDown={gridDown} onPointerMove={gridHover} data-slot="piano-roll-grid" style={{ position: 'relative', height: gridH, boxSizing: 'border-box', overflow: 'hidden', touchAction: 'none', cursor: !live ? 'default' : mode === 'draw' ? 'crosshair' : 'default' }}>
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', pointerEvents: 'none' }}>
                  {rows.map((p) => {
                    const dark = scale ? !inScale(p, scale) : isBlackKey(p)
                    return <span key={p} style={{ flex: 1, minHeight: 0, background: dark ? over(scale ? 9 : 5) : solid ? 'var(--background)' : 'transparent', borderBottom: `1px solid color-mix(in oklab, var(--foreground) ${p % 12 === 0 ? 18 : 6}%, transparent)` }} />
                  })}
                </div>
                {vlines(true)}
                {dims}
                {visible.map((n) => {
                  const ri = rowOf.get(n.pitch) ?? -1
                  const sel = selection.includes(n.id)
                  // --pr-sound is set on the element while the note sounds (see `place`).
                  const fill = `var(--pr-sound, ${disabled ? ink : `color-mix(in oklab, ${ink} ${Math.round(45 + (n.velocity / 127) * 55)}%, var(--background))`})`
                  return (
                    <span
                      key={n.id}
                      data-note-id={n.id}
                      data-sound-id={n.id}
                      style={{
                        position: 'absolute', boxSizing: 'border-box', pointerEvents: 'none',
                        left: `calc(${pc(n.start)}% + 1px)`, width: `max(3px, calc(${(n.length / view) * 100}% - 2px))`,
                        top: `calc(${ri * rowH}% + 1px)`, height: `calc(${rowH}% - 2px)`,
                        background: n.muted ? 'transparent' : fill,
                        border: n.muted ? `1px solid ${fill}` : undefined,
                        outline: sel ? '1px solid var(--primary)' : undefined, zIndex: sel ? 3 : 2,
                        borderRight: !n.muted && (n.chance ?? DEFAULT_CHANCE) < 100 ? '2px solid color-mix(in oklab, var(--background) 60%, transparent)' : undefined,
                      }}
                    />
                  )
                })}
                {ghost?.map((n) => {
                  const ri = rowOf.get(n.pitch) ?? -1
                  return ri < 0 ? null : <span key={n.id} aria-hidden style={{ position: 'absolute', boxSizing: 'border-box', pointerEvents: 'none', zIndex: 4, opacity: 0.5, border: '1px dashed var(--primary)', left: `${pc(n.start)}%`, width: `${(n.length / view) * 100}%`, top: `${ri * rowH}%`, height: `${rowH}%` }} />
                })}
                {band && <span aria-hidden data-slot="piano-roll-marquee" style={{ position: 'absolute', zIndex: 22, pointerEvents: 'none', border: '1px solid color-mix(in oklab, var(--primary) 70%, transparent)', background: 'color-mix(in oklab, var(--primary) 10%, transparent)', left: `${band.x0 * 100}%`, width: `${(band.x1 - band.x0) * 100}%`, top: `${band.y0 * 100}%`, height: `${(band.y1 - band.y0) * 100}%` }} />}
                {playhead}
              </div>
              </ContextMenuTrigger>
              {gridMenu}
              </ContextMenu>
              {/* Note lane, when open: one row, the lane it shows picked in its own gutter. */}
              {lanesOpen && (
              <>
              <span role="tablist" aria-label="Lane" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 1, height: LANE_H, boxSizing: 'border-box', paddingTop: 4, fontSize: 9 }}>
                {LANES.map(([k, label]) => (
                  <button key={k} type="button" role="tab" aria-selected={lane === k} onClick={() => setLane(k)} title={k === 'chance' ? `${label} · 0–100 %` : `${label} · ${k === 'velocity' ? '1–127' : '0–127'}`}
                    style={{ height: 13, maxWidth: '100%', padding: '0 0 0 4px', border: 'none', background: 'transparent', font: 'inherit', textAlign: 'left', cursor: 'pointer', fontWeight: lane === k ? 700 : 400, color: lane === k ? 'var(--foreground)' : MUTED_INK, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {label}
                  </button>
                ))}
              </span>
              <div ref={laneRef} onPointerDown={laneDown} onPointerMove={laneHover} data-slot="piano-roll-lane" style={{ position: 'relative', height: LANE_H - 4, marginTop: 4, background: 'color-mix(in oklab, var(--foreground) 4%, transparent)', boxSizing: 'border-box', overflow: 'hidden', touchAction: 'none', cursor: 'crosshair' }}>
                {vlines(false)}
                {visible.slice().sort((a, b) => Number(selection.includes(a.id)) - Number(selection.includes(b.id))).map((n) => {
                  // An arrow as long as the note, at its value: the ▶ marks where the note starts.
                  const [, max] = laneRange(lane)
                  const y = `calc(${LANE_PAD}px + ${(1 - laneValue(n, lane) / max) * 100}% - ${(1 - laneValue(n, lane) / max) * LANE_PAD * 2}px)`
                  const sel = selection.includes(n.id)
                  const ink2 = `var(--pr-sound, ${sel ? 'var(--primary)' : ink})`
                  return (
                    <span key={n.id} data-sound-id={n.id} data-lane-note={n.id} style={{ position: 'absolute', top: 0, bottom: 0, pointerEvents: 'none', zIndex: sel ? 2 : 1, opacity: n.muted ? 0.4 : 1, left: `calc(${pc(n.start)}% + 1px)`, width: `max(3px, calc(${(n.length / view) * 100}% - 2px))` }}>
                      <span style={{ position: 'absolute', left: 0, right: 0, top: y, height: 2, transform: 'translateY(-50%)', background: ink2 }} />
                      <svg width="8" height="10" viewBox="0 0 10 12" aria-hidden style={{ position: 'absolute', left: 0, top: y, transform: 'translateY(-50%)', display: 'block', color: ink2 }}>
                        <path d="M0 0L10 6L0 12Z" fill="currentColor" />
                      </svg>
                    </span>
                  )
                })}
                {dims}
                {playhead}
              </div>
              </>
              )}
              <span aria-hidden />
              <TimeScrollbar origin={origin} view={view} extent={extent} onPan={setOrigin} />
            </>
          )}

          {isEnv && target && (
            <div ref={gridRef} style={{ gridColumn: '1 / -1' }}>
              <AutomationLane
                value={targetLane}
                onChange={changeLane}
                onCommit={commitLane}
                control={target}
                origin={origin}
                view={view}
                extent={extent}
                gridStep={stepBeats}
                draw={envDraw}
                recording={!!armed?.envelopes && recording && playing}
                backdrop={source?.backdrop?.({ from: origin, to: origin + view })}
                selection={envRange}
                onSelectionChange={setEnvRange}
                onShapeMenu={(at) => setShapeMenu(at)}
                timing={visible.map((n) => [n.start, n.length, ((rowOf.get(n.pitch) ?? -1) + 0.5) / R] as const)}
                gridLines={lines}
                // The plot under the rows above: where they have no gutter (a track, a phone) the axis
                // is drawn over the plot, so a beat sits under the same beat above.
                axisOver={phone.axisOver || !gutter}
                height={Math.max(GRID_FLOOR, envPlotH)}
                colors={ink}
                onStatus={setStatus}
                formatBeat={(b) => barBeatSixteenth(b, beatsPerBar)}
                readOnly={readOnly}
                disabled={disabled}
                locked={locked}
              >
                {dims}
                {playhead}
              </AutomationLane>
            </div>
          )}
          {isEnv && target && (
            <>
              {gutter && <span aria-hidden />}
              <TimeScrollbar origin={origin} view={view} extent={extent} onPan={setOrigin} />
            </>
          )}
        </div>
      </div>

      {/* Envelopes' bar: the envelope chips, one rail; chips past its width scroll. Not on a phone: the
          toolbar's Control entry and the lane's own name say which envelope this is. */}
      {isEnv && phone.laneBar && (
      <div data-slot="piano-roll-lane-bar" style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'center', gap: 12, height: laneInSlot ? SELECTION_BAR_H : LANE_BAR_H, marginBottom: laneInSlot ? SELECTION_BAR_GAP : undefined, boxSizing: 'border-box', padding: '0 12px', overflowX: 'auto', overflowY: 'hidden' }}>
        <span style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'center', flex: 'none' }}>
          {controls.filter((c) => automation?.[c.id]?.keyframes.length || c.id === target?.id).map((c) => {
            const has = !!automation?.[c.id]?.keyframes.length
            return (
              <TabButton key={c.id} ink={ink} on={c.id === target?.id} onClick={() => setTarget(c.id)} title={`${c.group} · ${c.label}`}>
                <span aria-hidden style={{ width: 6, height: 6, flex: 'none', background: has ? ink : 'transparent', boxShadow: `inset 0 0 0 1px ${ink}` }} />
                {c.label}
              </TabButton>
            )
          })}
        </span>
      </div>
      )}

      {/* Selection bar: phones have no Delete key. A fixed row on the notes tab (a source's tab gives its
          row to its body, Envelopes to its chips or its plot), so a note made or selected never grows
          the editor and moves the roll: only its buttons follow the selection. */}
      {selectionBar && notesTab && (
          <div data-slot="piano-roll-selection-bar" style={{ display: 'flex', alignItems: 'center', gap: 4, height: SELECTION_BAR_H, margin: `0 12px ${SELECTION_BAR_GAP}px`, padding: '0 4px 0 12px', background: 'color-mix(in oklab, var(--foreground) 4%, transparent)' }}>
            <span style={{ flex: 1, fontSize: 12, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: anySelected ? undefined : MUTED_INK }}>{anySelected ? `${selection.length} ${selection.length === 1 ? 'note selected' : 'notes selected'}` : 'No notes selected'}</span>
            {([['Delete', IC.trash, deleteSelection, 'var(--destructive)'], ['Duplicate', IC.dup, duplicateSelection, ''], ['Deselect', IC.close, () => setSelection([]), '']] as const).map(([label, icon, run, col]) => (
              <button key={label} type="button" onClick={run} disabled={!anySelected || (label !== 'Deselect' && !live)} className="hover:text-foreground disabled:opacity-40 disabled:cursor-default" style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, minWidth: 56, height: SELECTION_BAR_H, padding: '0 6px', border: 'none', background: 'transparent', font: 'inherit', cursor: 'pointer', color: col || 'var(--muted-foreground)' }}>
                <Glyph d={icon} />
                <span style={{ fontSize: 10, lineHeight: 1 }}>{label}</span>
              </button>
            ))}
          </div>
      )}

      {/* Toolbar, at the bottom; menus open upward. At least as many rails on every tab (by the editor's
          width alone), so switching tabs never moves the grid above it; what a host's toolbar wraps onto
          a second row (the track's loop sizes) adds its height, never cut. The padding holds what a button
          draws past its own box (its corner brackets, 4 px out, and its caption). */}
      <div data-slot="piano-roll-toolbar" data-rails={toolRails} style={{ display: 'flex', alignItems: 'center', alignContent: 'center', justifyContent: phone.toolbarSpread ? 'space-evenly' : undefined, gap: phone.toolbarGap, minHeight: toolRails * TOOL_RAIL_H, boxSizing: 'border-box', padding: '4px 6px 6px', flexWrap: 'wrap', background: 'color-mix(in oklab, var(--foreground) 4%, transparent)' }}>
        {onSource ? source.toolbar : (
          <>
            {isEnv ? controlGroup : modeGroup}
            {gridGroup}
            {loopFields}
            {isEnv ? shapeGroup : viewGroup}
            {/* On a phone the rows spread their items evenly (Bruna, 21 Oct: the bar read unevenly spread). */}
            <span style={{ marginLeft: phone.toolbarSpread ? undefined : 'auto', display: 'flex' }}>{isEnv ? envTools : editGroup}</span>
            {toolbarEnd ? <span data-slot="piano-roll-toolbar-end" style={{ display: 'flex' }}>{toolbarEnd}</span> : null}
          </>
        )}
      </div>
      {shapeMenuEl}
    </div>
  )
}
