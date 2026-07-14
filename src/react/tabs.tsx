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
        className={cn("flex flex-col", className)}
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
          ? "inline-flex items-center gap-0.5 rounded-md p-0.5 [--btn-corner-offset:1px] [--btn-corner-size:9px]"
          : "flex w-full items-end border-b border-[color:color-mix(in_oklch,var(--foreground)_12%,transparent)]",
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
          "focus-visible:ring-ring/50 focus-visible:ring-[3px]",
          // Inactive text muted (same as the hairline tabs); on hover it
          // un-mutes to full foreground and the brackets fade in — background
          // never changes. Corners inherit currentColor so they match the
          // item's own text (active = its active text color).
          "text-[color:color-mix(in_oklch,var(--foreground)_38%,transparent)] data-[state=inactive]:hover:text-foreground",
          "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground",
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
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
