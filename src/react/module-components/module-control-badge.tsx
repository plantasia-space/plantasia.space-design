"use client"

import * as React from "react"
import { cn } from "../utils"
import { Icon } from "../icons/Icon"
import { MODULE_ACCENT, moduleFg as fg } from "./module-tokens"

/**
 * Whose a control is, while the host is assigning controls to something:
 * - `open`: free to take — a dashed accent frame, pressable
 * - `own`: already held by the one being assigned — its letter on the accent, pressable (to release)
 * - `other`: held by another — its letter, dimmed and padlocked, takes no press
 */
export type ModuleControlBadgeState = "open" | "own" | "other"

export type ModuleControlBadgeProps = {
  state: ModuleControlBadgeState
  /** The face: a short word for `open` ("map"), the holder's letter otherwise ("X"). */
  children: React.ReactNode
  /** What a press does or why it can't, as the tooltip and the accessible name. */
  label: string
  /** The accent, any CSS color (default: the module accent). */
  accent?: string
  /** Called on press, for `open` and `own`. Never called for `other`. */
  onPress?: () => void
  className?: string
}

/**
 * The badge a host lays over a module control or switch (ModulePanel's `controlOverlay` and
 * `switchOverlay`) while it assigns them to something: it fills the control and shows whether it is
 * free, held by the one being assigned, or held by another. Presentation only: what "held" means is
 * the host's.
 */
export function ModuleControlBadge({ state, children, label, accent = MODULE_ACCENT, onPress, className }: ModuleControlBadgeProps) {
  const base = "flex size-full items-center justify-center gap-0.5 p-0 text-[9.5px] font-bold"
  const faces: Record<ModuleControlBadgeState, React.CSSProperties> = {
    open: { background: "color-mix(in oklab, var(--background) 55%, transparent)", border: `1px dashed ${accent}`, color: accent },
    own: { background: `color-mix(in oklch, ${accent} 26%, transparent)`, border: `1px dashed ${accent}`, color: "var(--foreground)" },
    other: { background: "color-mix(in oklab, var(--background) 72%, transparent)", border: `1px solid ${fg(25)}`, color: fg(45) },
  }
  if (state === "other") {
    return (
      <span
        data-slot="module-control-badge"
        data-state={state}
        role="img"
        aria-label={label}
        data-hint={label}
        className={cn(base, "cursor-not-allowed", className)}
        style={faces.other}
      >
        <Icon name="module-padlock" className="flex-none" style={{ width: 9, height: 9 }} />
        {children}
      </span>
    )
  }
  return (
    <button
      type="button"
      data-slot="module-control-badge"
      data-state={state}
      aria-label={label}
      aria-pressed={state === "own"}
      data-hint={label}
      disabled={!onPress}
      onClick={onPress}
      className={cn(base, "cursor-pointer disabled:cursor-default", className)}
      style={faces[state]}
    >
      {children}
    </button>
  )
}
