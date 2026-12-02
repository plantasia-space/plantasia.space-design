"use client"

import * as React from "react"
import { ArrowLeftRight } from "lucide-react"

import { cn } from "../utils"
import { moduleFg as fg } from "./module-tokens"
import { ModuleWidthFixed } from "./module-width"

export type ModulePanelTileProps = {
  /** The tile's title, top left, as a parameter group's. */
  title: string
  /**
   * A fixed width, px. Without it, in a module that has a width, the tile takes an even share of the
   * room the module's other parts leave and its content never sizes it: a longer name or more digits
   * inside truncate there, they never widen the tile or the module. In a module without a width it
   * takes its content's width and grows with the row.
   */
  width?: number
  /** Washed in the accent: the tile whose choice sets the others (a theme before its fonts and colours). */
  lead?: boolean
  /**
   * Its content is a square filling the height under the title, and the tile is as wide as that
   * square (a figure, a picture): never past the tile's padding, never wider than it needs.
   */
  square?: boolean
  children?: React.ReactNode
  className?: string
  style?: React.CSSProperties
}

/**
 * A module's own controls as one of its panel's tiles: the parameter group's frame, title and padding
 * around anything a group of knobs can't hold (a theme tile, rows of fonts and colours). For
 * ModulePanel's `children` or `lead`, so custom tiles sit beside its groups as one of them.
 */
// The title's line and the gap under it, px: what a square's height leaves to them.
const TITLE_ROW = 21

export function ModulePanelTile({ title, width, lead = false, square = false, children, className, style }: ModulePanelTileProps) {
  const shared = React.useContext(ModuleWidthFixed)
  return (
    <div
      role="group"
      aria-label={title}
      data-slot="module-panel-tile"
      data-mp-tile=""
      className={cn("flex flex-col justify-center gap-1.5 px-[11px] pt-2 pb-[9px]", width || square ? "flex-none" : shared ? "w-0 min-w-0 flex-[1_1_0%]" : "flex-[1_0_auto]", className)}
      style={{
        background: lead ? "color-mix(in oklab, var(--highlight) 9%, " + fg(4.5) + ")" : fg(4.5),
        ...(width ? { width } : {}),
        ...style,
      }}
    >
      <span data-slot="module-panel-tile-title" className="text-[10px] whitespace-nowrap" style={{ color: fg(55) }}>
        {title}
      </span>
      {square ? (
        <div data-slot="module-panel-tile-square" className="flex-none" style={{ height: `calc(100% - ${TITLE_ROW}px)`, aspectRatio: "1" }}>
          {children}
        </div>
      ) : children}
    </div>
  )
}

export type TieChipProps = {
  /** Shared (tied) or the module's own (untied): amber, so the own state reads at a glance. */
  tied: boolean
  /** What each state says (defaults "Tied · all bodies" and "Untied · own look"). */
  tiedLabel?: string
  untiedLabel?: string
  /** The chip was pressed: tie or untie is the host's job (and asking first, when it loses something). */
  onToggle?: () => void
  /** Its tooltip: what a press does now. */
  title?: string
  disabled?: boolean
  className?: string
}

/**
 * A module header's chip for a setting shared across places (tied) or kept by this one (untied). It
 * says the state in words; a press toggles it.
 */
export function TieChip({
  tied,
  tiedLabel = "Tied · all bodies",
  untiedLabel = "Untied · own look",
  onToggle,
  title,
  disabled,
  className,
}: TieChipProps) {
  const label = tied ? tiedLabel : untiedLabel
  return (
    <button
      type="button"
      data-slot="tie-chip"
      data-tied={tied || undefined}
      aria-pressed={!tied}
      data-hint={title}
      disabled={disabled || !onToggle}
      onClick={onToggle}
      className={cn(
        "relative inline-flex h-[18px] flex-none cursor-pointer items-center gap-1 self-center border-0 px-1.5 text-[9.5px] font-bold whitespace-nowrap disabled:cursor-default",
        "outline-none focus-visible:ring-1 focus-visible:ring-highlight",
        "[@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:inset-x-0 [@media(pointer:coarse)]:before:top-1/2 [@media(pointer:coarse)]:before:h-11 [@media(pointer:coarse)]:before:-translate-y-1/2 [@media(pointer:coarse)]:before:content-['']",
        className,
      )}
      style={tied
        ? { background: fg(10), color: fg(80) }
        : { background: "color-mix(in oklab, var(--warning) 25%, transparent)", color: "var(--warning)" }}
    >
      <ArrowLeftRight aria-hidden="true" className="size-3" strokeWidth={2} />
      {label}
    </button>
  )
}
