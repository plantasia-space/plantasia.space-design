"use client"

// Filter primitive — a multi-select segmented control. A filter is just a
// ToggleGroup pinned to Radix `type="multiple"` (so several options can be
// active at once) wearing the brand segmented look + corner-bracket hover. This
// formalizes the ad-hoc "row of Button[default]/Button[ghost] backed by a Set"
// pattern (e.g. xplorer search) into one named, standardized primitive.
//
//   <FilterGroup value={selected} onValueChange={setSelected}>
//     <FilterItem value="tracks" icon={<Music2 />}>Tracks</FilterItem>
//     <FilterItem value="worlds" icon={<Globe />}>Worlds</FilterItem>
//   </FilterGroup>
//
// The filter has its OWN variant names so the default really is named "default"
// (no confusing "a variant called default that isn't the default"):
//   default — detached outlined chips, faint-wash selected  (THE default look)
//   outline — outlined-active chips, no container border
// These map onto the shared ToggleGroup variants under the hood; ToggleGroup
// keeps its own names so button-groups / track-forms are unaffected. Selection
// is a string[] — multiple items stay on together (a filter, not a tab).

import * as React from "react"

import { cn } from "./utils"
import { ToggleGroup, ToggleGroupItem } from "./toggle-group"

type FilterVariant = "default" | "outline"

// filter name -> shared ToggleGroup variant
const TOGGLE_VARIANT: Record<FilterVariant, "ring" | "segmentedOutline"> = {
  default: "ring",
  outline: "segmentedOutline",
}

type FilterGroupProps = Omit<
  React.ComponentProps<typeof ToggleGroup>,
  "type" | "value" | "defaultValue" | "onValueChange" | "variant"
> & {
  /** Currently active filter values (controlled). */
  value?: string[]
  /** Initial active filter values (uncontrolled). */
  defaultValue?: string[]
  /** Fires with the full set of active values whenever selection changes. */
  onValueChange?: (value: string[]) => void
  /** default = detached outlined chips · outline = outlined-active, no container border */
  variant?: FilterVariant
}

function FilterGroup({ className, variant = "default", ...props }: FilterGroupProps) {
  return (
    <ToggleGroup
      type="multiple"
      variant={TOGGLE_VARIANT[variant]}
      data-slot="filter-group"
      // wrap so a long filter row reflows instead of overflowing its container — unless the caller
      // chose how it fits (`fit="scroll"` must stay on one row)
      className={cn(props.fit ? undefined : "flex-wrap", className)}
      {...props}
    />
  )
}

type FilterItemProps = React.ComponentProps<typeof ToggleGroupItem> & {
  /** Optional leading icon (e.g. <Music2 />). Sized by the group's svg rules. */
  icon?: React.ReactNode
}

function FilterItem({ className, icon, children, ...props }: FilterItemProps) {
  return (
    <ToggleGroupItem data-slot="filter-item" className={className} {...props}>
      {icon}
      {children}
    </ToggleGroupItem>
  )
}

export { FilterGroup, FilterItem }
