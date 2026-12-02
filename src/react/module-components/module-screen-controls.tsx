import * as React from "react"
import { cn } from "../utils"
import { DOUBLE_TAP_MS, PLOT_PAD, TAP_SLOP_PX, rectToPx, sceneToPx } from "./module-screen-model"

/**
 * The screen's own controls: four corners and the crosshairs over its figure. In play the screen is
 * the module's only surface besides the axes, so each corner holds one named control and each
 * crosshair moves two more. The screen draws the corners' captions in its label and readouts rows,
 * the corner's part (a number, a meter) is the module's own drawing in the rail; these add the
 * touch targets, a switch's hexagon and a list's dots.
 */

/** A rail's width, plot heights, and the least it is, px: the screens' rails (the module laws). */
export const SCREEN_RAIL = 0.3
export const SCREEN_RAIL_MIN_PX = 60

/** A rail's width in px for a plot whose scene unit (px per plot height) is `unit`. */
export const screenRailPx = (unit: number) => Math.max(SCREEN_RAIL * unit, SCREEN_RAIL_MIN_PX)

/** How a corner's value changes. */
export type ModuleScreenCornerControl =
  /** A value dragged up and down: `at` is where it stands, 0 … 1 of its travel. */
  | {
      kind: "drag"
      at: number
      /** Live, on every step of a drag. */
      onChange?: (at: number) => void
      /** Once, when the drag or key press ends with a changed value. */
      onCommit?: (at: number) => void
      /** Where a double-click puts it, 0 … 1. */
      reset?: number
      /** A value in whole steps: how many there are, so a key press moves one. */
      steps?: number
      /**
       * What the corner draws: nothing (the screen draws the value, as the left rail's number and
       * meter), or a vertical ladder lit up to the value (the right rail's part).
       */
      part?: "ladder"
      /**
       * Can be played for a moment: a drag still stays where it is let go (one commit), but with
       * Shift held as it is let go, or (touch or pen) on a press that follows a tap on it within a
       * double-tap's time, the value glides back to where it stood at the press, with nothing
       * committed, as an effect strip does. Shift never slows its drag. A double-click that drags
       * nothing still resets, and keys still set it (a key press has no letting go).
       */
      momentary?: boolean
    }
  /** Off / on, drawn as the panels' hexagon. */
  | { kind: "switch"; on: boolean; onToggle?: () => void }
  /** One of `count` choices, drawn as a row of dots; a tap on a dot picks it, elsewhere takes the next. */
  | { kind: "list"; index: number; count: number; onPick?: (index: number) => void }
  /**
   * One of `count` numbered places (a sequencer's patterns), drawn as the drum sequencer's beats: a
   * page of eight tiles, four across, the one `playing` lit, the one `waiting` (queued) ringed, those
   * that hold something (`filled`) brighter; past eight, a switch of banks (A, B, …) under them. A tap picks one.
   */
  | {
      kind: "tiles"; count: number; playing: number; waiting?: number; filled?: readonly boolean[]; onPick?: (index: number) => void
      /**
       * A switch to the screen's other view, as the bank row's last cell: a grid glyph while the
       * tiles show (the view with every place in it), an orbit glyph from there (`away`: the tiles
       * hide, the glyph alone takes the screen back).
       */
      swap?: { away: boolean; label: string; onSwap?: () => void }
    }

export type ModuleScreenCorner = {
  /** The parameter's name, in the corner's caption. */
  label: string
  /** Its value in words, after the name. */
  value?: string
  /** Without one, the corner is a reading. */
  control?: ModuleScreenCornerControl
  /** What it does (the parameter's description), for the host's control hints (`data-hint`). */
  hint?: string
}

export type ModuleScreenCornerPlace = "topLeft" | "topRight" | "bottomLeft" | "bottomRight"
export type ModuleScreenCorners = Partial<Record<ModuleScreenCornerPlace, ModuleScreenCorner>>

/** One axis of a crosshair: where it stands (0 … 1 across the figure's box) and its name. */
export type ModuleScreenCrosshairAxis = {
  at: number
  label: string
  /** What it does (the parameter's description), for the host's control hints (`data-hint`). */
  hint?: string
  /** A value in whole steps: how many there are, so a key press moves one. */
  steps?: number
  /**
   * The axis's own switch is off (an LFO's amount while the LFO is off): its triangle, name and guide
   * are drawn dimmed, and it still drags.
   */
  off?: boolean
  /**
   * Flips the axis's switch: a double-click on its triangle, or Enter or Space on the crosshair. The
   * keys flip one switch only: x's when both axes have one, else y's (a pointer reaches either).
   */
  onToggle?: () => void
}

/**
 * A point over the figure that moves two values: x across the box between the rails, y up it. Its
 * guides run to the box's edges, where a slider's triangle on the bottom edge moves x alone and one on
 * the right edge moves y alone. A screen may have several.
 */
export type ModuleScreenCrosshair = {
  id: string
  x: ModuleScreenCrosshairAxis
  y: ModuleScreenCrosshairAxis
  /** Live, on every step of a drag. */
  onChange?: (x: number, y: number) => void
  /** Once, when the drag or key press ends with a change. */
  onCommit?: (x: number, y: number) => void
}

/**
 * A value dragged along a line in the figure: a dot at `at` (0 … 1) of the way from `from` to `to`,
 * both in scene units (the plot's height is 1, the origin its bottom centre, y up), with its name
 * and value beside it. The figure draws what the value moves (a ring's radius); this is its handle.
 */
export type ModuleScreenSlider = {
  id: string
  label: string
  /** Its value in words, after the name. */
  value?: string
  /** What it does (the parameter's description), for the host's control hints (`data-hint`). */
  hint?: string
  from: readonly [number, number]
  to: readonly [number, number]
  at: number
  /** Where a double-click puts it, 0 … 1. */
  reset?: number
  /** A value in whole steps: how many there are, so a key press moves one. */
  steps?: number
  /** Live, on every step of a drag. */
  onChange?: (at: number) => void
  /** Once, when the drag or key press ends with a changed value. */
  onCommit?: (at: number) => void
  /**
   * The figure's own shape is the handle: no dot and no name are drawn (the figure draws the value,
   * its words name it), and the target is `area`, a box in scene units `[x0, y0, x1, y1]`.
   */
  area?: readonly [number, number, number, number]
  /** With `area`: a press that doesn't move is a tap (a block that is also a switch). */
  onTap?: () => void
  /**
   * A double tap (or Shift+Enter) in place of the reset: a block's own on/off, its defaults beside a
   * tap… With `onTap` too, the first tap of the two is still a tap. `doubleTapHint` says what it does,
   * after "double-click:" in the hint.
   */
  onDoubleTap?: () => void
  doubleTapHint?: string
  /**
   * A second value on the same handle, moved by the pointer's travel across the line (to the right of
   * the way it runs: on an upright line, right raises it) over the line's own length. A drag moves one
   * of the two, the way it starts out. The arrow keys that point across the line step it; a
   * double-click resets both.
   */
  across?: ModuleScreenSliderAxis
  /**
   * With `across`: once, when a drag or a double-click ends having changed either value, both values
   * together (one commit for one gesture), in place of `onCommit` and the axis's own. `moved` says which
   * of the two the gesture moved, so the other can be left as it is stored.
   */
  onCommitBoth?: (at: number, across: number, moved: { along: boolean; across: boolean }) => void
  /** With `across`: a drag moves both values at once, along and across its line, as a crosshair's point (else the way it starts out). */
  together?: boolean
  /** With `area`: its name and value show above the area while it is held (the figure names it otherwise). */
  nameWhileHeld?: boolean
  /**
   * Across its line, in place of `across`: around `center` (scene units), one of `count` places in
   * the whole turn, clockwise on screen, standing at `index` (a step sequencer's note moved to another
   * day). As with `across`, a drag's first move picks the way and the drag keeps it; while it goes
   * around, a ring shows the place it would take. `onChange` is told each new place, `onCommit` the one
   * it is let go at.
   */
  around?: {
    center: readonly [number, number]
    count: number
    index: number
    onChange?: (index: number) => void
    onCommit?: (index: number) => void
  }
}

/** A slider's second value: where it stands (0 … 1), where a double-click puts it, its steps and writes. */
export type ModuleScreenSliderAxis = {
  at: number
  reset?: number
  steps?: number
  onChange?: (at: number) => void
  onCommit?: (at: number) => void
}


/** A tiles corner's page: eight, four across, as the drum sequencer's beats. */
const TILES_PER_PAGE = 8
/** A page of tiles is a bank, named by its letter: A, B, … */
export const bankLetter = (k: number) => String.fromCharCode(65 + k)

/** px of vertical travel for a corner's whole range (Shift: ten times finer). */
const DRAG_SPAN = 200
const FINE = 0.1
const KEY_STEP = 0.01
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
/** A key press's step, 0 … 1: one whole step of a stepped value, else KEY_STEP (Shift: finer). */
const keyStep = (steps: number | undefined, fine: boolean) => (steps && steps > 0 ? 1 / steps : fine ? KEY_STEP * FINE : KEY_STEP)
const HEXAGON = "M13 1.5L22.5 7V17L13 22.5L3.5 17V7Z"
/** A momentary glide home, ms, and how soon after a tap a press latches it, ms. */
const SPRING_MS = 160
const LATCH_MS = 350
const clockNow = () => (typeof performance !== "undefined" ? performance.now() : Date.now())
/** A rail part's inset from the screen's edges, px: the corner words' (`px-2`). */
const EDGE_PX = 8

/**
 * A pointer drag in px from its press: `move` gets the travel since the press and whether Shift is
 * held, `end` whether anything moved. The pointer is captured, so leaving the target still ends it.
 */
function useDrag(
  move: (dx: number, dy: number, fine: boolean) => void,
  end: (moved: boolean, shift: boolean) => void,
  { onTap, onDoubleTap }: { onTap?: () => void; onDoubleTap?: () => void } = {},
) {
  const press = React.useRef<{ id: number; x: number; y: number; moved: boolean; shift: boolean } | null>(null)
  // The last tap (a press that never left the slop): a second one soon after is a double tap, for
  // mouse, touch and pen alike.
  const lastTap = React.useRef<{ t: number; x: number; y: number } | null>(null)
  const latest = React.useRef({ move, end, onTap, onDoubleTap })
  latest.current = { move, end, onTap, onDoubleTap }
  // While a press lasts the window listens for its release too: the element misses it when it is drawn
  // anew mid-drag (the browser then sends the release to the document). Gone at every end and unmount.
  const away = React.useRef<((ev: PointerEvent) => void) | null>(null)
  const unlisten = React.useCallback(() => {
    const heard = away.current
    if (!heard) return
    window.removeEventListener("pointerup", heard)
    window.removeEventListener("pointercancel", heard)
    away.current = null
  }, [])
  // Unmounted mid-press (its corner drawn anew): the press ends here, so what moved is kept and a
  // momentary corner goes home, then the window stops listening.
  React.useEffect(() => () => {
    const p = press.current
    unlisten()
    if (!p) return
    press.current = null
    latest.current.end(p.moved, p.shift)
  }, [unlisten])
  /** The press `id` let go at (x, y): its end, then a tap or a double tap if it never moved. */
  const release = (id: number, x: number, y: number, shift: boolean) => {
    const p = press.current
    if (!p || p.id !== id) return
    unlisten()
    press.current = null
    latest.current.end(p.moved, shift)
    if (p.moved) return
    const now = performance.now()
    const last = lastTap.current
    if (last && now - last.t < DOUBLE_TAP_MS && Math.hypot(x - last.x, y - last.y) < TAP_SLOP_PX * 2) {
      lastTap.current = null
      latest.current.onDoubleTap?.()
      return
    }
    lastTap.current = { t: now, x, y }
    latest.current.onTap?.()
  }
  /** The press `id` is over with no tap (taken by the system, its capture or its button gone). */
  const drop = (id: number | null, shift?: boolean) => {
    const p = press.current
    if (!p || (id !== null && p.id !== id)) return
    unlisten()
    press.current = null
    // With no Shift of its own (a cancel, a lost capture), the press's last one: a momentary Shift-drag goes home.
    latest.current.end(p.moved, shift ?? p.shift)
  }
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return
      e.stopPropagation()
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* the pointer is gone */ }
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, shift: e.shiftKey }
      unlisten()
      const heard = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return
        if (ev.type === "pointerup") release(ev.pointerId, ev.clientX, ev.clientY, ev.shiftKey)
        else {
          lastTap.current = null
          drop(ev.pointerId)
        }
      }
      away.current = heard
      window.addEventListener("pointerup", heard)
      window.addEventListener("pointercancel", heard)
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const p = press.current
      if (!p || p.id !== e.pointerId) return
      // A mouse with no button held has let go where its release never reached us: the drag is over,
      // and hovering moves nothing. Mouse only: some pens report no button while touching, and a pen's
      // lost release is heard by the window.
      if (e.pointerType === "mouse" && e.buttons === 0) {
        drop(p.id, e.shiftKey)
        return
      }
      // A hand's wobble inside the slop is no drag (a tap, or the first press of a double tap).
      if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < TAP_SLOP_PX) return
      p.moved = true
      p.shift = e.shiftKey
      latest.current.move(e.clientX - p.x, e.clientY - p.y, e.shiftKey)
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => release(e.pointerId, e.clientX, e.clientY, e.shiftKey),
    // The system took the pointer (a palm, a gesture): no tap, only an end to what moved.
    onPointerCancel: () => {
      lastTap.current = null
      drop(null)
    },
    // The capture went: the press is over, so a later hover can't drag.
    onLostPointerCapture: (e: React.PointerEvent<HTMLElement>) => drop(e.pointerId),
  }
}

/**
 * A control's hint for the host's tooltips (`data-hint`): what it does (else its name), then how it is
 * moved, once it can be.
 */
const hintText = (what: string, how: string | false | undefined) => (how ? `${what} · ${how}` : what)

const ZONE = "absolute rounded-[3px] outline-none transition-colors focus-visible:ring-1 focus-visible:ring-highlight"

/** A corner's part at the rail's outer corner, by its caption, as the number and the meter sit. */
const outer = (place: ModuleScreenCornerPlace): React.CSSProperties => ({
  padding: EDGE_PX,
  alignItems: place.startsWith("top") ? "flex-start" : "flex-end",
  justifyContent: place.endsWith("Left") ? "flex-start" : "flex-end",
})

/** A crosshair name's halo in the screen's background, so it reads over any figure. */
const HALO = "0 0 2px var(--background), 0 0 4px var(--background), 0 0 6px var(--background)"

const LADDER_RUNGS = 9
/** A vertical ladder of rungs lit up to `at`, the lowest always lit: a value standing in a rail. */
function Ladder({ at, accent, ink, height, opacity }: { at: number; accent: string; ink: string; height: number; opacity: number }) {
  const h = Math.max(24, height)
  const lit = Math.round(clamp01(at) * (LADDER_RUNGS - 1))
  return (
    <svg width={14} height={h} viewBox={`0 0 14 ${h}`} aria-hidden="true" className="block" style={{ opacity }}>
      {Array.from({ length: LADDER_RUNGS }, (_, i) => {
        const y = h - 1 - (i * (h - 2)) / (LADDER_RUNGS - 1)
        const on = i <= lit
        return <line key={i} x1={on ? 1 : 4} x2={13} y1={y} y2={y} stroke={on ? accent : ink} strokeOpacity={on ? 1 : 0.4} strokeWidth={on ? 2 : 1} />
      })}
    </svg>
  )
}

const BAR_STEPS_MAX = 12
/**
 * A thin bar under a corner's caption on a screen without rails: lit from the left up to `at`, or,
 * in `segments` (a pick, a switch's off and on), its segments with the one at `at` lit.
 */
function Bar({ at, segments, accent, ink, top, opacity }: { at: number; segments?: number; accent: string; ink: string; top: boolean; opacity: number }) {
  const edge: React.CSSProperties = { ...(top ? { bottom: -1 } : { top: -1 }), height: 2, opacity }
  if (segments && segments > 1) {
    const current = Math.round(clamp01(at) * (segments - 1))
    return (
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 flex gap-[3px]" style={edge}>
        {Array.from({ length: segments }, (_, i) => (
          <span key={i} className="block h-full flex-1 rounded-full" style={i === current ? { background: accent } : { background: ink, opacity: 0.25 }} />
        ))}
      </span>
    )
  }
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0" style={edge}>
      <span className="absolute inset-x-0 top-1/2 block h-px" style={{ background: ink, opacity: 0.25 }} />
      <span className="absolute left-0 top-0 block h-full rounded-full" style={{ width: `${clamp01(at) * 100}%`, background: accent }} />
    </span>
  )
}

/** A row corner's look: half its caption row, its words on its own side. Lit on hover only when live. */
const ROW_ZONE = "relative flex min-w-0 flex-1 items-baseline rounded-[3px] outline-none transition-colors focus-visible:ring-1 focus-visible:ring-highlight"
const HOVER = "hover:bg-foreground/[0.05]"

/** One corner's target over its rail half, and its drawn part when the screen doesn't draw one. */
function Corner({ place, corner, box, interactive, accent, ink, opacity, caption }: {
  place: ModuleScreenCornerPlace
  corner: ModuleScreenCorner
  box: React.CSSProperties
  /** On a screen without rails: the corner is its caption, in its row, and this is the caption drawn. */
  caption?: React.ReactNode
  interactive: boolean
  accent: string
  ink: string
  /** The figure's opacity (bypassed dims it): the corner's drawn part follows it. */
  opacity: number
}) {
  const control = corner.control
  const name = `${corner.label}${corner.value ? ` ${corner.value}` : ""}`
  // A tiles corner's page in view: the playing one's until a bank is picked.
  const [page, setPage] = React.useState<number | null>(null)
  // A drag's value as it moves, from where it was pressed.
  const from = React.useRef(0)
  const origin = React.useRef(0)
  const now = React.useRef(0)
  // A momentary corner: when it was last tapped (a press soon after latches) and the glide home running.
  const lastTap = React.useRef(-Infinity)
  const latched = React.useRef(false)
  const glide = React.useRef<number | null>(null)
  const home = React.useRef(0)
  const stopGlide = () => {
    if (glide.current !== null && typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(glide.current)
    glide.current = null
  }
  const latest = React.useRef(control)
  // Mounted: once gone, a glide home lands at once (a press ended as it unmounts starts none).
  const alive = React.useRef(true)
  // Gone mid-glide (the drawer closed): the value lands home at once, never left between.
  React.useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      if (glide.current === null) return
      stopGlide()
      const c = latest.current
      if (c?.kind === "drag") c.onChange?.(home.current)
    }
  }, [])
  latest.current = control
  /** Back to `home` over SPRING_MS, live writes only (eased out). */
  const springHome = (start: number, to: number) => {
    stopGlide()
    home.current = to
    const c0 = latest.current
    if (!alive.current || typeof requestAnimationFrame === "undefined") {
      if (c0?.kind === "drag") c0.onChange?.(to)
      return
    }
    const t0 = clockNow()
    const step = () => {
      const u = Math.min(1, (clockNow() - t0) / SPRING_MS)
      const at = start + (to - start) * (1 - (1 - u) ** 3)
      const c = latest.current
      if (c?.kind === "drag") c.onChange?.(u >= 1 ? to : at)
      glide.current = u >= 1 ? null : requestAnimationFrame(step)
    }
    glide.current = requestAnimationFrame(step)
  }
  const drag = useDrag(
    (_dx, dy, fine) => {
      if (control?.kind !== "drag") return
      // On a momentary corner Shift lets it glide back when let go: it never slows the drag.
      const next = clamp01(origin.current - (dy / DRAG_SPAN) * (fine && !control.momentary ? FINE : 1))
      if (next !== now.current) {
        now.current = next
        control.onChange?.(next)
      }
    },
    (moved, shift) => {
      if (control?.kind !== "drag") return
      // A press that moved nothing is a tap: a press soon after it latches.
      if (!moved) lastTap.current = clockNow()
      // A press that stopped a glide home without dragging: the glide goes on.
      if (control.momentary && !moved && now.current !== from.current) return springHome(now.current, from.current)
      if (!moved || now.current === from.current) return
      if (control.momentary && (shift || latched.current)) springHome(now.current, from.current)
      else control.onCommit?.(now.current)
    },
    // A double tap (mouse, touch or pen) puts it back to its default.
    { onDoubleTap: () => { if (control?.kind === "drag" && control.reset !== undefined) { control.onChange?.(control.reset); control.onCommit?.(control.reset) } } },
  )

  if (!control) return null
  const live = interactive && (control.kind === "drag" ? !!(control.onChange || control.onCommit) : control.kind === "switch" ? !!control.onToggle : !!control.onPick)
  // Only a live control takes the touch where its host lets touches through (a monitor over a scene).
  const row = caption !== undefined
  const how = !live ? undefined
    : control.kind === "drag" ? `drag up or down${control.momentary ? ", let go with Shift (touch: tap, then drag) and it springs back" : ""}${control.reset !== undefined ? ", double-click resets" : ""}`
    : control.kind === "switch" ? "tap: on or off"
    : row ? "tap for the next"
    : control.kind === "list" ? "tap a dot to pick it, elsewhere for the next"
    : "tap one to pick it"
  // Its name without the value: the hint stays the same while a drag moves the value.
  const hint = hintText(corner.hint ?? corner.label, how)
  const common = { "data-slot": "module-screen-corner", "data-screen-corner": place, "data-live": live || undefined, "aria-label": name, "data-hint": hint }
  const top = place.startsWith("top")
  // In a row: half the row, its words on its own side. Over a rail: the rail half, its part at the outer corner.
  const zone = row ? cn(ROW_ZONE, place.endsWith("Right") && "justify-end", live && HOVER) : cn(ZONE, "flex", live && HOVER)
  const zoneStyle = row ? undefined : { ...box, ...outer(place) }

  if (control.kind === "drag") {
    const set = (at: number) => {
      const next = clamp01(at)
      control.onChange?.(next)
      control.onCommit?.(next)
    }
    const segments = control.steps && control.steps > 0 && control.steps < BAR_STEPS_MAX ? control.steps + 1 : undefined
    return (
      <span
        {...common}
        role="slider"
        tabIndex={live ? 0 : -1}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(control.at * 100)}
        aria-valuetext={corner.value}
        aria-readonly={!live || undefined}
        className={cn(zone, live && "cursor-ns-resize touch-none")}
        style={zoneStyle}
        {...(live
          ? {
              ...drag,
              onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
                if (e.button !== 0) return
                // Pressed again while it glides home: it springs from there, still to the same home.
                const gliding = glide.current !== null
                stopGlide()
                // Tap then drag is a finger's or a pen's Shift; a mouse has the key.
                latched.current = !!control.momentary && e.pointerType !== "mouse" && clockNow() - lastTap.current < LATCH_MS
                from.current = gliding ? home.current : control.at
                origin.current = control.at
                now.current = control.at
                drag.onPointerDown(e)
              },
              onKeyDown: (e: React.KeyboardEvent) => {
                const step = keyStep(control.steps, e.shiftKey)
                const delta = e.key === "ArrowUp" || e.key === "ArrowRight" ? step : e.key === "ArrowDown" || e.key === "ArrowLeft" ? -step : 0
                if (e.key === "Home") set(0)
                else if (e.key === "End") set(1)
                else if (delta) set(control.at + delta)
                else return
                e.preventDefault()
              },
            }
          : {})}
      >
        {row && <>{caption}<Bar at={control.at} segments={segments} accent={accent} ink={ink} top={top} opacity={opacity} /></>}
        {!row && control.part === "ladder" && <Ladder at={control.at} accent={accent} ink={ink} height={Number(box.height) * 0.6} opacity={opacity} />}
      </span>
    )
  }

  if (control.kind === "tiles" && row) {
    // In a caption row there is no room for the tiles: the caption steps to the next place, as a list's does.
    return (
      <button
        {...common}
        type="button"
        disabled={!live}
        className={cn(zone, "border-0 bg-transparent p-0 text-inherit", live ? "cursor-pointer" : "cursor-default")}
        onPointerDown={e => e.stopPropagation()}
        onClick={() => { if (live && control.count > 0) control.onPick?.((control.playing + 1) % control.count) }}
      >
        {caption}
        <Bar at={control.count > 1 ? control.playing / (control.count - 1) : 1} segments={Math.max(1, control.count)} accent={accent} ink={ink} top={top} opacity={opacity} />
      </button>
    )
  }
  if (control.kind === "tiles") {
    const pages = Math.max(1, Math.ceil(control.count / TILES_PER_PAGE))
    const shown = Math.min(pages - 1, page ?? Math.floor(Math.max(0, control.playing) / TILES_PER_PAGE))
    const fg = (pct: number) => `color-mix(in oklab, ${ink} ${pct}%, transparent)`
    const swap = control.swap
    const swapCell = swap && (
      <button
        type="button"
        data-slot="module-screen-tiles-swap"
        aria-label={swap.label}
        data-hint={swap.label}
        disabled={!interactive || !swap.onSwap}
        className="flex h-3 flex-1 items-center justify-center border-0 p-0 enabled:cursor-pointer"
        style={{ background: `color-mix(in oklab, ${accent} 18%, transparent)`, opacity }}
        onPointerDown={e => e.stopPropagation()}
        onClick={() => swap.onSwap?.()}
      >
        <svg viewBox="0 0 12 12" width={11} height={11} aria-hidden="true">
          {swap.away
            ? <><circle cx={6} cy={6} r={4} fill="none" stroke={accent} strokeWidth={1.2} /><circle cx={10} cy={4.5} r={1.4} fill={accent} /></>
            : [0, 1].flatMap(a => [0, 1].map(b => <rect key={`${a}${b}`} x={1.5 + a * 5} y={1.5 + b * 5} width={4} height={4} fill={accent} />))}
        </svg>
      </button>
    )
    if (swap?.away) {
      return (
        <span {...common} data-hint={undefined} role="group" className={cn(ZONE, "flex flex-col gap-0.5")} style={{ ...box, ...outer(place), flexDirection: "column", justifyContent: place.startsWith("top") ? "flex-start" : "flex-end" }}>
          {row && caption}
          <span className="flex w-1/3 self-end">{swapCell}</span>
        </span>
      )
    }
    return (
      <span {...common} role="group" className={cn(ZONE, "flex flex-col gap-0.5")} style={{ ...box, ...outer(place), flexDirection: "column", justifyContent: place.startsWith("top") ? "flex-start" : "flex-end" }}>
        {row && caption}
        <span className="grid w-full grid-cols-4 gap-0.5" style={{ opacity }}>
          {Array.from({ length: TILES_PER_PAGE }, (_, k) => {
            const i = shown * TILES_PER_PAGE + k
            if (i >= control.count) return <span key={k} />
            const playing = i === control.playing
            const filled = control.filled?.[i] ?? true
            return (
              <button
                key={k}
                type="button"
                data-slot="module-screen-tile"
                aria-label={`${corner.label} ${i + 1}`}
                data-hint={hintText(`${corner.label} ${i + 1}`, live && "tap to pick it")}
                aria-pressed={playing}
                data-waiting={i === control.waiting || undefined}
                disabled={!live}
                className="flex h-3.5 items-center justify-center border-0 p-0 text-[9px] leading-none enabled:cursor-pointer data-[waiting]:animate-pulse"
                style={{ background: playing ? accent : fg(filled ? 30 : 8), color: playing ? "var(--background)" : fg(filled ? 90 : 35), boxShadow: i === control.waiting ? `inset 0 0 0 1.5px ${accent}` : undefined }}
                onPointerDown={e => e.stopPropagation()}
                onClick={() => control.onPick?.(i)}
              >
                {i + 1}
              </button>
            )
          })}
        </span>
        {(pages > 1 || swapCell) && (
          <span className="flex w-full gap-0.5">
          {pages > 1 && <span className="flex flex-[2]" role="radiogroup" aria-label={`${corner.label} shown`} style={{ background: fg(14), opacity }}>
            {Array.from({ length: pages }, (_, k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={k === shown}
                aria-label={`Bank ${bankLetter(k)}: ${corner.label} ${k * TILES_PER_PAGE + 1}–${Math.min(control.count, (k + 1) * TILES_PER_PAGE)}`}
                data-hint={`Bank ${bankLetter(k)}: shows ${corner.label} ${k * TILES_PER_PAGE + 1}–${Math.min(control.count, (k + 1) * TILES_PER_PAGE)}`}
                className="relative flex h-3 flex-1 cursor-pointer items-center justify-center border-0 p-0 text-[9px] leading-none font-bold"
                style={{ background: k === shown ? fg(85) : "transparent", color: k === shown ? "var(--background)" : fg(70) }}
                onPointerDown={e => e.stopPropagation()}
                onClick={() => setPage(k)}
              >
                {bankLetter(k)}
                {k !== shown && Math.floor(control.playing / TILES_PER_PAGE) === k && <span aria-hidden="true" className="absolute top-[2px] right-[2px] size-1 rounded-full" style={{ background: accent }} />}
              </button>
            ))}
          </span>}
          {swapCell}
          </span>
        )}
      </span>
    )
  }

  // A switch's hexagon and a list's dots stand in the rail's middle; in a row, the bar's segments
  // (off and on, or one a choice) with the current one lit.
  const part = row ? (
    control.kind === "switch"
      ? <Bar at={control.on ? 1 : 0} segments={2} accent={accent} ink={ink} top={top} opacity={opacity} />
      : <Bar at={control.count > 1 ? control.index / (control.count - 1) : 1} segments={Math.max(1, control.count)} accent={accent} ink={ink} top={top} opacity={opacity} />
  ) : control.kind === "switch" ? (
    <svg viewBox="0 0 26 24" width={22} height={20} aria-hidden="true" style={{ opacity }}>
      <path d={HEXAGON} fill={control.on ? accent : "transparent"} stroke={control.on ? accent : ink} strokeOpacity={control.on ? 1 : 0.6} strokeWidth={1.3} />
    </svg>
  ) : (
    <span className="flex items-center" aria-hidden="true" style={{ opacity }}>
      {Array.from({ length: Math.max(1, control.count) }, (_, i) => (
        // Each dot sits in its own press area (a few px around it), so a press on one picks it.
        <span key={i} data-pick-index={i} className="flex items-center justify-center p-[3px]">
          <span
            className="block rounded-full"
            style={i === control.index
              ? { width: 10, height: 10, background: accent }
              : { width: 8, height: 8, border: `1.5px solid ${accent}`, opacity: 0.7 }}
          />
        </span>
      ))}
    </span>
  )
  // A list: a press on a dot picks that choice; anywhere else in the corner takes the next.
  const press = (e: React.MouseEvent<HTMLElement>) => {
    if (!live) return
    if (control.kind === "switch") { control.onToggle?.(); return }
    if (control.count <= 0) return
    const dot = (e.target as HTMLElement).closest?.("[data-pick-index]")
    const picked = dot && e.currentTarget.contains(dot) ? Number(dot.getAttribute("data-pick-index")) : NaN
    const next = Number.isInteger(picked) && picked >= 0 && picked < control.count ? picked : (control.index + 1) % control.count
    // The dot already lit: nothing changes, so nothing is written.
    if (next !== control.index) control.onPick?.(next)
  }
  return (
    <button
      {...common}
      type="button"
      {...(control.kind === "switch" ? { role: "switch", "aria-checked": control.on } : {})}
      disabled={!live}
      className={cn(zone, "border-0 bg-transparent", row && "p-0 text-inherit", live ? "cursor-pointer" : "cursor-default")}
      style={zoneStyle}
      onPointerDown={e => e.stopPropagation()}
      onClick={press}
      onKeyDown={e => {
        if (control.kind !== "list" || !live || control.count <= 0) return
        const delta = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0
        if (!delta) return
        e.preventDefault()
        control.onPick?.((control.index + delta + control.count) % control.count)
      }}
    >
      {row && caption}
      {part}
    </button>
  )
}

/** A slider's triangle, its tip at the centre of a `size` px box, pointing `dir`; `off`, an outline. */
function Triangle({ dir, fill, size = 12, off }: { dir: "up" | "left"; fill: string; size?: number; off?: boolean }) {
  const h = (Math.sqrt(3) / 2) * size
  const c = size / 2
  const points = dir === "up"
    ? `${c},${c - h / 2} ${c - size / 2},${c + h / 2} ${c + size / 2},${c + h / 2}`
    : `${c - h / 2},${c} ${c + h / 2},${c - size / 2} ${c + h / 2},${c + size / 2}`
  return <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true" className="block overflow-visible"><polygon points={points} {...(off ? { fill: "none", stroke: fill, strokeOpacity: 0.6, strokeWidth: 1.2, strokeLinejoin: "round" as const } : { fill })} /></svg>
}

/** Whether two positions are different values: another step of a stepped one, else any change. */
const differs = (a: number, b: number, steps?: number) => (steps && steps > 0 ? Math.round(a * steps) !== Math.round(b * steps) : a !== b)

/** A crosshair guide line's press strip, px across. */
const LINE_HIT_PX = 10

/**
 * A crosshair's drags over its box: where its point is, and the handlers for a drag of both values, of x
 * alone and of y alone (a double tap flips a switch). Its handles and its guide lines share them.
 */
function useCrosshairDrag(c: ModuleScreenCrosshair, box: { left: number; right: number; top: number; bottom: number }, interactive: boolean) {
  const w = Math.max(1, box.right - box.left)
  const h = Math.max(1, box.bottom - box.top)
  const px = box.left + clamp01(c.x.at) * w
  const py = box.bottom - clamp01(c.y.at) * h
  const live = interactive && !!(c.onChange || c.onCommit)
  // A switch flips on its own, even while an axis drives the two values.
  const toggleX = interactive ? c.x.onToggle : undefined
  const toggleY = interactive ? c.y.onToggle : undefined
  const from = React.useRef<[number, number]>([0, 0])
  const now = React.useRef<[number, number]>([0, 0])
  const start = () => {
    from.current = [c.x.at, c.y.at]
    now.current = [c.x.at, c.y.at]
  }
  const moveFor = (axes: "xy" | "x" | "y") => (dx: number, dy: number, fine: boolean) => {
    const k = fine ? FINE : 1
    const next: [number, number] = [
      axes === "y" ? from.current[0] : clamp01(from.current[0] + (dx / w) * k),
      axes === "x" ? from.current[1] : clamp01(from.current[1] - (dy / h) * k),
    ]
    if (next[0] === now.current[0] && next[1] === now.current[1]) return
    now.current = next
    c.onChange?.(next[0], next[1])
  }
  const commit = (moved: boolean) => {
    if (moved && (now.current[0] !== from.current[0] || now.current[1] !== from.current[1])) c.onCommit?.(now.current[0], now.current[1])
  }
  // A double tap (mouse, touch or pen) flips the axis's switch: on a triangle its own, on the point x's (or y's).
  const both = useDrag(moveFor("xy"), commit, { onDoubleTap: toggleX ?? toggleY })
  const onlyX = useDrag(moveFor("x"), commit, { onDoubleTap: toggleX })
  const onlyY = useDrag(moveFor("y"), commit, { onDoubleTap: toggleY })
  // A switch still takes its double tap where the values are an axis's (moves then write nothing).
  const handlers = (d: ReturnType<typeof useDrag>, flips?: () => void) => (live || flips
    ? { ...d, onPointerDown: (e: React.PointerEvent<HTMLElement>) => { start(); d.onPointerDown(e) } }
    : {})
  return { w, h, px, py, live, toggleX, toggleY, both, onlyX, onlyY, handlers }
}

/**
 * The crosshairs' guide lines as handles, each a thin strip along its line: the vertical one moves x alone,
 * the horizontal one y (a press anywhere on a line, not only at its triangle). Drawn before the screen's
 * taps and handles, which stay on top and keep their presses; a press on a plot marker is the marker's
 * (`takesMarker`). Only while a crosshair takes input.
 */
export function CrosshairLines({ crosshairs, width, H, unit, rails = true, interactive, takesMarker }: {
  crosshairs?: readonly ModuleScreenCrosshair[]
  width: number
  H: number
  unit: number
  rails?: boolean
  interactive: boolean
  takesMarker?: (clientX: number, clientY: number) => boolean
}) {
  if (!width || !interactive || !crosshairs?.length) return null
  const box = controlsBox(width, H, unit, rails)
  return <>{crosshairs.map(c => <CrosshairLine key={c.id} c={c} box={box} takesMarker={takesMarker} />)}</>
}

function CrosshairLine({ c, box, takesMarker }: { c: ModuleScreenCrosshair; box: { left: number; right: number; top: number; bottom: number }; takesMarker?: (clientX: number, clientY: number) => boolean }) {
  const { w, h, px, py, live, toggleX, toggleY, onlyX, onlyY, handlers } = useCrosshairDrag(c, box, true)
  if (!live) return null
  // Its axis's drag, unless the press is a plot marker's: then it goes on to the plot.
  const strip = (d: ReturnType<typeof useDrag>, flips?: () => void) => {
    const own = handlers(d, flips) as Partial<ReturnType<typeof useDrag>>
    return {
      ...own,
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        if (takesMarker?.(e.clientX, e.clientY)) return
        own.onPointerDown?.(e)
      },
    }
  }
  return (
    <>
      <span
        data-slot="module-screen-crosshair-line-y"
        aria-hidden="true"
        className="absolute cursor-ns-resize touch-none"
        style={{ left: box.left, width: w, top: py - LINE_HIT_PX / 2, height: LINE_HIT_PX }}
        {...strip(onlyY, toggleY)}
      />
      <span
        data-slot="module-screen-crosshair-line-x"
        aria-hidden="true"
        className="absolute cursor-ew-resize touch-none"
        style={{ top: box.top, height: h, left: px - LINE_HIT_PX / 2, width: LINE_HIT_PX }}
        {...strip(onlyX, toggleX)}
      />
    </>
  )
}

/** Where crosshairs stand: the plot between its rails (or its padding where it has none). */
function controlsBox(width: number, H: number, unit: number, rails: boolean) {
  const inset = rails ? screenRailPx(unit) : PLOT_PAD
  return { left: inset, right: width - inset, top: PLOT_PAD, bottom: H - PLOT_PAD }
}

/** A crosshair over the figure's box: its guides, its point and its two edge triangles (its guide lines' strips: CrosshairLines). */
function Crosshair({ c, box, interactive, accent, opacity }: {
  c: ModuleScreenCrosshair
  box: { left: number; right: number; top: number; bottom: number }
  interactive: boolean
  accent: string
  opacity: number
}) {
  const { h, px, py, live, toggleX, toggleY, both, onlyX, onlyY, handlers } = useCrosshairDrag(c, box, interactive)
  const toggle = toggleX ?? toggleY
  const set = (x: number, y: number) => {
    const next: [number, number] = [clamp01(x), clamp01(y)]
    c.onChange?.(next[0], next[1])
    c.onCommit?.(next[0], next[1])
  }
  const keys = (e: React.KeyboardEvent) => {
    if (toggle && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault()
      toggle()
      return
    }
    if (!live) return
    const dx = e.key === "ArrowRight" ? keyStep(c.x.steps, e.shiftKey) : e.key === "ArrowLeft" ? -keyStep(c.x.steps, e.shiftKey) : 0
    const dy = e.key === "ArrowUp" ? keyStep(c.y.steps, e.shiftKey) : e.key === "ArrowDown" ? -keyStep(c.y.steps, e.shiftKey) : 0
    if (!dx && !dy) return
    e.preventDefault()
    set(c.x.at + dx, c.y.at + dy)
  }
  const guide = (off?: boolean) => ({ stroke: accent, strokeOpacity: off ? 0.2 : 0.45, strokeDasharray: "3 4", vectorEffect: "non-scaling-stroke" as const })
  const T = 12
  const anyOff = !!(c.x.off || c.y.off)
  // In the bottom-right corner the two triangles meet: y's stands just above x's, so both stay reachable.
  const yAt = h > 4 * T && px > box.right - 2 * T && py > box.bottom - 2 * T ? Math.min(py, box.bottom - 2 * T) : py
  const axisHint = (axis: ModuleScreenCrosshairAxis, way: string, flips: boolean) =>
    hintText(axis.hint ?? axis.label, [live && way, flips && "double-click: on or off"].filter(Boolean).join(", "))
  return (
    <>
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" style={{ opacity }}>
        {/* The vertical guide marks x, the horizontal one y. */}
        <line x1={box.left} x2={box.right} y1={py} y2={py} {...guide(c.y.off)} />
        <line x1={px} x2={px} y1={box.top} y2={box.bottom} {...guide(c.x.off)} />
        <circle cx={px} cy={py} r={anyOff ? 2.5 : 3} fill={anyOff ? "var(--background)" : accent} stroke={accent} strokeWidth={anyOff ? 1.2 : 0} />
      </svg>
      {/* Each edge triangle sits inside the plot with its name beside it, on the side with room. */}
      <span
        data-slot="module-screen-crosshair-x"
        data-live={live || !!toggleX || undefined}
        data-off={c.x.off || undefined}
        aria-label={c.x.label}
        data-hint={axisHint(c.x, "drag sideways", !!toggleX)}
        className={cn("absolute flex items-end gap-0.5", px > (box.left + box.right) / 2 && "flex-row-reverse", live && "cursor-ew-resize touch-none")}
        style={{ opacity, top: box.bottom - T, ...(px > (box.left + box.right) / 2 ? { right: `calc(100% - ${px + T / 2}px)` } : { left: px - T / 2 }) }}
        {...handlers(onlyX, toggleX)}
      >
        <Triangle dir="up" fill={accent} size={T} off={c.x.off} />
        <span className="text-[9px] leading-none whitespace-nowrap" style={{ color: accent, textShadow: HALO, opacity: c.x.off ? 0.5 : 1 }}>{c.x.label}</span>
      </span>
      <span
        data-slot="module-screen-crosshair-y"
        data-live={live || !!toggleY || undefined}
        data-off={c.y.off || undefined}
        aria-label={c.y.label}
        data-hint={axisHint(c.y, "drag up or down", !!toggleY)}
        className={cn("absolute flex flex-col items-end gap-0.5", py > (box.top + box.bottom) / 2 && "flex-col-reverse", live && "cursor-ns-resize touch-none")}
        style={{ opacity, right: `calc(100% - ${box.right}px)`, ...(yAt > (box.top + box.bottom) / 2 ? { bottom: `calc(100% - ${yAt + T / 2}px)` } : { top: yAt - T / 2 }) }}
        {...handlers(onlyY, toggleY)}
      >
        <Triangle dir="left" fill={accent} size={T} off={c.y.off} />
        <span className="text-[9px] leading-none whitespace-nowrap" style={{ color: accent, textShadow: HALO, opacity: c.y.off ? 0.5 : 1 }}>{c.y.label}</span>
      </span>
      {/* The point last, over its triangles: where they meet it, a press moves both values. */}
      <span
        data-slot="module-screen-crosshair"
        data-live={live || undefined}
        role="group"
        aria-label={`${c.x.label} and ${c.y.label}`}
        data-hint={hintText(`${c.x.label} across, ${c.y.label} up`, live && "drag both at once")}
        tabIndex={live || toggle ? 0 : -1}
        className={cn("absolute rounded-full outline-none focus-visible:ring-1 focus-visible:ring-highlight", live && "cursor-move touch-none")}
        style={{ left: px - 11, top: py - 11, width: 22, height: 22 }}
        {...handlers(both, toggle)}
        {...(live || toggle ? { onKeyDown: keys } : {})}
      />
    </>
  )
}

/** Where a slider's dot stands in px, and its line's direction and length there. */
function sliderGeometry(s: ModuleScreenSlider, toPx: (p: readonly [number, number]) => [number, number]) {
  const a = toPx(s.from)
  const b = toPx(s.to)
  const len = Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1]))
  const at = clamp01(s.at)
  return { at, len, ux: (b[0] - a[0]) / len, uy: (b[1] - a[1]) / len, x: a[0] + (b[0] - a[0]) * at, y: a[1] + (b[1] - a[1]) * at }
}

/** How much a key's direction on screen runs along a line, below which the key falls back to raising on right and up. */
const KEY_ALONG_MIN = 0.2

/**
 * A slider's handle: the target over its dot (the dots are drawn together, under the handles),
 * dragged along its line, its name beside it on the side with room.
 */
function Slider({ s, toPx, width, H, unit, interactive, accent, opacity }: {
  s: ModuleScreenSlider
  toPx: (p: readonly [number, number]) => [number, number]
  width: number
  H: number
  unit: number
  interactive: boolean
  accent: string
  opacity: number
}) {
  const { at, len, ux, uy, x, y } = sliderGeometry(s, toPx)
  const across = s.across
  const acrossLive = !!(across && (across.onChange || across.onCommit || s.onCommitBoth))
  // Around a centre: the second way when there is no `across`.
  const round = across ? undefined : s.around
  const roundLive = !!(round && (round.onChange || round.onCommit))
  const live = interactive && !!(s.onChange || s.onCommit || s.onTap || s.onDoubleTap || s.onCommitBoth || acrossLive || roundLive)
  // A drag with two values moves the one it sets out along, the other held: no wobble writes it.
  const axis = React.useRef<"along" | "across" | null>(null)
  const from = React.useRef(0)
  const now = React.useRef(0)
  const fromAcross = React.useRef(0)
  const nowAcross = React.useRef(0)
  const [held, setHeld] = React.useState(false)
  // Around: the place it was pressed at and stands at, and how many places on it would land (a ring shows it).
  const place = React.useRef({ from: 0, now: 0 })
  const [ahead, setAhead] = React.useState(0)
  const goAround = (dx: number, dy: number) => {
    const o = round!
    const [cx, cy] = toPx(o.center)
    const turn = Math.atan2(y + dy - cy, x + dx - cx) - Math.atan2(y - cy, x - cx)
    const steps = Math.round(Math.atan2(Math.sin(turn), Math.cos(turn)) / ((2 * Math.PI) / Math.max(1, o.count)))
    const next = (((place.current.from + steps) % o.count) + o.count) % o.count
    if (next === place.current.now) return
    place.current.now = next
    setAhead(steps)
    o.onChange?.(next)
  }
  // A double tap (or Shift+Enter): the slider's own, else back to the defaults; a slider that is also a
  // tap (a switch's block) has none of its own.
  const doubleTap: (() => void) | undefined = s.onDoubleTap ?? (s.onTap ? undefined : () => {
    if (across && s.onCommitBoth) {
      const a = clamp01(s.reset ?? at)
      const b = clamp01(across.reset ?? across.at)
      s.onChange?.(a)
      across.onChange?.(b)
      s.onCommitBoth(a, b, { along: differs(clamp01(at), a, s.steps), across: differs(clamp01(across.at), b, across.steps) })
      return
    }
    if (s.reset !== undefined) set(s.reset)
    if (across?.reset !== undefined) setAcross(across.reset)
  })
  // The pointer's travel along the line, in the line's own length (a press inside the slop is a tap:
  // a switch's block flips on every tap; a plain value goes back to its default on a double tap).
  // Across the line (its direction turned a quarter clockwise on screen) it moves the second value.
  const drag = useDrag(
    (dx, dy, fine) => {
      const k = fine ? FINE : 1
      const alongPx = dx * ux + dy * uy
      const acrossPx = dy * ux - dx * uy
      const both = !!s.together && acrossLive
      if ((acrossLive || roundLive) && !axis.current && !both) axis.current = Math.abs(acrossPx) > Math.abs(alongPx) ? "across" : "along"
      if (round && axis.current === "across") return goAround(dx, dy)
      if (both || axis.current !== "across") {
        const next = clamp01(from.current + (alongPx / len) * k)
        if (next !== now.current) {
          now.current = next
          s.onChange?.(next)
        }
      }
      if (!across || (!both && axis.current !== "across")) return
      const side = clamp01(fromAcross.current + (acrossPx / len) * k)
      if (side === nowAcross.current) return
      nowAcross.current = side
      across.onChange?.(side)
    },
    moved => {
      setHeld(false)
      setAhead(0)
      const way = axis.current
      axis.current = null
      if (!moved) return
      if (round && way === "across") {
        if (place.current.now !== place.current.from) round.onCommit?.(place.current.now)
        return
      }
      // Moved: to another step of a stepped value, else anywhere else (a hair inside one step is no change).
      const changed = differs(from.current, now.current, s.steps)
      const changedAcross = !!across && differs(fromAcross.current, nowAcross.current, across.steps)
      if (s.onCommitBoth && across) {
        if (changed || changedAcross) s.onCommitBoth(now.current, nowAcross.current, { along: changed, across: changedAcross })
        return
      }
      if (changed) s.onCommit?.(now.current)
      if (changedAcross) across!.onCommit?.(nowAcross.current)
    },
    { ...(s.onTap ? { onTap: s.onTap } : {}), ...(doubleTap ? { onDoubleTap: doubleTap } : {}) },
  )
  const set = (v: number) => {
    const next = clamp01(v)
    s.onChange?.(next)
    if (s.onCommitBoth && across) s.onCommitBoth(next, clamp01(across.at), { along: true, across: false })
    else s.onCommit?.(next)
  }
  const setAcross = (v: number) => {
    const next = clamp01(v)
    across?.onChange?.(next)
    if (s.onCommitBoth) s.onCommitBoth(clamp01(at), next, { along: false, across: true })
    else across?.onCommit?.(next)
  }
  // A key moves the dot the way it points on screen, as a drag that way would: its direction projected
  // on the line. Across the line (a right key on an upright line) it raises on right and up.
  const keyDir: Partial<Record<string, readonly [number, number]>> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  const keySign = (key: string) => {
    const d = keyDir[key]
    if (!d) return 0
    const along = d[0] * ux + d[1] * uy
    if (Math.abs(along) >= KEY_ALONG_MIN) return Math.sign(along)
    return key === "ArrowRight" || key === "ArrowUp" ? 1 : -1
  }
  /** A key pointing across the line steps the second value: its side, or 0. */
  const keyAcross = (key: string) => {
    const d = keyDir[key]
    if (!acrossLive || !d || Math.abs(d[0] * ux + d[1] * uy) >= KEY_ALONG_MIN) return 0
    return Math.sign(d[1] * ux - d[0] * uy)
  }
  const name = `${s.label}${s.value ? ` ${s.value}` : ""}`
  const leftward = x > width / 2
  const upward = y > H / 2
  const target: React.CSSProperties = s.area ? rectToPx(s.area, width, unit, H) : { left: x - 11, top: y - 11, width: 22, height: 22 }
  // A slider that stops being live mid-press never sees its release: its name goes with it.
  const box = s.area && held && live && s.nameWhileHeld ? rectToPx(s.area, width, unit, H) : null
  const landing = ahead && round ? (() => {
    const [cx, cy] = toPx(round.center)
    const a = (2 * Math.PI * ahead) / round.count
    return [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)] as const
  })() : null
  return (
    <>
      {box && <span
        aria-hidden="true"
        className="pointer-events-none absolute -translate-x-1/2 text-[9px] leading-none whitespace-nowrap"
        style={{ left: box.left + box.width / 2, bottom: `calc(100% - ${box.top - 3}px)`, color: accent, textShadow: HALO, opacity }}
      >
        {name}
      </span>}
      {landing && <span
        aria-hidden="true"
        data-slot="module-screen-slider-landing"
        className="pointer-events-none absolute rounded-full"
        style={{ left: landing[0] - 7, top: landing[1] - 7, width: 14, height: 14, border: `1.5px solid ${accent}`, opacity }}
      />}
      {!s.area && <span
        aria-hidden="true"
        className="pointer-events-none absolute text-[9px] leading-none whitespace-nowrap"
        style={{
          ...(leftward ? { right: `calc(100% - ${x - 8}px)` } : { left: x + 8 }),
          ...(upward ? { bottom: `calc(100% - ${y - 5}px)` } : { top: y + 5 }),
          color: accent,
          textShadow: HALO,
          opacity,
        }}
      >
        {name}
      </span>}
      <span
        data-slot="module-screen-slider"
        data-live={live || undefined}
        role="slider"
        aria-label={s.label}
        data-hint={hintText(s.hint ?? s.label, live && [s.onTap ? "tap or drag" : "drag", s.onDoubleTap && s.doubleTapHint && `double-click: ${s.doubleTapHint}`].filter(Boolean).join(", "))}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(at * 100)}
        aria-valuetext={s.value}
        aria-readonly={!live || undefined}
        tabIndex={live ? 0 : -1}
        className={cn("absolute outline-none focus-visible:ring-1 focus-visible:ring-highlight", s.area ? "rounded-[3px]" : "rounded-full", live && (s.area ? (acrossLive || roundLive ? "cursor-move touch-none" : Math.abs(ux) > Math.abs(uy) ? "cursor-ew-resize touch-none" : "cursor-ns-resize touch-none") : "cursor-grab touch-none"))}
        style={target}
        {...(live
          ? {
              ...drag,
              onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
                from.current = at
                now.current = at
                fromAcross.current = clamp01(across?.at ?? 0)
                nowAcross.current = fromAcross.current
                place.current = { from: round?.index ?? 0, now: round?.index ?? 0 }
                if (s.nameWhileHeld && e.button === 0) setHeld(true)
                drag.onPointerDown(e)
              },
              onKeyDown: (e: React.KeyboardEvent) => {
                const side = keyAcross(e.key)
                const delta = side ? 0 : keySign(e.key) * keyStep(s.steps, e.shiftKey)
                if (doubleTap && e.key === "Enter" && e.shiftKey) doubleTap()
                else if (s.onTap && (e.key === "Enter" || e.key === " ")) s.onTap()
                else if (side) setAcross(clamp01(across!.at) + side * keyStep(across!.steps, e.shiftKey))
                else if (e.key === "Home") set(0)
                else if (e.key === "End") set(1)
                else if (delta) set(at + delta)
                else return
                e.preventDefault()
              },
            }
          : {})}
      />
    </>
  )
}

/**
 * The corners, sliders and crosshairs over a plot `width` × `H` px whose scene unit is `unit`. `rails`
 * false: the screen has none (its corners are in its rows), so a crosshair's box is the whole plot.
 * `opacity` is the figure's (bypassed dims it), which every drawn part follows.
 */
export function ScreenControls({ corners, sliders, crosshairs, width, H, unit, interactive, accent, ink, rails = true, opacity = 1 }: {
  corners?: ModuleScreenCorners
  sliders?: readonly ModuleScreenSlider[]
  crosshairs?: readonly ModuleScreenCrosshair[]
  width: number
  H: number
  unit: number
  interactive: boolean
  accent: string
  ink: string
  rails?: boolean
  opacity?: number
}) {
  if (!width) return null
  const rail = screenRailPx(unit)
  const half = H / 2
  const places: Record<ModuleScreenCornerPlace, React.CSSProperties> = {
    topLeft: { left: 0, top: 0, width: rail, height: half },
    topRight: { left: width - rail, top: 0, width: rail, height: half },
    bottomLeft: { left: 0, top: half, width: rail, height: H - half },
    bottomRight: { left: width - rail, top: half, width: rail, height: H - half },
  }
  const box = controlsBox(width, H, unit, rails)
  const toPx = (p: readonly [number, number]) => sceneToPx(p, width, unit, H)
  return (
    <>
      {(Object.keys(places) as ModuleScreenCornerPlace[]).map(place => {
        const corner = corners?.[place]
        return corner ? <Corner key={place} place={place} corner={corner} box={places[place]} interactive={interactive} accent={accent} ink={ink} opacity={opacity} /> : null
      })}
      {/* After the corners, so a handle stays on top where it meets a rail. */}
      {(sliders?.length ?? 0) > 0 && (
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" style={{ opacity }}>
          {sliders!.map(sl => {
            if (sl.area) return null
            const { x, y } = sliderGeometry(sl, toPx)
            return <circle key={sl.id} cx={x} cy={y} r={4.5} fill={accent} stroke="var(--background)" strokeWidth={1.5} />
          })}
        </svg>
      )}
      {(sliders ?? []).map(sl => <Slider key={sl.id} s={sl} toPx={toPx} width={width} H={H} unit={unit} interactive={interactive} accent={accent} opacity={opacity} />)}
      {(crosshairs ?? []).map(c => <Crosshair key={c.id} c={c} box={box} interactive={interactive} accent={accent} opacity={opacity} />)}
    </>
  )
}

/**
 * A corner on a screen without rails: its caption is the control, in the label or readouts row, with
 * a thin bar for a value. Without a control, the caption alone.
 */
export function RowCorner({ place, corner, interactive, accent, ink, muted, opacity = 1 }: {
  place: ModuleScreenCornerPlace
  corner: ModuleScreenCorner | undefined
  interactive: boolean
  accent: string
  ink: string
  muted: string
  /** The figure's opacity (bypassed dims it): the bar follows it. */
  opacity?: number
}) {
  const caption = <CornerCaption corner={corner} muted={muted} ink={ink} />
  if (!corner?.control) return <span data-hint={corner?.hint} className={cn("flex min-w-0 flex-1", place.endsWith("Right") && "justify-end")}>{caption}</span>
  return <Corner place={place} corner={corner} box={{}} interactive={interactive} accent={accent} ink={ink} opacity={opacity} caption={caption} />
}

/** A corner's caption: its name, then its value. */
export function CornerCaption({ corner, muted, ink }: { corner: ModuleScreenCorner | undefined; muted: string; ink: string }) {
  if (!corner) return <span />
  return (
    <span className="flex gap-1">
      <span style={{ color: muted }}>{corner.label}</span>
      {corner.value && <span style={{ color: ink }}>{corner.value}</span>}
    </span>
  )
}
