"use client"

import * as React from "react"

import { cn } from "./utils"

/**
 * TransportButton — the round icon button used in the playback bar and studio transport, ported
 * from the EW studio `dockButton.js`. It encodes the two button kinds the studio uses:
 *
 *   • `kick`   — a momentary action (play/pause, stop, skip, share, close). Fires `onClick`.
 *   • `toggle` — holds an on/off state (mute, loop, fullscreen, marker-lock). Reflects `pressed`
 *                via `aria-pressed` and fires `onPressedChange(next)`.
 *
 * Presentational and token-driven by default (works anywhere — dashboard included). The
 * `PlaybackBar` pill themes it to white-on-glass via descendant classes; on a normal surface it
 * uses the neutral foreground/accent tokens.
 */
export interface TransportButtonProps
  extends Omit<React.ComponentProps<"button">, "onClick"> {
  kind?: "kick" | "toggle"
  /** Toggle state (only meaningful when kind="toggle"). */
  pressed?: boolean
  /** Fired for toggles with the next pressed value. */
  onPressedChange?: (pressed: boolean) => void
  onClick?: React.MouseEventHandler<HTMLButtonElement>
}

export function TransportButton({
  kind = "kick",
  pressed,
  onPressedChange,
  onClick,
  className,
  children,
  ...props
}: TransportButtonProps) {
  const isToggle = kind === "toggle"
  return (
    <button
      type="button"
      data-slot="transport-button"
      data-kind={kind}
      aria-pressed={isToggle ? !!pressed : undefined}
      onClick={(e) => {
        onClick?.(e)
        if (isToggle) onPressedChange?.(!pressed)
      }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full outline-none transition-colors",
        "size-[clamp(28px,8vmin,38px)] text-foreground/90",
        "[&_svg]:pointer-events-none [&_svg]:size-[55%]",
        "hover:bg-accent hover:text-accent-foreground",
        "focus-visible:ring-highlight/50 focus-visible:ring-[3px]",
        "disabled:pointer-events-none disabled:opacity-40",
        // Pressed (toggle on) — accent fill.
        isToggle && pressed && "bg-accent text-accent-foreground",
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
