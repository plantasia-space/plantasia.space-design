"use client"

import * as React from "react"
import { ChevronDown } from "lucide-react"

import { cn } from "../utils"
import { MODULE_ACCENT, moduleFg as fg } from "./module-tokens"

export type ThemeLook = {
  /** The theme's three colours, in order: primary, secondary, accent C. Any CSS colour. */
  colors: readonly [string, string, string]
  /** Its title and body faces, as CSS font-family lists. */
  titleFont?: string
  bodyFont?: string
}

/** A theme's three colours as a strip of equal swatches, `height` px tall (for a tile, or a menu row). */
export function ThemeSwatches({ colors, height = 9, className, style }: { colors: ThemeLook["colors"]; height?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <span data-slot="theme-swatches" aria-hidden="true" className={cn("flex gap-[3px]", className)} style={style}>
      {colors.map((color, i) => (
        <i key={i} className="block flex-1" style={{ height, background: color }} />
      ))}
    </span>
  )
}

export type ThemeTileProps = ThemeLook & {
  /** The theme's name. */
  name: string
  /** Picked (or, as a menu's trigger, the one in use): the accent frame. Default true. */
  selected?: boolean
} & Omit<React.ComponentProps<"button">, "children" | "name">

/**
 * A theme at a glance, as a button: its three colours, "Aa" in its title face and in its body face,
 * and its name with a chevron. What it sets is everything that follows it (fonts and colours), so a
 * host shows it before those rows. A plain button, so a menu trigger (`DropdownMenuTrigger asChild`)
 * can wrap it to open the host's list of themes.
 */
export const ThemeTile = React.forwardRef<HTMLButtonElement, ThemeTileProps>(function ThemeTile(
  { name, colors, titleFont, bodyFont, selected = true, className, style, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      data-slot="theme-tile"
      data-selected={selected || undefined}
      disabled={disabled}
      aria-label={rest["aria-label"] ?? `Theme: ${name}`}
      className={cn(
        "box-border flex h-[70px] w-[104px] flex-none cursor-pointer flex-col justify-between border-[1.5px] bg-background px-[7px] py-1.5 text-left font-sans text-foreground disabled:cursor-default disabled:opacity-45",
        "outline-none focus-visible:ring-[3px] focus-visible:ring-highlight/50",
        className,
      )}
      style={{ borderColor: selected ? MODULE_ACCENT : fg(22), ...style }}
      {...rest}
    >
      <ThemeSwatches colors={colors} className="w-full" />
      <span className="flex items-baseline leading-none whitespace-nowrap">
        <span className="text-[20px]" style={titleFont ? { fontFamily: titleFont } : undefined}>Aa</span>
        <span className="ml-1 text-[13px]" style={{ color: fg(70), ...(bodyFont ? { fontFamily: bodyFont } : {}) }}>Aa</span>
      </span>
      <span className="flex w-full items-center justify-between gap-1 text-[10.5px] leading-none font-bold">
        <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{name}</span>
        <ChevronDown aria-hidden="true" className="size-3 flex-none" style={{ color: fg(50) }} />
      </span>
    </button>
  )
})
