"use client"

import * as React from "react"
import { cn } from "../utils"
import { MODULE_ACCENT, moduleFg as fg } from "./module-tokens"

/**
 * A flat button: the contrast fill at rest, the accent fill when on. Its `title` is a hint for the
 * host's tooltips (`data-hint`), not the browser's own: they show it when the host has them on.
 */
export function FlatButton({ on = false, disabled = false, className, style, children, title, ...rest }: { on?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      data-hint={title}
      aria-pressed={on}
      disabled={disabled}
      className={cn("flex cursor-pointer items-center justify-center whitespace-nowrap border-0 font-sans disabled:cursor-default", className)}
      style={{ background: on ? MODULE_ACCENT : disabled ? fg(5) : fg(10), color: on ? "var(--background)" : disabled ? fg(40) : "var(--foreground)", ...style }}
      {...rest}
    >
      {children}
    </button>
  )
}

/** A Shift button let go sooner than this was a tap: it latches. */
export const SHIFT_TAP_MS = 300

/**
 * What a Shift button does with a press: held while it is down (captured, so letting go outside it
 * still lets go; a cancelled press too), and a short tap latches. Enter and Space latch from the
 * keyboard. The host owns both states: `onHeldChange` and `onLatch`.
 */
export function shiftPress(onHeldChange: (held: boolean) => void, onLatch: () => void, downAt: { current: number }) {
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      // The primary button only (a finger and a pen count as it): a right click is no press here.
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture?.(e.pointerId)
      downAt.current = performance.now()
      onHeldChange(true)
    },
    onPointerUp: () => {
      // No press of ours under way (another button's release): nothing to let go, nothing to latch.
      const since = downAt.current
      if (!since) return
      downAt.current = 0
      onHeldChange(false)
      if (performance.now() - since < SHIFT_TAP_MS) onLatch()
    },
    onPointerCancel: () => { downAt.current = 0; onHeldChange(false) },
    onLostPointerCapture: () => { downAt.current = 0; onHeldChange(false) },
    // From the keyboard there is no hold. A key held down repeats: one press is one flip.
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) onLatch() } },
  }
}

export type ShiftButtonProps = {
  /** Shift is on: held here, held on the keyboard, or latched. */
  on: boolean
  /** The button went down, or was let go. */
  onHeldChange: (held: boolean) => void
  /** A short tap, or Enter / Space: flip the latch. */
  onLatch: () => void
  disabled?: boolean
  /** What Shift flips on this surface. */
  title?: string
  className?: string
  style?: React.CSSProperties
}

/**
 * Shift: one modifier for a whole play surface, one button for every sequencer. Hold it, or tap it
 * to keep it on; the host joins it with the Shift key.
 */
export function ShiftButton({ on, onHeldChange, onLatch, disabled = false, title, className, style }: ShiftButtonProps) {
  const downAt = React.useRef(0)
  // Held here now: a button taken away under the finger never hears the release, so it lets go itself.
  const down = React.useRef(false)
  const told = React.useRef(onHeldChange)
  told.current = onHeldChange
  const hold = (held: boolean) => {
    // A release is said once; a press always (the host may have let it go itself: a window that lost the focus).
    if (!held && !down.current) return
    down.current = held
    told.current(held)
  }
  React.useEffect(() => () => hold(false), [])
  return (
    <FlatButton
      data-slot="shift-button"
      {...shiftPress(hold, onLatch, downAt)}
      on={on}
      disabled={disabled}
      title={title ?? "Shift flips what a tap does: hold it, or tap to keep it on (the Shift key too)"}
      className={cn("h-9 touch-none select-none px-3 text-xs", className)}
      style={style}
    >
      Shift
    </FlatButton>
  )
}
