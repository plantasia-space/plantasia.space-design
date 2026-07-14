"use client"

import * as React from "react"
import { X } from "lucide-react"

import { cn } from "./utils"
import { PlaybackBar, type PlaybackBarProps } from "./playback-bar"
import { CenterPlayButton } from "./center-play-button"

export interface PlaybackOverlayProps
  extends Omit<PlaybackBarProps, "visible" | "autoHideMs" | "className"> {
  /** Show the big center play/pause button while hovered + paused (start/resume affordance). Default true. */
  showCenterButton?: boolean
  /** Center the big button on this sub-rect (viewport px) rather than the overlay's own bounds — e.g.
   *  a letterboxed video frame that's smaller than the overlay. Omit to center in the overlay. */
  centerRect?: { top: number; height: number } | null
  /** Class on the full-cover hover/click surface. */
  className?: string
  /** Inline style for the bar pill wrapper — e.g. lift `bottom` above a host's action bar. */
  pillStyle?: React.CSSProperties
  /** Make the pill DRAGGABLE within the overlay bounds: grab it by its body (the empty bar background /
   *  time readout) and move it anywhere inside the overlay, clamped to its edges. Mouse + touch
   *  (Pointer Events). Transport controls keep their own tap/scrub — the drag ignores them. */
  draggable?: boolean
  /** The overlay sits over INTERACTIVE content (e.g. an editor canvas), so the cover surface must NOT
   *  swallow pointer events: it goes pointer-transparent (only the pill is interactive), the center
   *  play + click-to-toggle are dropped, and the pill IDLE-auto-hides after inactivity (like video
   *  controls) instead of hover-revealing — hover can't drive it once the surface is transparent. */
  interactiveBehind?: boolean
  /**
   * Touch-friendly reveal for an OPAQUE overlay (e.g. the studio fullscreen preview): the controls
   * idle-auto-hide after `idleHideMs`, and any pointer/key activity reveals them — but, unlike
   * {@link interactiveBehind}, the cover surface stays interactive (the center play button and the pill
   * keep working). The reveal tap only SHOWS the controls; it does NOT also toggle play/pause, so
   * tapping to bring the bar up can't accidentally pause. Hover still reveals on a mouse. Default false
   * (pure hover model). Don't combine with `interactiveBehind` (which already idle-hides). */
  idleReveal?: boolean
  /** Idle auto-hide delay (ms), `interactiveBehind` / `idleReveal` only. Default 2600. */
  idleHideMs?: number
}

/**
 * PlaybackOverlay — the COMPLETE player-overlay behavior in ONE place, so every host (the player,
 * the studio fullscreen/release preview, the editor pill, a dashboard embed) gets identical
 * interaction instead of re-implementing it. Mount it into a positioned container that fills the
 * area it should cover; it owns:
 *   - a hover/click surface that reveals the controls on hover, in BOTH play and pause (default mode);
 *   - a big {@link CenterPlayButton} shown while hovered + paused (to start / resume);
 *   - the {@link PlaybackBar} pill (every opt-in forwarded), optionally DRAGGABLE within the bounds;
 *   - click-the-surface-to-toggle play/pause.
 *
 * Two visibility models: default is hover-driven (no idle timer). `interactiveBehind` makes the
 * surface pointer-transparent (so an editor canvas behind stays interactive) and switches the pill to
 * idle-auto-hide while playing. The pill is `fixed` by default so it escapes a frame's overflow; when
 * `draggable` it becomes `absolute` so its position is measured against the overlay it's dragged in.
 */
export function PlaybackOverlay({
  showCenterButton = true,
  centerRect = null,
  className,
  pillStyle,
  playing,
  onPlayPause,
  onClose,
  ariaLabel,
  draggable = false,
  interactiveBehind = false,
  idleReveal = false,
  idleHideMs = 2600,
  ...barProps
}: PlaybackOverlayProps) {
  const [hovered, setHovered] = React.useState(false)
  const rootRef = React.useRef<HTMLDivElement>(null)
  // idleReveal + interactiveBehind both run the idle-auto-hide timer below.
  const idleDriven = interactiveBehind || idleReveal

  // Idle auto-hide (interactiveBehind): the pill fades after idleHideMs of no pointer/key activity —
  // in BOTH play AND pause (in an editor the surface is paused most of the time, so gating on `playing`
  // would mean it never hides). Driven by a polling interval off a last-activity timestamp rather than
  // a one-shot timer: continuously re-deriving visibility is robust to the host's frequent re-renders
  // (a single setTimeout could be stranded and leave the pill stuck visible). Activity reveals it.
  const [idleVisible, setIdleVisible] = React.useState(true)
  const lastActivity = React.useRef(0)
  React.useEffect(() => {
    if (!idleDriven) { setIdleVisible(true); return }
    lastActivity.current = Date.now()
    setIdleVisible(true)
    const bump = () => { lastActivity.current = Date.now() }
    window.addEventListener("pointermove", bump, { passive: true })
    window.addEventListener("pointerdown", bump, { passive: true })
    window.addEventListener("keydown", bump)
    const iv = setInterval(() => setIdleVisible(Date.now() - lastActivity.current < idleHideMs), 350)
    return () => {
      clearInterval(iv)
      window.removeEventListener("pointermove", bump)
      window.removeEventListener("pointerdown", bump)
      window.removeEventListener("keydown", bump)
    }
  }, [idleDriven, idleHideMs])

  // Drag — move the pill within the overlay bounds (clamped). Grab from the pill body (empty bar
  // background / time readout); never from a transport control (those keep their own tap/scrub).
  const [pillPos, setPillPos] = React.useState<{ left: number; top: number } | null>(null)
  const [dragging, setDragging] = React.useState(false)
  const drag = React.useRef<{ id: number; offX: number; offY: number; w: number; h: number } | null>(null)
  const onPillPointerDown = (e: React.PointerEvent) => {
    if (!draggable) return
    const target = e.target as HTMLElement
    if (target.closest('button,a,input,[role="slider"],[data-slot="transport-button"],[data-slot="slider-button"]')) return
    const pill = target.closest('[data-slot="playback-pill"]') as HTMLElement | null
    const root = rootRef.current
    if (!pill || !root) return
    const pr = pill.getBoundingClientRect()
    drag.current = { id: e.pointerId, offX: e.clientX - pr.left, offY: e.clientY - pr.top, w: pr.width, h: pr.height }
    try { pill.setPointerCapture(e.pointerId) } catch { /* synthetic / invalid pointer — state still tracks */ }
    setDragging(true)
    e.preventDefault()
  }
  const onPillPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    const root = rootRef.current
    if (!d || d.id !== e.pointerId || !root) return
    const rr = root.getBoundingClientRect()
    const left = Math.min(Math.max(0, e.clientX - rr.left - d.offX), Math.max(0, rr.width - d.w))
    const top = Math.min(Math.max(0, e.clientY - rr.top - d.offY), Math.max(0, rr.height - d.h))
    setPillPos({ left, top })
  }
  const onPillPointerUp = (e: React.PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return
    drag.current = null
    setDragging(false)
  }

  // While an in-flight drag holds the pointer perfectly still, no activity fires — so keep the pill
  // visible during a drag so the idle timer can't fade it out from under the cursor.
  const visible = interactiveBehind
    ? idleVisible || dragging
    : idleReveal
      ? idleVisible || hovered || dragging
      : hovered

  // idleReveal: a tap that REVEALS the hidden controls must not also toggle play/pause. Capture
  // whether the bar was already visible at press, and suppress the surface-click toggle when it wasn't.
  const wasVisibleAtDown = React.useRef(true)

  const pillPositionStyle: React.CSSProperties = pillPos
    ? { position: "absolute", left: pillPos.left, top: pillPos.top, right: "auto", bottom: "auto", translate: "none" }
    : {}

  return (
    <div
      ref={rootRef}
      data-slot="playback-overlay"
      data-hovered={hovered || undefined}
      onPointerEnter={interactiveBehind ? undefined : () => setHovered(true)}
      onPointerLeave={interactiveBehind ? undefined : () => setHovered(false)}
      onPointerDown={interactiveBehind ? undefined : () => { wasVisibleAtDown.current = visible }}
      // A click on the surface itself (not on a control) toggles play/pause — disabled in
      // interactiveBehind, where the surface is transparent and the canvas behind owns clicks. In
      // idleReveal a tap that just brought the hidden controls up does NOT also toggle (so revealing
      // the bar can't accidentally pause).
      onClick={interactiveBehind ? undefined : (e) => {
        if (e.target !== e.currentTarget) return
        if (idleReveal && !wasVisibleAtDown.current) return
        onPlayPause()
      }}
      className={cn(
        "absolute inset-0",
        interactiveBehind ? "pointer-events-none" : "pointer-events-auto",
        className,
      )}
    >
      {/* Close (exit) — the standard fullscreen-exit affordance at the SCREEN top-right, persistent so
          it's always findable (not the bar's small pill-corner X). Shown only when onClose is given. */}
      {onClose && (
        <button
          type="button"
          data-slot="playback-overlay-close"
          aria-label="Close"
          onClick={onClose}
          className="pointer-events-auto absolute right-[clamp(10px,2vmin,18px)] top-[clamp(10px,2vmin,18px)] grid size-9 place-items-center rounded-[var(--radius)] border border-white/15 bg-[rgba(20,22,28,0.45)] text-white shadow-lg backdrop-blur-md backdrop-saturate-150 transition hover:bg-[rgba(20,22,28,0.65)]"
        >
          <X className="size-[18px]" />
        </button>
      )}
      {showCenterButton && !interactiveBehind && visible && !playing && (
        <div
          className="pointer-events-none absolute inset-x-0 grid place-items-center [&>*]:pointer-events-auto"
          style={centerRect ? { top: centerRect.top, height: centerRect.height } : { top: 0, bottom: 0 }}
        >
          <CenterPlayButton playing={playing} onClick={onPlayPause} />
        </div>
      )}

      <div
        data-slot="playback-pill"
        onPointerDown={draggable ? onPillPointerDown : undefined}
        onPointerMove={draggable ? onPillPointerMove : undefined}
        onPointerUp={draggable ? onPillPointerUp : undefined}
        onPointerCancel={draggable ? onPillPointerUp : undefined}
        className={cn(
          // Content-width (the bar owns its own compact min/max); centered horizontally by default.
          "left-1/2 w-fit max-w-[calc(100vw-2rem)] -translate-x-1/2",
          // Draggable: grab from the pill itself (empty bar background / time readout) — no separate
          // handle; the drag logic ignores the transport controls so they still tap/scrub. Capture
          // pointer events only while VISIBLE, so a hidden (idle) pill never blocks the canvas behind.
          draggable
            ? cn("absolute cursor-grab [touch-action:none] active:cursor-grabbing", visible ? "pointer-events-auto" : "pointer-events-none")
            : "pointer-events-none fixed",
          !pillPos && "bottom-[clamp(14px,3vmin,28px)]",
        )}
        style={{ ...pillStyle, ...pillPositionStyle }}
      >
        <PlaybackBar playing={playing} onPlayPause={onPlayPause} ariaLabel={ariaLabel} {...barProps} visible={visible} />
      </div>
    </div>
  )
}
