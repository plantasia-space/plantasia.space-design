"use client"

import * as React from "react"
import { Play, Pause, Square, X, Volume2, VolumeX, Maximize, Minimize, Share2 } from "lucide-react"

import { cn } from "./utils"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"
import { Slider as ArrowSlider } from "./arrow"
import { TransportButton } from "./transport-button"

/**
 * PlaybackBar — the glass "pill" playback control bar, promoted from the EW shared playback UI
 * (`shared/playback/ui/playerOverlay.js`). That vanilla component is ALREADY the single bar used by
 * both `?mode=player` and the studio fullscreen preview — the "two versions" are one component with
 * different opt-ins. This React port keeps that shape: a fixed CORE (pill + play/pause + seek +
 * time labels) with everything else opt-in so player / studio-preview / dashboard each get the same
 * bar with their own buttons.
 *
 * Button kinds follow `TransportButton`: play/pause/stop/share/close are KICKs; mute/fullscreen are
 * TOGGLEs (aria-pressed). Controlled (`playing`/`currentTime`/`duration`). The seek uses the radix
 * Slider because seeking needs both live drag AND a commit on release (`onSeek(s,{live})`); the
 * volume popup uses the brand arrow Slider. Responsive is FLUID (clamp/vmin), not a desktop/mobile
 * DOM swap — matching the vanilla bar.
 */
export interface PlaybackBarProps {
  playing: boolean
  /** seconds */
  currentTime: number
  /** seconds */
  duration: number
  onPlayPause: () => void
  onStop?: () => void
  /** Seek; `live` is true during drag, false on release (commit). */
  onSeek?: (seconds: number, opts: { live: boolean }) => void

  /** Close (X, top-right). Shown only when provided. */
  onClose?: () => void
  /** Mute toggle. Shown only when provided. */
  muted?: boolean
  onToggleMute?: () => void
  /** Volume popup (0..1). Shown only when onVolumeChange provided. */
  volume?: number
  onVolumeChange?: (v: number) => void
  /** Fullscreen toggle. Shown only when provided. */
  fullscreen?: boolean
  onFullscreenToggle?: () => void
  /** Share (kick). Shown only when provided. */
  onShare?: () => void

  /** Context-specific extra buttons injected into the center chip (e.g. studio Back/Save/Release). */
  extraControls?: React.ReactNode

  /** Controlled visibility. If omitted and `autoHideMs` set, the bar manages its own visibility with
   *  the canonical video-player overlay behavior (see `autoHideMs`). */
  visible?: boolean
  /** Auto-hide the bar after N ms of inactivity — but ONLY while `playing`. Paused keeps it visible so
   *  the user can always act; pointer/tap/key activity (incl. a tap on the screen) reveals it and
   *  restarts the countdown. Ignored when `visible` is controlled. */
  autoHideMs?: number

  ariaLabel?: string
  className?: string
}

function fmtTime(s: number): string {
  if (!Number.isFinite(s) || s < 0) s = 0
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, "0")}`
}

export function PlaybackBar({
  playing,
  currentTime,
  duration,
  onPlayPause,
  onStop,
  onSeek,
  onClose,
  muted,
  onToggleMute,
  volume = 1,
  onVolumeChange,
  fullscreen,
  onFullscreenToggle,
  onShare,
  extraControls,
  visible,
  autoHideMs,
  ariaLabel = "Playback controls",
  className,
}: PlaybackBarProps) {
  // Visibility: controlled via `visible`, else uncontrolled with optional auto-hide.
  const controlled = visible !== undefined
  const [selfVisible, setSelfVisible] = React.useState(true)
  const hideTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const overBar = React.useRef(false)

  React.useEffect(() => {
    if (controlled || !autoHideMs) return
    const scheduleHide = () => {
      if (hideTimer.current) clearTimeout(hideTimer.current)
      // Canonical video-player overlay: auto-hide ONLY while playing. Paused keeps the bar up so the
      // user can always act. The effect depends on `playing`, so it re-runs on play/pause — pausing
      // reveals + cancels the countdown, playing (re)starts it.
      if (!playing) return
      hideTimer.current = setTimeout(() => {
        if (!overBar.current) setSelfVisible(false)
      }, autoHideMs)
    }
    // pointermove / pointerdown (tap or click anywhere) / keydown reveals the bar and restarts the
    // countdown — so tapping the screen always brings the controls back to stop/act, even after they
    // auto-hid mid-playback.
    const reveal = () => {
      setSelfVisible(true)
      scheduleHide()
    }
    reveal()
    window.addEventListener("pointermove", reveal)
    window.addEventListener("pointerdown", reveal)
    window.addEventListener("keydown", reveal)
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current)
      window.removeEventListener("pointermove", reveal)
      window.removeEventListener("pointerdown", reveal)
      window.removeEventListener("keydown", reveal)
    }
  }, [controlled, autoHideMs, playing])

  const isVisible = controlled ? visible : selfVisible
  const safeDuration = duration > 0 ? duration : 1

  return (
    <div
      data-slot="playback-bar"
      data-visible={isVisible || undefined}
      role="group"
      aria-label={ariaLabel}
      onPointerEnter={() => { overBar.current = true }}
      onPointerLeave={() => { overBar.current = false }}
      className={cn(
        // The pill: glass surface over media (dark in both themes, like the vanilla overlay),
        // white controls. Themes the TransportButtons to white-on-glass via descendant classes.
        // Width is CONTENT-driven (compact): a sensible min so the seek scrubber stays usable, growing
        // with the controls up to a max — not a fixed wide bar.
        "relative grid w-fit min-w-[min(340px,calc(100vw-2rem))] max-w-[min(600px,calc(100vw-2rem))] grid-cols-[auto_1fr_auto] items-center gap-2",
        // Corners follow the theme radius token (square at the brand default --radius:0, themed when set).
        "rounded-[var(--radius)] bg-[rgba(20,22,28,0.45)] px-3 py-2 text-white",
        "shadow-lg backdrop-blur-md backdrop-saturate-150",
        "[&_[data-slot=transport-button]]:text-white/90",
        "[&_[data-slot=transport-button]:hover]:bg-white/15 [&_[data-slot=transport-button]:hover]:text-white",
        "[&_[data-slot=transport-button][aria-pressed=true]]:bg-white/20 [&_[data-slot=transport-button][aria-pressed=true]]:text-white",
        "transition-opacity duration-200 data-[visible]:opacity-100",
        // Re-enable pointer-events on the VISIBLE bar: a wrapping pointer-events:none overlay would
        // otherwise leave the bar unclickable (it only had pointer-events:none for the HIDDEN state).
        isVisible ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        className
      )}
    >
      {/* Seek scrubber — sits on the pill's top edge. The brand arrow Slider (NOT the radix one),
          with live drag + commit-on-release, matching the EW mini-timeline it replaces. */}
      {onSeek && (
        <ArrowSlider
          aria-label="Seek"
          value={Math.min(currentTime, safeDuration)}
          min={0}
          max={safeDuration}
          // Whole-second steps — aligns the thumb with the m:ss time readout and avoids the
          // arrow slider's applyStep snapping seeks to odd fractional multiples (duration/1000).
          step={1}
          // white-on-glass: fill · base track · knob fill · knob stroke · (reserved)
          colors="#ffffff;rgba(255,255,255,0.28);#ffffff;#ffffff;#555"
          onValueChange={(v) => onSeek(v, { live: true })}
          onValueCommit={(v) => onSeek(v, { live: false })}
          className="absolute -top-2 left-3 right-3 h-4 w-auto"
        />
      )}

      <span className="text-right text-[11px] tabular-nums text-white/80">{fmtTime(currentTime)}</span>

      <div className="flex items-center justify-center gap-1 justify-self-center rounded-full">
        {onStop && (
          <TransportButton kind="kick" aria-label="Stop" onClick={onStop}>
            <Square />
          </TransportButton>
        )}
        <TransportButton kind="kick" aria-label={playing ? "Pause" : "Play"} onClick={onPlayPause}>
          {playing ? <Pause /> : <Play />}
        </TransportButton>
        {onToggleMute && (
          <TransportButton kind="toggle" pressed={muted} aria-label={muted ? "Unmute" : "Mute"} onPressedChange={onToggleMute}>
            {muted ? <VolumeX /> : <Volume2 />}
          </TransportButton>
        )}
        {onVolumeChange && (
          <Popover>
            <PopoverTrigger asChild>
              <TransportButton kind="kick" aria-label="Volume">
                <Volume2 />
              </TransportButton>
            </PopoverTrigger>
            {/* Horizontal, fixed-width slider — the arrow Slider's vertical mode has a tall
                min-height and fills its container, which made the volume control oversized. */}
            {/* Match the pill: same glass background + theme radius (not the opaque popover surface),
                so the volume control reads as part of the same bar. */}
            <PopoverContent
              side="top"
              className="w-auto rounded-[var(--radius)] border-white/10 bg-[rgba(20,22,28,0.45)] p-3 text-white shadow-lg backdrop-blur-md backdrop-saturate-150"
            >
              <ArrowSlider
                aria-label="Volume"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onValueChange={(v) => onVolumeChange(v)}
                // white-on-glass, matching the seek slider so it stays legible on the dark pill.
                colors="#ffffff;rgba(255,255,255,0.28);#ffffff;#ffffff;#555"
                className="w-32"
              />
            </PopoverContent>
          </Popover>
        )}
        {onFullscreenToggle && (
          <TransportButton
            kind="toggle"
            pressed={fullscreen}
            aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
            onPressedChange={onFullscreenToggle}
          >
            {fullscreen ? <Minimize /> : <Maximize />}
          </TransportButton>
        )}
        {onShare && (
          <TransportButton kind="kick" aria-label="Share" onClick={onShare}>
            <Share2 />
          </TransportButton>
        )}
        {extraControls}
      </div>

      <span className="text-left text-[11px] tabular-nums text-white/80">{fmtTime(duration)}</span>

      {onClose && (
        <TransportButton
          kind="kick"
          aria-label="Close"
          onClick={onClose}
          className="absolute -top-3 -right-3 bg-[rgba(20,22,28,0.7)]"
        >
          <X />
        </TransportButton>
      )}
    </div>
  )
}
