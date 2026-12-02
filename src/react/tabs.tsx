"use client"

import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"

import { cn } from "./utils"

// Two tab looks share the same Radix semantics:
//   line       (default) — brand hairline underline that scales in on the
//                           active tab, with bottom corner legs anchoring it.
//   segmented  — a bordered rail of filled-active / ghost-inactive items with
//                the corner-bracket hover (matches ToggleGroup[segmented]).
// Used for boxed icon pickers that shouldn't read as an underline tab bar.
//
// Either look also stands vertical (`orientation="vertical"`, the Radix
// prop): the list becomes a column at the content's left, and the line look's
// hairline runs down the list's left edge instead of under it. Where the two
// don't fit side by side (a phone, a narrow panel) the content wraps under the
// list and both take the full width: the container decides, not a breakpoint.
type TabsVariant = "line" | "segmented"
const TabsVariantContext = React.createContext<TabsVariant>("line")

function Tabs({
  className,
  variant = "line",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root> & { variant?: TabsVariant }) {
  return (
    <TabsVariantContext.Provider value={variant}>
      <TabsPrimitive.Root
        data-slot="tabs"
        data-variant={variant}
        className={cn(
          "flex flex-col",
          "data-[orientation=vertical]:flex-row data-[orientation=vertical]:flex-wrap data-[orientation=vertical]:gap-x-8 data-[orientation=vertical]:gap-y-6",
          className
        )}
        {...props}
      />
    </TabsVariantContext.Provider>
  )
}

function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  const variant = React.useContext(TabsVariantContext)
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        variant === "segmented"
          ? // Vertical: a column of full-width items.
            "inline-flex items-center gap-0.5 rounded-md p-0.5 [--btn-corner-offset:1px] [--btn-corner-size:9px] data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch"
          : // Vertical: a column with the hairline down its left edge.
            "flex w-full items-end border-b border-[color:color-mix(in_oklch,var(--foreground)_12%,transparent)] data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch data-[orientation=vertical]:gap-0.5 data-[orientation=vertical]:border-b-0 data-[orientation=vertical]:border-l",
        // Vertical, either look: grows from 11rem beside the content, which wraps under it when
        // the two don't fit.
        "data-[orientation=vertical]:h-fit data-[orientation=vertical]:min-w-0 data-[orientation=vertical]:grow data-[orientation=vertical]:basis-44",
        className
      )}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  const variant = React.useContext(TabsVariantContext)

  if (variant === "segmented") {
    // Filled-active / ghost-inactive rail item with corner brackets. No
    // hairline. Geometry for the brackets lives in styles/effects.css ([data-corner]).
    return (
      <TabsPrimitive.Trigger
        data-slot="tabs-trigger"
        className={cn(
          "relative overflow-visible inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border border-transparent px-4 py-2 text-sm font-medium transition-all cursor-pointer outline-none disabled:pointer-events-none disabled:opacity-50",
          "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
          "focus-visible:ring-highlight/50 focus-visible:ring-[3px]",
          // Inactive text muted (same as the hairline tabs); on hover it
          // un-mutes to full foreground and the brackets fade in — background
          // never changes. Corners inherit currentColor so they match the
          // item's own text (active = its active text color).
          "text-[color:color-mix(in_oklch,var(--foreground)_38%,transparent)] data-[state=inactive]:hover:text-foreground",
          "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground",
          "data-[orientation=vertical]:min-h-11 data-[orientation=vertical]:justify-start data-[orientation=vertical]:whitespace-normal data-[orientation=vertical]:text-left",
          className
        )}
        {...props}
      >
        {children}
        <span data-corner="tl" aria-hidden="true" />
        <span data-corner="tr" aria-hidden="true" />
        <span data-corner="bl" aria-hidden="true" />
        <span data-corner="br" aria-hidden="true" />
      </TabsPrimitive.Trigger>
    )
  }

  // line (hairline) variant — see TabsVariantContext note.
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex items-center justify-center gap-2 whitespace-nowrap px-4 pb-2.5 text-[0.8125rem] font-normal leading-none outline-none transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50",
        "text-[color:color-mix(in_oklch,var(--foreground)_38%,transparent)] hover:text-foreground focus-visible:text-foreground",
        "data-[state=active]:text-foreground data-[state=active]:font-medium",
        // Hairline underline — overflows 4px each side, scales in when active.
        "after:pointer-events-none after:absolute after:-bottom-px after:-left-1 after:-right-1 after:origin-center after:scale-x-0 after:border-t after:border-primary after:transition-transform after:duration-300 after:content-[''] data-[state=active]:after:scale-x-100",
        // Vertical: a left-aligned row that may wrap, at least 44px tall to
        // touch; the hairline stands on the list's left edge, 4px past the row
        // at each end, and scales in from its middle. The legs turn with it
        // (effects.css).
        "data-[orientation=vertical]:min-h-11 data-[orientation=vertical]:justify-start data-[orientation=vertical]:whitespace-normal data-[orientation=vertical]:py-2.5 data-[orientation=vertical]:text-left data-[orientation=vertical]:text-sm data-[orientation=vertical]:leading-snug",
        "data-[orientation=vertical]:after:-top-1 data-[orientation=vertical]:after:-bottom-1 data-[orientation=vertical]:after:-left-px data-[orientation=vertical]:after:right-auto data-[orientation=vertical]:after:scale-x-100 data-[orientation=vertical]:after:scale-y-0 data-[orientation=vertical]:after:border-t-0 data-[orientation=vertical]:after:border-l data-[state=active]:data-[orientation=vertical]:after:scale-y-100",
        className
      )}
      {...props}
    >
      {children}
      <span data-tab-leg="bl" aria-hidden="true" />
      <span data-tab-leg="br" aria-hidden="true" />
    </TabsPrimitive.Trigger>
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn(
        // A panel is a Tab stop (Radix) unless the caller passes tabIndex -1: show where focus is.
        "flex-1 rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-highlight/50",
        // Vertical: takes what the list leaves, from 24rem; narrower, it wraps under the list.
        "data-[orientation=vertical]:min-w-0 data-[orientation=vertical]:grow-[999] data-[orientation=vertical]:basis-96",
        className
      )}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
