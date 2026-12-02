"use client"

import * as React from "react"
import { cn } from "../utils"
import { Icon } from "../icons/Icon"

// ── Glyphs ───────────────────────────────────────────────────────────────────

/**
 * Line glyphs for module kinds and module modes, by name: each is an icon in the shared icon set
 * (drawn on a 24 × 16 box, in `currentColor`), published from the dashboard like every other icon.
 */
const GLYPHS = {
  instrument: "module-instrument",
  "audio-effect": "module-audio-effect",
  "midi-effect": "module-midi-effect",
  fold: "module-fold",
  clip: "module-clip",
  wrap: "module-wrap",
  clean: "module-clean",
  analog: "module-analog",
  slope12: "module-slope-12",
  slope24: "module-slope-24",
  lp: "module-lp",
  hp: "module-hp",
  bp: "module-bp",
  hp24: "module-hp-24",
  notch: "module-notch",
  lowshelf: "module-low-shelf",
  bell: "module-bell",
  highshelf: "module-high-shelf",
  morph: "module-morph",
  // A drum voice's sections: noise, and a one-shot envelope
  noise: "module-noise",
  env: "module-env",
  // Saturator curves, and the dynamics family
  soft: "module-soft",
  warm: "module-warm",
  tube: "module-tube",
  dynamics: "module-dynamics",
  // LFO shapes
  sine: "module-lfo-sine",
  tri: "module-lfo-tri",
  sawup: "module-lfo-saw-up",
  sawdown: "module-lfo-saw-down",
  square: "module-lfo-square",
  shm: "module-lfo-sh-mono",
  shs: "module-lfo-sh-stereo",
} as const

export type ModuleGlyphName = keyof typeof GLYPHS
export type ModuleKind = "instrument" | "audio-effect" | "midi-effect"

export function isModuleGlyph(name: unknown): name is ModuleGlyphName {
  return typeof name === "string" && Object.prototype.hasOwnProperty.call(GLYPHS, name)
}

/** A module line glyph (a kind, or a mode such as fold / clip / wrap), in `currentColor`. */
export function ModuleGlyph({
  name,
  width = 18,
  height = 12,
  className,
  style,
  ...rest
}: { name: ModuleGlyphName; width?: number; height?: number } & Omit<React.HTMLAttributes<HTMLSpanElement>, "children">) {
  return (
    <Icon
      data-slot="module-glyph"
      name={GLYPHS[name]}
      className={cn("flex-none", className)}
      style={{ width, height, ...style }}
      {...rest}
    />
  )
}

/**
 * A switch with the host's overlay over it (`switchOverlay`), filling it, `bleed` px past each edge
 * for a switch too small for a badge's word. With no overlay, the switch alone.
 */
/**
 * A host's overlay (a map badge) over a control drawn outside a ModulePanel's groups, as the panel
 * draws its own: the control takes no press under it. Nothing to overlay leaves the control bare.
 */
export function ModuleControlOverlay({ overlay, bleed = 0, className, children }: { overlay: React.ReactNode; bleed?: number; className?: string; children: React.ReactNode }) {
  if (overlay === null || overlay === undefined || overlay === false) return <>{children}</>
  return (
    <span data-slot="module-panel-switch" className={cn("relative flex flex-none", className)}>
      {/* Inert under the badge: no press, no focus, no key reaches it (layout unchanged). */}
      <span inert className="contents">{children}</span>
      {/* Over the whole switch: while it shows, the badge takes the press. */}
      <span data-slot="module-panel-overlay" className="absolute z-10 flex" style={{ inset: -bleed }}>{overlay}</span>
    </span>
  )
}
