"use client"

import * as React from "react"

import { HeaderSlotTarget } from "./header-slot"
import { cn } from "./utils"

/**
 * HeaderShell — standardized site header layout.
 *
 * A sticky full-width header with the platform's three-column anatomy:
 * leading actions on the left, brand centered, trailing actions on the
 * right. The app fills the slots with its own routing/i18n/user-aware
 * content; the shell owns position, height and surface treatment.
 *
 * The row height comes from `--header-height` (fallback 4rem).
 *
 * A page can also fill a flexible centre column (a title, actions, a search
 * bar, anything) via `<HeaderSlot>` when the app wraps the header + page tree
 * in `<HeaderSlotProvider>`. HeaderShell renders the slot target internally;
 * with no provider it's a no-op, so bare consumers are unaffected.
 *
 * NOTE on glass: the `glass` surface is the shared `.surface-chrome` class
 * (bg-background/88 + backdrop-blur-md, in effects.css). BottomNavBar's glass
 * and the root mini player use the same class, so all app chrome reads as one
 * translucent material.
 *
 * @param {Object} props - Component props
 * @param {"glass" | "solid"} [props.surface="glass"] - Surface treatment
 * @param {string} [props.topOffset="0px"] - Sticky top inset (e.g. a desktop
 * shell titlebar height); accepts any CSS length, including var() expressions
 * @param {React.ReactNode} [props.left] - Leading slot (left-aligned actions)
 * @param {React.ReactNode} [props.brand] - Brand slot (centered; logo + home link)
 * @param {React.ReactNode} [props.right] - Trailing slot (right-aligned actions)
 * @param {React.ReactNode} [props.children] - Optional extra rows rendered
 * below the main grid (the header is a column flexbox)
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The header shell
 */
function HeaderShell({
  surface = "glass",
  topOffset = "0px",
  left,
  brand,
  right,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"header"> & {
  surface?: "glass" | "solid"
  topOffset?: string
  left?: React.ReactNode
  brand?: React.ReactNode
  right?: React.ReactNode
}) {
  return (
    <header
      data-slot="header-shell"
      className={cn(
        "sticky z-50 flex w-full flex-col text-foreground",
        // `surface-chrome` is this exact treatment (bg-background/88 + backdrop-blur-md)
        // promoted to a shared class so the header, BottomNavBar, and the root mini
        // player read as one translucent material. No visual change here.
        surface === "glass" ? "surface-chrome" : "bg-background",
        className
      )}
      style={{ top: topOffset, ...style }}
      {...props}
    >
      <div
        data-slot="header-shell-grid"
        className="grid h-[var(--header-height,4rem)] w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-4"
      >
        <div data-slot="header-shell-left" className="flex items-center space-x-2">
          {left}
        </div>
        {/* Flexible center column: hosts the optional brand and the header slot.
            Left/right hug their content (auto), so slot content fills only the
            space BETWEEN the corner clusters and can never overlap them. */}
        <div
          data-slot="header-shell-center"
          className="flex min-w-0 items-center justify-center gap-2"
        >
          {brand}
          {/* A no-op unless a HeaderSlotProvider wraps the header, so bare
              consumers are unaffected. */}
          <HeaderSlotTarget />
        </div>
        <div data-slot="header-shell-right" className="flex items-center justify-end space-x-2">
          {right}
        </div>
      </div>
      {children}
    </header>
  )
}

export { HeaderShell }
