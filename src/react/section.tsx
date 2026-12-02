"use client"

import * as React from "react"
import * as CollapsiblePrimitive from "@radix-ui/react-collapsible"
import { ChevronRight } from "lucide-react"

import { cn } from "./utils"
import { CollapsibleContent } from "./collapsible"

/**
 * Section — a collapsible titled group with a left chevron. Ported from the EW studio
 * `section.js`; the canonical unit the inspectors are assembled from. Backed by Radix
 * Collapsible. Uncontrolled by default (`defaultOpen`); pass `open`/`onOpenChange` to control.
 */
export interface SectionProps {
  title: React.ReactNode
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children?: React.ReactNode
  className?: string
}

export function Section({
  title,
  defaultOpen = true,
  open,
  onOpenChange,
  children,
  className,
}: SectionProps) {
  return (
    <CollapsiblePrimitive.Root
      data-slot="section"
      defaultOpen={open === undefined ? defaultOpen : undefined}
      open={open}
      onOpenChange={onOpenChange}
      className={cn("group/section border-b border-border", className)}
    >
      <CollapsiblePrimitive.CollapsibleTrigger
        data-slot="section-header"
        className="flex w-full items-center gap-2 py-2 text-left text-sm font-semibold text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-highlight/50 focus-visible:ring-[3px]"
      >
        <ChevronRight
          aria-hidden
          className="size-3.5 shrink-0 transition-transform duration-200 group-data-[state=open]/section:rotate-90"
        />
        <span data-slot="section-title">{title}</span>
      </CollapsiblePrimitive.CollapsibleTrigger>
      <CollapsibleContent data-slot="section-body">
        <div className="flex flex-col gap-2 pt-1 pb-3">{children}</div>
      </CollapsibleContent>
    </CollapsiblePrimitive.Root>
  )
}
