"use client"

import * as React from "react"
import { X } from "lucide-react"

import { cn } from "../utils"
import { MODULE_ACCENT, moduleFg as fg } from "./module-tokens"

/** An own value's colour: the theme's warning amber, so it reads apart from the accent at a glance. */
const OWN = "var(--warning)"

export type SourceMarkProps = {
  /** Where the value comes from: the name of what it follows (a theme's name). */
  source: string
  /** The value is its own, not the source's: the mark turns amber and reads `ownLabel`. */
  own?: boolean
  /** The word an own value shows (default "own"). */
  ownLabel?: string
  /** Puts an own value back on its source: with it, the mark shows a × that calls it. */
  onReset?: () => void
  /** The ×'s accessible name and tooltip (default "Back to {source}"). */
  resetLabel?: string
  className?: string
  style?: React.CSSProperties
}

/**
 * Where a setting's value comes from, at the end of its row: a small square and the source's name in
 * the accent while the value follows it, or amber "own" with a × that goes back to it. For any value
 * that follows something unless set (a colour or a font that follows a theme).
 */
export function SourceMark({ source, own = false, ownLabel = "own", onReset, resetLabel, className, style }: SourceMarkProps) {
  const color = own ? OWN : MODULE_ACCENT
  const reset = resetLabel ?? `Back to ${source}`
  return (
    <span
      data-slot="source-mark"
      data-own={own || undefined}
      // Its own width up to half its row: "own" and short names stay whole, a long source name
      // truncates there, and it never widens the row.
      className={cn("inline-flex max-w-1/2 min-w-0 flex-none items-center gap-1 text-[9px] leading-none whitespace-nowrap", className)}
      style={{ color: own ? OWN : fg(45), ...style }}
    >
      <span aria-hidden="true" className="block size-[5px] flex-none" style={{ background: color }} />
      <span className="min-w-0 truncate">{own ? ownLabel : source}</span>
      {own && onReset && (
        <button
          type="button"
          data-slot="source-mark-reset"
          aria-label={reset}
          data-hint={reset}
          onClick={onReset}
          className="relative -my-1 flex size-4 flex-none cursor-pointer items-center justify-center border-0 bg-transparent p-0 hover:bg-[color-mix(in_oklab,var(--foreground)_10%,transparent)] focus-visible:outline-1 focus-visible:outline-current [@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:size-11 [@media(pointer:coarse)]:before:content-['']"
          style={{ color: OWN }}
        >
          <X aria-hidden="true" className="size-3" strokeWidth={2} />
        </button>
      )}
    </span>
  )
}
