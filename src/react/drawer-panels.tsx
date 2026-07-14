"use client"

import * as React from "react"

import { cn } from "./utils"

/**
 * A horizontal panel switcher for a bounded surface (e.g. a bottom `Drawer` with a persistent nav bar).
 *
 * Every panel is mounted and stacked in ONE grid cell, so the switcher's height auto-sizes to the
 * TALLEST panel and then stays constant no matter which panel is active. That constant height is the
 * point: a bottom drawer that switches sections this way never changes height, so anything sized against
 * it — a canvas reflowed into the space above it, say — doesn't grow/shrink on every switch. Changing
 * `active` slides the panels horizontally (the outgoing one leaves to one side, the incoming arrives from
 * the other) instead of resizing the surface.
 *
 * Give it a flex height context (e.g. `flex-auto min-h-0` inside a capped flex-column drawer): the row
 * sizes to the tallest panel, and when that exceeds the surface the switcher scrolls vertically in place
 * — the drawer height stays put, only the content scrolls.
 */
export interface DrawerPanelsProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The `value` of the `DrawerPanel` to show. */
  active: string
  /** `DrawerPanel` children, each with a unique `value`. Declaration order sets slide direction. */
  children: React.ReactNode
}

function DrawerPanels({ active, className, style, children, ...props }: DrawerPanelsProps) {
  const panels = React.Children.toArray(children).filter(
    React.isValidElement,
  ) as React.ReactElement<DrawerPanelProps>[]
  const order = panels.map((p) => p.props.value)
  const activeIndex = Math.max(0, order.indexOf(active))
  return (
    <div
      data-slot="drawer-panels"
      // overflow-x hidden clips the sliding panels; overflow-y auto lets the stack (whose row height is
      // the tallest panel) scroll when it can't fit the surface, so the drawer height never changes.
      className={cn("grid min-h-0 overflow-x-hidden overflow-y-auto", className)}
      // One column the width of the container (minmax(0,1fr), never max-content, so a wide panel can't
      // widen the drawer) and one auto row the height of the tallest panel — every panel is placed in
      // this single cell (grid-area 1/1) and offset with translateX.
      style={{ gridTemplateColumns: "minmax(0, 1fr)", ...style }}
      {...props}
    >
      {panels.map((panel, i) => {
        const current = i === activeIndex
        return React.cloneElement(panel, {
          key: panel.props.value,
          // Offscreen panels stay laid out (so the row keeps the tallest-panel height) and slide
          // visibly, but are taken out of the tab order + pointer flow until active.
          inert: current ? undefined : true,
          "aria-hidden": current ? undefined : true,
          style: {
            gridArea: "1 / 1",
            transform: `translateX(${(i - activeIndex) * 100}%)`,
            transition: "transform 300ms ease",
            ...panel.props.style,
          },
        })
      })}
    </div>
  )
}

export interface DrawerPanelProps extends React.ComponentProps<"div"> {
  /** Stable identifier matched against `DrawerPanels`' `active`. */
  value: string
}

function DrawerPanel({ value, className, ...props }: DrawerPanelProps) {
  return (
    <div
      data-slot="drawer-panel"
      data-value={value}
      // `min-w-0` so a panel fills exactly one column and can't widen the track; vertical scrolling is
      // owned by the parent `DrawerPanels` so every panel scrolls against the same constant height.
      className={cn("min-w-0", className)}
      {...props}
    />
  )
}

export { DrawerPanels, DrawerPanel }
