"use client"

import * as React from 'react'

import { cn } from '../../utils'
import { startWindowDrag, makeDoublePress, type StopDrag } from '../../arrow/arrow-shared'
import { isInteractive, type ArrowGateProps } from '../../arrow/types'
import {
  bend,
  curveForMidpoint,
  insertShape,
  paintCell,
  sampleKeyframes,
  CURVE_SHAPES,
  type CurveShape,
  type Keyframe,
} from 'entangled-worlds-orbiters-shared/clock/curves'

// ─────────────────────────────────────────────────────────────────────────────
// AutomationLane — one value drawn over musical time: points, bent segments, Line or Step, a loop of
// its own or the surface's. Not MIDI and not a clip: the piano roll shows it in its Envelopes tab,
// and any other time surface (a track timeline) can stack it under its ruler. The curve math is the
// shared clock's (`clock/curves`), so the player that moves the control reads the same line.
// ─────────────────────────────────────────────────────────────────────────────

/** What a lane holds: keyframes in beats (`t`) from the loop's origin, value 0 … 1. */
export interface AutomationLaneValue {
  keyframes: Keyframe[]
  shape: CurveShape
  /** True: loops with the surface's loop. False: its own `lengthBeats`. */
  linked: boolean
  lengthBeats?: number
}

/** A control a lane may drive, as the host offers it. */
export interface AutomationControl {
  id: string
  /** "Axis X", or the author's name for it. */
  label: string
  /** The menu section ("Axes", "Toggles"). */
  group: string
  /** On / off: values 0 or 1, Step only, no bends. */
  binary?: boolean
  /** The readout of a 0 … 1 value in the control's own unit, unit after the value. */
  format?: (value01: number) => string
}

export const EMPTY_AUTOMATION_LANE: AutomationLaneValue = { keyframes: [], shape: 'line', linked: true, lengthBeats: 6 }

/** The cycle length a lane loops on: its own length, or null when it follows the surface. */
export const laneCycle = (lane: AutomationLaneValue): number | null => (lane.linked ? null : Math.max(0.25, lane.lengthBeats ?? 6))

/**
 * Is a lane's point (at its own time `t`) in a selection made on screen: does it, or one of its
 * repeats when the lane has its own length, fall between the selection's beats?
 */
export function inSelection(lane: AutomationLaneValue, selection: { from: number; to: number }, t: number): boolean {
  const own = laneCycle(lane)
  if (own == null) return t >= selection.from && t <= selection.to
  const first = t + Math.max(0, Math.ceil((selection.from - t) / own)) * own
  return first >= selection.from && first <= selection.to
}

/** The beat range Insert shape fills: the selection, else the surface loop, else the lane's own length. */
export function shapeRange(lane: AutomationLaneValue, selection: { from: number; to: number } | null, loop: { start: number; length: number }): { from: number; to: number; source: 'selection' | 'loop' | 'lane' } {
  const own = laneCycle(lane)
  let from: number
  let to: number
  let source: 'selection' | 'loop' | 'lane'
  if (selection) {
    from = selection.from
    to = selection.to
    source = 'selection'
  } else if (own == null) {
    from = loop.start
    to = loop.start + loop.length
    source = 'loop'
  } else {
    from = 0
    to = own
    source = 'lane'
  }
  if (own != null) {
    from = Math.max(0, Math.min(own, from))
    to = Math.max(from, Math.min(own, to))
  }
  return { from, to, source }
}

/** Insert a shape into a lane over its {@link shapeRange}; the lane unchanged when the range is too short. */
export function insertLaneShape(lane: AutomationLaneValue, shapeId: string, range: { from: number; to: number }, cycles: number): AutomationLaneValue {
  const next = insertShape(lane.keyframes, shapeId, range.from, range.to, cycles)
  return next ? { ...lane, keyframes: next } : lane
}

/** The ground under an axis label drawn over the plot. */
const AXIS_GROUND = 'color-mix(in oklab, var(--background) 65%, transparent)'

export interface AutomationLaneProps extends ArrowGateProps {
  value: AutomationLaneValue
  /** Live, on every step of a gesture. */
  onChange?: (lane: AutomationLaneValue) => void
  /** Once, when a gesture ends. */
  onCommit?: (lane: AutomationLaneValue) => void
  /** The control drawn: its name (top-left) and readouts (value axis). */
  control?: AutomationControl
  /** The visible window, in beats: its left edge and its width. */
  origin: number
  view: number
  /** The extent the lane may reach when it follows the surface (a clip's length), in beats. */
  extent: number
  /** The snap step in beats; null = free. Cmd / Ctrl places freely either way. */
  gridStep?: number | null
  /** Freehand: sweep to paint one value per grid step. */
  draw?: boolean
  /** Rec armed: the line in the destructive colour. The host writes the points. */
  recording?: boolean
  /** The time selection for shapes, drawn as a band. */
  selection?: { from: number; to: number } | null
  /** A drag on empty space, away from the line, selects a time range (a click clears it: null). */
  onSelectionChange?: (range: { from: number; to: number } | null) => void
  /** Right-click (or a long press on touch): where the shape menu should open, in px from the lane's top-left. */
  onShapeMenu?: (at: { x: number; y: number }) => void
  /** Other content to show faintly for timing (the notes), as [start, length, row 0 … 1] in beats. */
  timing?: ReadonlyArray<readonly [number, number, number]>
  /** Width of the value axis column (0 hides it). Default 56. */
  axisWidth?: number
  /** The value axis drawn over the plot's left edge instead of in a column (a phone: the plot keeps the width). */
  axisOver?: boolean
  height?: number
  /** Things drawn over the lane (playhead, loop dim), positioned by the host. */
  children?: React.ReactNode
  /**
   * Drawn under the lane, dimmed and out of reach of the pointer: what the automation plays against
   * (a track's waveform over the same window). Read only.
   */
  backdrop?: React.ReactNode
  /** Grid lines, as beat positions with their weight (0 sub-beat, 1 beat, 2 bar). */
  gridLines?: ReadonlyArray<readonly [number, number]>
  /** 'active; fill' colour tokens. Default the ring colour. */
  colors?: string
  /** Shown in the status line while a gesture runs ("Axis X · 2.1.1 · 64 %"). */
  onStatus?: (text: string) => void
  /** Formats a beat for the status line. */
  formatBeat?: (beat: number) => string
  className?: string
}

const HIT_PX = 9
/** How near the line a press must be to edit it; farther, it selects. */
const LINE_PX = 10
const LONG_PRESS_MS = 500

const fmt01 = (v: number) => `${Math.round(v * 100)} %`

/**
 * AutomationLane — the editor for one lane (Spec 03, Envelopes): click empty space to add a point and
 * keep dragging to place it; drag a point (snaps, Cmd / Ctrl free, can't pass its neighbours);
 * double-click a point to remove it; drag a segment's midpoint handle, or Alt-drag the line, to bend
 * it; with `draw`, sweep to paint. Unlinked lanes repeat their own length (dashed cycle starts,
 * hollow repeats). Controlled: `onChange` live, `onCommit` once on release.
 */
export function AutomationLane({
  value,
  onChange,
  onCommit,
  control,
  origin,
  view,
  extent,
  gridStep = null,
  draw = false,
  recording = false,
  selection = null,
  onSelectionChange,
  onShapeMenu,
  timing,
  axisWidth = 56,
  axisOver = false,
  height = 366,
  children,
  backdrop,
  gridLines,
  colors,
  onStatus,
  formatBeat = (b) => b.toFixed(2),
  readOnly,
  disabled,
  locked,
  className,
}: AutomationLaneProps) {
  const live = isInteractive({ readOnly, disabled, locked })
  const binary = !!control?.binary
  const shape: CurveShape = binary ? 'step' : value.shape
  const own = laneCycle(value)
  const format = control?.format ?? (binary ? (v: number) => (v >= 0.5 ? 'On' : 'Off') : fmt01)
  const [activeColor] = (colors ?? '').split(';').map((s) => s.trim())
  const ink = disabled ? 'color-mix(in oklab, var(--foreground) 32%, var(--background))' : activeColor || 'var(--highlight)'
  const lineInk = recording ? 'var(--destructive)' : ink

  const plotRef = React.useRef<HTMLDivElement>(null)
  const dragRef = React.useRef<StopDrag | null>(null)
  const doublePress = React.useMemo(() => makeDoublePress(320), [])
  const pressTimer = React.useRef<number | null>(null)
  React.useEffect(() => () => {
    dragRef.current?.()
    if (pressTimer.current) window.clearTimeout(pressTimer.current)
  }, [])

  const pc = (beat: number) => ((beat - origin) / view) * 100
  const sorted = React.useMemo(() => value.keyframes.slice().sort((a, b) => a.t - b.t), [value.keyframes])

  // Unlinked: the lane repeats from beat 0 every `own` beats; draw every repeat in view.
  const drawn = React.useMemo(() => {
    if (own == null) return sorted.map((k) => ({ ...k, cycle: 0 }))
    const out: Array<Keyframe & { cycle: number }> = []
    for (let c = Math.max(0, Math.floor(origin / own) - 1); c * own <= origin + view; c++) {
      for (const k of sorted) if (k.t < own) out.push({ ...k, t: k.t + c * own, cycle: c })
    }
    return out
  }, [sorted, own, origin, view])

  const path = React.useMemo(() => {
    if (!drawn.length) return ''
    const X = (t: number) => ((t - origin) / view) * 1000
    const Y = (v: number) => (1 - v) * 1000
    let d = `M -20 ${Y(drawn[0].value)} L ${X(drawn[0].t)} ${Y(drawn[0].value)}`
    for (let i = 1; i < drawn.length; i++) {
      const a = drawn[i - 1]
      const b = drawn[i]
      if (shape === 'step') {
        d += ` L ${X(b.t)} ${Y(a.value)} L ${X(b.t)} ${Y(b.value)}`
      } else if (!a.curve) {
        d += ` L ${X(b.t)} ${Y(b.value)}`
      } else {
        for (let j = 1; j <= 16; j++) {
          const u = j / 16
          d += ` L ${X(a.t + (b.t - a.t) * u)} ${Y(a.value + (b.value - a.value) * bend(u, a.curve))}`
        }
      }
    }
    return d + ` L 1020 ${Y(drawn[drawn.length - 1].value)}`
  }, [drawn, origin, view, shape])

  const handles = React.useMemo(() => {
    if (shape !== 'line' || !live) return []
    const base = own == null ? sorted : sorted.filter((k) => k.t < own)
    const out: Array<{ t: number; v: number; bent: boolean }> = []
    for (let i = 0; i < base.length - 1; i++) {
      const a = base[i]
      const b = base[i + 1]
      if (Math.abs(b.value - a.value) < 0.02) continue
      const tm = (a.t + b.t) / 2
      if (tm < origin || tm > origin + view) continue
      out.push({ t: tm, v: a.value + (b.value - a.value) * bend(0.5, a.curve ?? 0), bent: !!a.curve })
    }
    return out
  }, [sorted, own, shape, live, origin, view])

  const emit = (keyframes: Keyframe[], status: string) => {
    onChange?.({ ...value, keyframes })
    onStatus?.(status)
  }

  /** Where the line is drawn at a beat: flat before the first point and after the last, as drawn. */
  const lineAt = (beat: number) => {
    if (!sorted.length) return 0
    if (beat <= sorted[0].t) return sorted[0].value
    if (beat >= sorted[sorted.length - 1].t) return sorted[sorted.length - 1].value
    return laneValueAt({ ...value, keyframes: sorted }, beat, binary)
  }
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = plotRef.current
    if (!live || !el || e.button !== 0) return
    e.preventDefault()
    const r = el.getBoundingClientRect()
    const at = (ev: { clientX: number; clientY: number }) => {
      const x = (ev.clientX - r.left) / r.width
      const y = (ev.clientY - r.top) / r.height
      const v = Math.max(0, Math.min(1, 1 - y))
      return { b: origin + x * view, v: binary ? (v >= 0.5 ? 1 : 0) : v }
    }
    const free = (ev: { metaKey: boolean; ctrlKey: boolean }) => ev.metaKey || ev.ctrlKey
    const wrap = (b: number) => (own == null ? b : ((b % own) + own) % own)
    const snap = (b: number, ev: { metaKey: boolean; ctrlKey: boolean }) => (!gridStep || free(ev) ? b : Math.round(b / gridStep) * gridStep)
    const pxOf = (t: number) => ((t - origin) / view) * r.width
    const name = control?.label ?? 'Value'
    const g0 = at(e)
    const lastEnd = own ?? extent
    let latest = sorted
    const finish = () => {
      dragRef.current = null
      if (pressTimer.current) window.clearTimeout(pressTimer.current)
      pressTimer.current = null
      onCommit?.({ ...value, keyframes: latest })
    }
    const follow = (move: (ev: PointerEvent) => void) => {
      dragRef.current?.()
      dragRef.current = startWindowDrag(move, finish, e.pointerId)
    }

    // Touch: a long press without moving opens the shape menu.
    if (e.pointerType === 'touch' && onShapeMenu) {
      const x0 = e.clientX
      const y0 = e.clientY
      pressTimer.current = window.setTimeout(() => {
        pressTimer.current = null
        dragRef.current?.()
        dragRef.current = null
        onCommit?.({ ...value, keyframes: sorted })
        onShapeMenu({ x: x0 - r.left, y: y0 - r.top })
      }, LONG_PRESS_MS)
    }
    const cancelPress = (ev: PointerEvent) => {
      if (pressTimer.current && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 6) {
        window.clearTimeout(pressTimer.current)
        pressTimer.current = null
      }
    }

    // 1. A point (any drawn repeat of it).
    let hit = -1
    let hitCycle = 0
    drawn.forEach((k) => {
      if (Math.hypot(pxOf(k.t) - (e.clientX - r.left), (1 - k.value) * r.height - (e.clientY - r.top)) < HIT_PX) {
        hit = sorted.findIndex((s) => s.t === k.t - k.cycle * (own ?? 0) && s.value === k.value)
        hitCycle = k.cycle
      }
    })
    if (hit >= 0) {
      if (doublePress(`p${hit}`)) {
        latest = sorted.filter((_, i) => i !== hit)
        emit(latest, `${name} · point removed`)
        onCommit?.({ ...value, keyframes: latest })
        return
      }
      const lo = hit > 0 ? sorted[hit - 1].t : 0
      const hi = hit < sorted.length - 1 ? sorted[hit + 1].t : lastEnd
      const base = sorted[hit]
      const shift = hitCycle * (own ?? 0)
      follow((ev) => {
        cancelPress(ev)
        const g = at(ev)
        const t = Math.max(lo, Math.min(hi, snap(g.b - shift, ev)))
        latest = sorted.slice()
        latest[hit] = { ...base, t, value: g.v }
        emit(latest, `${name} · ${formatBeat(t)} · ${format(g.v)}`)
      })
      return
    }

    // 2. A segment: its midpoint handle, or Alt on the line, bends it.
    if (shape === 'line' && !binary) {
      let seg = -1
      for (let i = 0; i < sorted.length - 1; i++) {
        const a = sorted[i]
        const b = sorted[i + 1]
        if (Math.abs(b.value - a.value) < 0.02) continue
        const tm = (a.t + b.t) / 2
        const vm = a.value + (b.value - a.value) * bend(0.5, a.curve ?? 0)
        if (Math.hypot(pxOf(tm) - (e.clientX - r.left), (1 - vm) * r.height - (e.clientY - r.top)) < HIT_PX) seg = i
      }
      if (seg < 0 && e.altKey) {
        const tt = wrap(g0.b)
        seg = sorted.findIndex((q, i) => i < sorted.length - 1 && tt >= q.t && tt <= sorted[i + 1].t)
      }
      if (seg >= 0) {
        const a = sorted[seg]
        const b = sorted[seg + 1]
        if (Math.abs(b.value - a.value) < 0.02) {
          onStatus?.('Flat line · nothing to bend')
          return
        }
        follow((ev) => {
          cancelPress(ev)
          const curve = curveForMidpoint((at(ev).v - a.value) / (b.value - a.value))
          latest = sorted.slice()
          latest[seg] = { ...a, curve }
          emit(latest, `${name} · curve ${curve > 0 ? '+' : ''}${curve.toFixed(2)}`)
        })
        return
      }
    }

    // 3. Freehand draw: one value per grid step.
    if (draw) {
      const cell = gridStep || 0.25
      const paint = (ev: { clientX: number; clientY: number }) => {
        const g = at(ev)
        latest = paintCell(latest, Math.floor(wrap(g.b) / cell) * cell, cell, g.v)
        emit(latest, `${name} · ${format(g.v)}`)
      }
      paint(e)
      follow((ev) => {
        cancelPress(ev)
        paint(ev)
      })
      return
    }

    // 4. The line inside the selection (not a point): its points move up and down together.
    if (selection && selection.to > selection.from) {
      const near = Math.abs((1 - lineAt(wrap(g0.b))) * r.height - (e.clientY - r.top)) <= LINE_PX
      const inside = (k: Keyframe) => inSelection(value, selection, k.t)
      if (near && g0.b >= selection.from && g0.b <= selection.to && sorted.some(inside)) {
        const y0 = e.clientY
        const count = sorted.filter(inside).length
        follow((ev) => {
          cancelPress(ev)
          const dv = (y0 - ev.clientY) / r.height
          latest = sorted.map((k) => {
            if (!inside(k)) return k
            const v = Math.max(0, Math.min(1, k.value + dv))
            return { ...k, value: binary ? (v >= 0.5 ? 1 : 0) : v }
          })
          emit(latest, `${name} · ${count} ${count === 1 ? 'point' : 'points'} ${dv >= 0 ? '+' : '−'}${format(Math.abs(dv))}`)
        })
        return
      }
    }

    // 5. Away from the line: drag to select a time range, click to clear it; a double-click adds a
    //    point there. On the line (or in an empty lane), a press adds a point, as below.
    const onLine = !sorted.length || Math.abs((1 - lineAt(wrap(g0.b))) * r.height - (e.clientY - r.top)) <= LINE_PX
    if (!onLine && !doublePress('empty')) {
      const b0 = snap(g0.b, e)
      let range: { from: number; to: number } | null = null
      dragRef.current?.()
      dragRef.current = startWindowDrag((ev) => {
        cancelPress(ev)
        if (!range && Math.abs(ev.clientX - e.clientX) < 3) return
        const b1 = snap(at(ev).b, ev)
        if (b1 === b0) return
        range = { from: Math.max(0, Math.min(b0, b1)), to: Math.max(b0, b1) }
        onSelectionChange?.(range)
        onStatus?.(`Range ${formatBeat(range.from)} – ${formatBeat(range.to)}`)
      }, () => {
        dragRef.current = null
        if (pressTimer.current) window.clearTimeout(pressTimer.current)
        pressTimer.current = null
        if (!range) onSelectionChange?.(null)
      }, e.pointerId)
      return
    }

    // 6. On the line: add a point and keep dragging to place it.
    const t0 = Math.max(0, snap(wrap(g0.b), e))
    const added: Keyframe = { t: t0, value: g0.v }
    const withNew = sorted.concat(added).sort((a, b) => a.t - b.t)
    const idx = withNew.indexOf(added)
    latest = withNew
    emit(latest, `${name} · ${formatBeat(t0)} · ${format(g0.v)}`)
    const lo = idx > 0 ? withNew[idx - 1].t : 0
    const hi = idx < withNew.length - 1 ? withNew[idx + 1].t : lastEnd
    follow((ev) => {
      cancelPress(ev)
      const g = at(ev)
      const t = Math.max(lo, Math.min(hi, snap(wrap(g.b), ev)))
      latest = withNew.slice()
      latest[idx] = { t, value: g.v }
      emit(latest, `${name} · ${formatBeat(t)} · ${format(g.v)}`)
    })
  }

  const onContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault()
    const el = plotRef.current
    if (!live || !el || !onShapeMenu) return
    const r = el.getBoundingClientRect()
    onShapeMenu({ x: e.clientX - r.left, y: e.clientY - r.top })
  }

  // The selection's points, as drawn (a repeat of a lane with its own length too), and the line between them.
  const picked = selection && selection.to > selection.from ? selection : null
  const isPicked = (k: { t: number }) => !!picked && k.t >= picked.from && k.t <= picked.to
  const clipId = `${React.useId().replace(/:/g, '')}-picked`
  const muted = 'color-mix(in oklab, var(--foreground) 45%, transparent)'
  return (
    <div data-slot="automation-lane" className={cn('grid', className)} style={{ gridTemplateColumns: axisWidth > 0 && !axisOver ? `${axisWidth}px minmax(0,1fr)` : 'minmax(0,1fr)' }}>
      {axisWidth > 0 && !axisOver && (
        <div aria-hidden style={{ position: 'relative', height, padding: '4px 0 0 4px', fontSize: 9, color: muted, fontVariantNumeric: 'tabular-nums', boxSizing: 'border-box' }}>
          <span style={{ position: 'absolute', top: 2, right: 6 }}>{format(1)}</span>
          {!binary && <span style={{ position: 'absolute', top: '50%', right: 6, transform: 'translateY(-50%)' }}>{format(0.5)}</span>}
          <span style={{ position: 'absolute', bottom: 2, right: 6 }}>{format(0)}</span>
        </div>
      )}
      <div
        ref={plotRef}
        data-slot="automation-lane-plot"
        onPointerDown={onPointerDown}
        onContextMenu={onContextMenu}
        style={{
          position: 'relative',
          height,
          overflow: 'hidden',
          touchAction: 'none',
          cursor: !live ? 'default' : draw ? 'crosshair' : 'copy',
          background: 'color-mix(in oklab, var(--foreground) 3%, transparent)',
        }}
      >
        {backdrop != null && (
          <span aria-hidden data-slot="automation-lane-backdrop" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.32 }}>{backdrop}</span>
        )}
        {axisOver && axisWidth > 0 && (
          // The axis over the plot's left edge, out of the pointer's way: the plot keeps the whole width.
          <span aria-hidden data-slot="automation-lane-axis" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, zIndex: 11, pointerEvents: 'none', fontSize: 9, color: muted, fontVariantNumeric: 'tabular-nums' }}>
            {/* The top value and the lane's name share the first line, so neither covers the other. A
                faint ground under each label keeps it readable over the line and the handles it may cover. */}
            <span style={{ position: 'absolute', top: 2, left: 4, display: 'flex', alignItems: 'baseline', gap: 8, padding: '0 3px', whiteSpace: 'nowrap', background: AXIS_GROUND }}>
              {format(1)}
              {control && <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--foreground)' }}>{control.label}</span>}
            </span>
            {!binary && <span style={{ position: 'absolute', top: '50%', left: 4, padding: '0 3px', transform: 'translateY(-50%)', whiteSpace: 'nowrap', background: AXIS_GROUND }}>{format(0.5)}</span>}
            <span style={{ position: 'absolute', bottom: 2, left: 4, padding: '0 3px', whiteSpace: 'nowrap', background: AXIS_GROUND }}>{format(0)}</span>
          </span>
        )}
        {selection && (
          <span aria-hidden style={{ position: 'absolute', top: 0, bottom: 0, zIndex: 4, pointerEvents: 'none', left: `${pc(selection.from)}%`, width: `${((selection.to - selection.from) / view) * 100}%`, background: 'color-mix(in oklab, var(--primary) 14%, transparent)', borderLeft: '1px solid var(--primary)', borderRight: '1px solid var(--primary)', boxSizing: 'border-box' }} />
        )}
        {control && !(axisOver && axisWidth > 0) && <span style={{ position: 'absolute', top: 6, left: 8, zIndex: 7, fontSize: 11, fontWeight: 700, color: 'var(--foreground)', pointerEvents: 'none' }}>{control.label}</span>}
        {[25, 50, 75].map((y) => (
          <span key={y} aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: `${y}%`, height: 1, pointerEvents: 'none', background: `color-mix(in oklab, var(--foreground) ${y === 50 ? 9 : 5}%, transparent)` }} />
        ))}
        {gridLines?.map(([b, w]) => (
          <span key={b} aria-hidden style={{ position: 'absolute', top: 0, bottom: 0, width: 1, pointerEvents: 'none', left: `${pc(b)}%`, background: `color-mix(in oklab, var(--foreground) ${w === 2 ? 22 : w === 1 ? 10 : 4}%, transparent)` }} />
        ))}
        {timing?.map(([s, l, row], i) => (
          <span key={i} aria-hidden style={{ position: 'absolute', height: 3, pointerEvents: 'none', left: `${pc(s)}%`, width: `${(l / view) * 100}%`, top: `${row * 100}%`, background: 'color-mix(in oklab, var(--foreground) 16%, transparent)' }} />
        ))}
        {own != null &&
          Array.from({ length: Math.max(0, Math.floor((origin + view) / own)) }, (_, i) => i + 1)
            .filter((c) => c * own >= origin)
            .map((c) => (
              <span key={c} aria-hidden style={{ position: 'absolute', top: 0, bottom: 0, width: 1, pointerEvents: 'none', opacity: 0.6, left: `${pc(c * own)}%`, background: `repeating-linear-gradient(to bottom, ${ink} 0 4px, transparent 4px 8px)` }} />
            ))}
        <svg width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none' }}>
          {path && <path d={`${path} L 1020 1000 L -20 1000 Z`} style={{ stroke: 'none', fill: ink, opacity: 0.1 }} />}
          {path && <path d={path} style={{ fill: 'none', stroke: lineInk, strokeWidth: 1.4, vectorEffect: 'non-scaling-stroke' }} />}
          {/* The selected section of the line, stronger: what a drag on it moves. */}
          {path && picked && (
            <>
              <clipPath id={clipId}><rect x={pc(picked.from) * 10} y={-20} width={Math.max(0, pc(picked.to) - pc(picked.from)) * 10} height={1040} /></clipPath>
              <path d={path} clipPath={`url(#${clipId})`} style={{ fill: 'none', stroke: lineInk, strokeWidth: 3, vectorEffect: 'non-scaling-stroke' }} />
            </>
          )}
        </svg>
        {handles.map((h, i) => (
          <span key={i} aria-hidden style={{ position: 'absolute', zIndex: 6, width: 6, height: 6, margin: '-4px 0 0 -4px', pointerEvents: 'none', left: `${pc(h.t)}%`, top: `${(1 - h.v) * 100}%`, background: 'var(--background)', border: `1px solid ${ink}`, opacity: h.bent ? 1 : 0.55 }} />
        ))}
        {drawn
          .filter((k) => k.t >= origin - 1 && k.t <= origin + view + 1)
          .map((k, i) => (
            <span key={i} data-point={k.cycle === 0 ? '' : undefined} data-selected={isPicked(k) || undefined} aria-hidden style={{ position: 'absolute', zIndex: 6, width: 8, height: 8, margin: '-4px 0 0 -4px', pointerEvents: 'none', left: `${pc(k.t)}%`, top: `${(1 - k.value) * 100}%`, background: k.cycle > 0 ? 'var(--background)' : ink, boxShadow: isPicked(k) ? `inset 0 0 0 1.5px ${ink}, 0 0 0 2px var(--foreground)` : `inset 0 0 0 1.5px ${ink}` }} />
          ))}
        {children}
      </div>
    </div>
  )
}

export interface AutomationShapeMenuProps {
  /** Where the range comes from, for the heading ("Loop · 1.1.1 – 5.1.1"). */
  rangeLabel: string
  cycles: number
  onCyclesChange: (cycles: number) => void
  onPick: (shapeId: string) => void
  /** A toggle lane: only Square makes sense. */
  binary?: boolean
  /** The hint under the shapes. */
  hint?: React.ReactNode
  className?: string
  style?: React.CSSProperties
}

const SHAPE_ICONS: Record<string, string> = {
  sine: 'M3 10 Q8 -2 13 10 T23 10',
  triangle: 'M3 17 L14 3 L25 17',
  sawDown: 'M4 17 V3 L24 17',
  sawUp: 'M4 17 L24 3 V17',
  square: 'M3 17 V3 H14 V17 H25 V3',
  curveUp: 'M3 17 Q20 17 25 3',
  curveDown: 'M3 3 Q8 17 25 17',
  sCurveUp: 'M3 17 C14 17 14 3 25 3',
  sCurveDown: 'M3 3 C14 3 14 17 25 17',
  attackDecay: 'M3 17 L7 3 Q10 17 25 17',
}

/** The Insert shape panel: ten shapes × 1 / 2 / 4 / 8 cycles over the selection or the loop. */
export function AutomationShapeMenu({ rangeLabel, cycles, onCyclesChange, onPick, binary, hint, className, style }: AutomationShapeMenuProps) {
  const shapes = binary ? CURVE_SHAPES.filter((s) => s.id === 'square') : CURVE_SHAPES
  return (
    <div data-slot="automation-shape-menu" data-menu="" className={className} style={{ width: 264, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 10, padding: 10, background: 'color-mix(in oklab, var(--foreground) 10%, var(--background))', ...style }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700 }}>Insert shape</span>
        <span style={{ fontSize: 10, color: 'var(--muted-foreground)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{rangeLabel}</span>
      </span>
      <span style={{ display: 'grid', gridTemplateColumns: 'repeat(5,minmax(0,1fr))', gap: 2 }}>
        {shapes.map((s) => (
          <button key={s.id} type="button" title={s.label} aria-label={s.label} onClick={() => onPick(s.id)} className="hover:bg-[color-mix(in_oklab,var(--foreground)_14%,transparent)]" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 44, padding: 0, border: 'none', background: 'color-mix(in oklab, var(--foreground) 5%, transparent)', cursor: 'pointer', color: 'var(--foreground)' }}>
            <svg width="28" height="20" viewBox="0 0 28 20" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={SHAPE_ICONS[s.id]} /></svg>
          </button>
        ))}
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>Cycles</span>
        <span style={{ display: 'flex', gap: 2 }}>
          {[1, 2, 4, 8].map((n) => (
            <button key={n} type="button" aria-pressed={cycles === n} onClick={() => onCyclesChange(n)} style={{ minWidth: 32, height: 28, padding: '0 8px', border: 'none', font: 'inherit', fontSize: 11, fontVariantNumeric: 'tabular-nums', cursor: 'pointer', background: cycles === n ? 'var(--highlight)' : 'color-mix(in oklab, var(--foreground) 6%, transparent)', color: cycles === n ? 'var(--background)' : 'var(--foreground)' }}>
              {n}
            </button>
          ))}
        </span>
      </span>
      {hint && <span style={{ fontSize: 10, lineHeight: 1.45, color: 'var(--muted-foreground)', textWrap: 'pretty' }}>{hint}</span>}
    </div>
  )
}

/** A lane's value at a beat (the surface's loop already applied by the caller); NaN when empty. */
export function laneValueAt(lane: AutomationLaneValue, beat: number, binary = false): number {
  const own = laneCycle(lane)
  const key = own == null ? beat : ((beat % own) + own) % own
  const v = sampleKeyframes(lane.keyframes.slice().sort((a, b) => a.t - b.t), key, { shape: binary ? 'step' : lane.shape })
  return binary && !Number.isNaN(v) ? (v >= 0.5 ? 1 : 0) : v
}
