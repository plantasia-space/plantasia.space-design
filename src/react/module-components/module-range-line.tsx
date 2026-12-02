"use client"

import * as React from "react"
import { cn } from "../utils"
import { MODULE_ACCENT, moduleFg as fg } from "./module-tokens"

export type ModuleRangeLineProps = {
  /** What moves, e.g. "Multimode Filter · Cutoff". */
  label: string
  /** Where it is, as read ("1.2 kHz"), at the right. */
  value: string
  /** Where it is along the line, 0 (its min end) … 1 (its max end). */
  position: number
  /** Where it rests along the line, 0 … 1: a white tick. */
  rest: number
  /** Silenced (a muted mapping): the line dims and nothing fills. */
  muted?: boolean
  /** The accent, any CSS color (default: the module accent). */
  accent?: string
  /** Text size: s for a phone's monitor, m (default) elsewhere. */
  size?: "s" | "m"
  className?: string
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0))

/**
 * One value moving along a range, lighter than a module's screen, so several fit at once: the range
 * as a line between two end triangles, where it rests as a tick, where it is as a caret, and the
 * stretch from rest to where it is filled in the accent. Presentation only: the host places the
 * value on the line (a log range, an inverse one).
 */
export function ModuleRangeLine({ label, value, position, rest, muted = false, accent = MODULE_ACCENT, size = "m", className }: ModuleRangeLineProps) {
  const at = clamp01(position) * 100
  const home = clamp01(rest) * 100
  return (
    <div
      data-slot="module-range-line"
      data-muted={muted || undefined}
      className={cn("flex flex-col gap-[3px]", className)}
      style={muted ? { opacity: 0.4 } : undefined}
    >
      <span className={cn("flex justify-between gap-2.5", size === "s" ? "text-[10px]" : "text-[11px]")}>
        <span className="truncate" style={{ color: fg(72) }}>{label}</span>
        <span className="whitespace-nowrap tabular-nums">{value}</span>
      </span>
      <span aria-hidden="true" className="relative" style={{ height: 12, marginInline: 7 }}>
        <span className="absolute inset-x-0" style={{ top: 6, height: 1, background: fg(22) }} />
        <span className="absolute" style={{ top: 5, height: 3, left: `${Math.min(at, home)}%`, width: muted ? 0 : `${Math.abs(at - home)}%`, background: accent }} />
        <span className="absolute" style={{ top: 1, width: 1, height: 11, left: `${home}%`, background: "var(--foreground)" }} />
        <span className="absolute" style={{ top: 0, width: 3, height: 13, marginLeft: -1.5, left: `${at}%`, background: muted ? fg(55) : accent }} />
        <svg width={6} height={8} viewBox="0 0 10 12" className="absolute" style={{ left: -7, top: 2 }}>
          <path d="M0 0L10 6L0 12Z" fill={fg(60)} />
        </svg>
        <svg width={6} height={8} viewBox="0 0 10 12" className="absolute" style={{ right: -7, top: 2 }}>
          <path d="M10 0L0 6L10 12Z" fill={fg(60)} />
        </svg>
      </span>
    </div>
  )
}
