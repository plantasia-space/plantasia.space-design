"use client"

import * as React from "react"
import { cn } from "../utils"
import type { ArrowGateProps } from "./types"

/**
 * Padlock glyph + dimming overlay, shared by every arrow control so the
 * locked/disabled affordance looks identical across the canvas controls
 * (Knob/Slider) and the DOM controls (Param/Switch). Inline SVG — no icon dep.
 *
 * `locked` draws the padlock; `disabled` only dims. Pointer-events stay off so
 * the host control's own (already blocked) handlers govern interaction.
 */
export function LockOverlay({
  locked,
  disabled,
  size = 12,
}: Pick<ArrowGateProps, "locked" | "disabled"> & { size?: number }) {
  if (!locked && !disabled) return null
  return (
    <span
      data-slot="arrow-lock"
      aria-hidden="true"
      className="pointer-events-none absolute right-0.5 top-0.5 z-10 text-muted-foreground/80"
    >
      {locked ? (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      ) : null}
    </span>
  )
}

const CORNERS = ["tl", "tr", "bl", "br"] as const

/**
 * Brand corner-bracket markers — the square Button's signature hover frame,
 * reused as a shape-agnostic frame around an arrow control (the glyph stays
 * inside the framed box). Four L-marks fade in + slide out on the host's
 * `:hover` and snap flush on `:active`; that animation + geometry live in
 * styles/effects.css keyed off `[data-corner]`. Host must be `relative
 * overflow-visible`; set `--corner-color` (defaults to currentColor).
 * Decorative — aria-hidden.
 */
export function CornerBrackets() {
  return (
    <>
      {CORNERS.map(c => (
        <span key={c} data-corner={c} aria-hidden="true" />
      ))}
    </>
  )
}

/** className fragment applied to a control's root when a gate is active. */
export function gateClasses(gate: ArrowGateProps): string {
  return cn(
    gate.disabled && "opacity-40 cursor-not-allowed",
    gate.locked && "opacity-60 cursor-not-allowed",
    gate.readOnly && "cursor-default"
  )
}
