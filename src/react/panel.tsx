"use client"

import * as React from "react"
import * as CollapsiblePrimitive from "@radix-ui/react-collapsible"
import { ChevronDown } from "lucide-react"

import { cn } from "./utils"
import { CollapsibleContent } from "./collapsible"

/**
 * Panel — a token-styled surface container with a titled header (title + actions slot + optional
 * collapse chevron) over a body. Ported from the EW studio `panel.js`.
 *
 * Drag-to-move (`makePanelDraggable` in EW) is intentionally NOT ported here: it depends on an
 * EW util and has no headless equivalent. Position/drag is a consumer concern; the `draggable`
 * prop is reserved for a later hook-based addition.
 */
export interface PanelProps {
  title?: React.ReactNode
  collapsible?: boolean
  defaultCollapsed?: boolean
  collapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  /** Right-aligned header actions slot. */
  actions?: React.ReactNode
  /** Surface treatment: "solid" (opaque, default) | "frosted" (~heavy blur) |
   *  "glass" (light see-through) | "clear" (most transparent). Non-solid use the --surface-*
   *  tokens + backdrop blur. */
  surface?: "solid" | "frosted" | "glass" | "clear"
  children?: React.ReactNode
  className?: string
}

/** Panel surface → background utility (see .surface-* in styles/effects.css). */
const PANEL_SURFACE_CLASS: Record<NonNullable<PanelProps["surface"]>, string> = {
  solid: "bg-card",
  frosted: "surface-frosted",
  glass: "surface-glass",
  clear: "surface-clear",
}

export function Panel({
  title,
  collapsible = false,
  defaultCollapsed = false,
  collapsed,
  onCollapsedChange,
  actions,
  surface = "solid",
  children,
  className,
}: PanelProps) {
  // Collapsible state is expressed as "open" (= not collapsed) for Radix.
  const open = collapsed === undefined ? undefined : !collapsed
  const handleOpenChange = onCollapsedChange
    ? (next: boolean) => onCollapsedChange(!next)
    : undefined

  return (
    <CollapsiblePrimitive.Root
      data-slot="panel"
      defaultOpen={collapsed === undefined ? !defaultCollapsed : undefined}
      open={open}
      onOpenChange={handleOpenChange}
      disabled={!collapsible}
      className={cn(
        "text-card-foreground flex flex-col overflow-hidden rounded-xl border shadow-sm",
        PANEL_SURFACE_CLASS[surface],
        className
      )}
    >
      <div
        data-slot="panel-header"
        className="flex items-center gap-2 border-b px-3 py-2"
      >
        {title != null && (
          <h2 data-slot="panel-title" className="flex-1 text-xs font-semibold leading-none">
            {title}
          </h2>
        )}
        {actions && <div data-slot="panel-actions" className="flex items-center gap-1">{actions}</div>}
        {collapsible && (
          <CollapsiblePrimitive.CollapsibleTrigger
            data-slot="panel-collapse"
            aria-label="Toggle panel"
            className="group/panel inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-highlight/50 focus-visible:ring-[3px]"
          >
            <ChevronDown
              aria-hidden
              className="size-4 transition-transform duration-200 group-data-[state=closed]/panel:-rotate-90"
            />
          </CollapsiblePrimitive.CollapsibleTrigger>
        )}
      </div>
      <CollapsibleContent data-slot="panel-body">
        <div className="px-3 py-2">{children}</div>
      </CollapsibleContent>
    </CollapsiblePrimitive.Root>
  )
}
