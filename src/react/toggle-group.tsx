"use client"

import * as React from "react"
import * as ToggleGroupPrimitive from "@radix-ui/react-toggle-group"
import { type VariantProps } from "class-variance-authority"

import { cn } from "./utils"
import { toggleVariants } from "./toggle"
import { contentFitClass, fitChildren, groupFitClass, type ContentFit, type GroupFit } from "./content-fit"

const ToggleGroupContext = React.createContext<
  VariantProps<typeof toggleVariants>
>({
  size: "default",
  variant: "default",
})

// Segmented look = the plantasia brand rail: a bordered track of
// active / ghost-inactive items with the corner-bracket hover (geometry in
// styles/effects.css, keyed off [data-slot="toggle-group-item"]). Two flavors:
//   default          — active item is FILLED (primary bg)
//   segmentedOutline — active item is OUTLINED (primary border + text)
// The `outline` variant stays the legacy border-merged style, untouched, so
// existing consumers (track forms) don't regress.
function isSegmentedVariant(variant: string | null | undefined) {
  const v = variant ?? "default"
  return v === "default" || v === "segmentedOutline"
}

// The "ring" variant (filter look) shares the brand item structure (corner
// brackets, muted-until-hover text) but is laid out as DETACHED outlined chips
// instead of a single bordered rail — see ToggleGroup root below and the
// [data-variant="ring"] block in styles/effects.css.
function isBrandItemVariant(variant: string | null | undefined) {
  return isSegmentedVariant(variant) || variant === "ring"
}

function ToggleGroup({
  className,
  variant,
  size,
  fit,
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> &
  VariantProps<typeof toggleVariants> & {
    /** What the group does when its items don't fit: `nowrap` (default), `wrap` or `scroll`. See `GroupFit`. */
    fit?: GroupFit
  }) {
  const segmented = isSegmentedVariant(variant)
  const ring = variant === "ring"

  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      data-variant={variant}
      data-size={size}
      className={cn(
        "group/toggle-group flex w-fit items-center rounded-md data-[variant=outline]:shadow-xs",
        // Segmented rail: inner padding + the inset corner-bracket geometry
        // (children inherit these custom properties). No container border on any
        // segmented variant — the active item's own fill/outline carries the framing.
        segmented &&
          "gap-0.5 p-0.5 [--btn-corner-offset:1px] [--btn-corner-size:9px]",
        // Ring (filter) layout: no enclosing rail — detached chips with a gap,
        // wrapping on overflow. Reuses the already-generated inset bracket vars.
        ring &&
          "flex-wrap gap-2 [--btn-corner-offset:1px] [--btn-corner-size:9px]",
        groupFitClass(fit),
        className
      )}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ variant, size }}>
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  )
}

const SEGMENTED_SIZE: Record<string, string> = {
  sm: "h-8 px-3 text-xs",
  default: "h-9 px-4 text-sm",
  lg: "h-10 px-6 text-sm",
}

function ToggleGroupItem({
  className,
  children,
  variant,
  size,
  fit,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item> &
  VariantProps<typeof toggleVariants> & {
    /** What the label does when it is wider than the room it has. Default `nowrap`. See `ContentFit`. */
    fit?: ContentFit
  }) {
  const context = React.useContext(ToggleGroupContext)
  const resolvedVariant = context.variant || variant
  const resolvedSize = context.size || size

  if (isBrandItemVariant(resolvedVariant)) {
    // Normalize before comparing: a consumer that omits `variant` leaves this
    // undefined (the group provides the raw prop through context), and the
    // brand default is "default" — without this the selected item would match
    // neither branch below and paint no active state at all.
    const brandVariant = resolvedVariant ?? "default"
    const outlined = brandVariant === "segmentedOutline"
    const filled = brandVariant === "default"
    // ring: neither filled nor plain-outlined — its rest hairline border + active
    // offset outline ring live in styles/effects.css, keyed off [data-variant="ring"].
    return (
      <ToggleGroupPrimitive.Item
        data-slot="toggle-group-item"
        data-variant={resolvedVariant}
        data-size={resolvedSize}
        className={cn(
          // Transparent border on every item keeps the box stable so the
          // outlined active state can paint a border without a 1px shift.
          "relative overflow-visible inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-transparent font-medium transition-all cursor-pointer outline-none",
          "disabled:pointer-events-none disabled:opacity-50",
          "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
          "focus-visible:ring-highlight/50 focus-visible:ring-[3px]",
          // Inactive text is muted (same as the hairline tabs); on hover it
          // un-mutes to full foreground and the brackets fade in — the
          // background never changes. Corners inherit currentColor, so they
          // always match the item's own text (active = its active text color).
          "text-[color:color-mix(in_oklch,var(--foreground)_38%,transparent)] data-[state=off]:hover:text-foreground",
          // Active treatment: outlined (border+text) vs filled (bg). `ring`
          // intentionally gets neither here — styles/effects.css owns its look.
          outlined && "data-[state=on]:border-primary data-[state=on]:text-primary",
          filled && "data-[state=on]:bg-primary data-[state=on]:text-primary-foreground",
          SEGMENTED_SIZE[resolvedSize ?? "default"],
          contentFitClass(fit, resolvedSize ?? "default"),
          className
        )}
        data-fit={fit}
        {...props}
      >
        {fitChildren(children, fit)}
        <span data-corner="tl" aria-hidden="true" />
        <span data-corner="tr" aria-hidden="true" />
        <span data-corner="bl" aria-hidden="true" />
        <span data-corner="br" aria-hidden="true" />
      </ToggleGroupPrimitive.Item>
    )
  }

  // Border-merged style (variant="outline"). Stays black/white (no brand
  // fill), but gains the brand polish: inactive text muted, and on hover the
  // text un-mutes + inset corner brackets fade in (currentColor) with no bg
  // change. Consumers that set their own text color (e.g. track forms) keep it
  // and still get the brackets.
  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      data-variant={resolvedVariant}
      data-size={resolvedSize}
      className={cn(
        toggleVariants({
          variant: resolvedVariant,
          size: resolvedSize,
        }),
        "relative overflow-visible min-w-0 flex-1 shrink-0 rounded-none shadow-none first:rounded-l-md last:rounded-r-md focus:z-10 focus-visible:z-10 data-[variant=outline]:border-l-0 data-[variant=outline]:first:border-l",
        "[--btn-corner-offset:1px] [--btn-corner-size:9px]",
        "text-[color:color-mix(in_oklch,var(--foreground)_38%,transparent)] data-[state=off]:hover:bg-transparent data-[state=off]:hover:text-foreground",
        contentFitClass(fit, resolvedSize ?? "default"),
        className
      )}
      data-fit={fit}
      {...props}
    >
      {fitChildren(children, fit)}
      <span data-corner="tl" aria-hidden="true" />
      <span data-corner="tr" aria-hidden="true" />
      <span data-corner="bl" aria-hidden="true" />
      <span data-corner="br" aria-hidden="true" />
    </ToggleGroupPrimitive.Item>
  )
}

export { ToggleGroup, ToggleGroupItem }
