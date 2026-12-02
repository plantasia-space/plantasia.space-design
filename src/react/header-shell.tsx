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
 * Icon size is the shell's too: `--header-icon-size` (20px on phones, 24px from `md` up, as the
 * root header draws them). Every icon button (`<Button size="icon">`) in the header sizes an icon
 * that has no size class of its own — an svg or a library `<Icon>` — to it, through the button's
 * `--button-icon-size` (16px outside a header). A size class at the call site still wins.
 *
 * A page can also fill a flexible centre column (a title, actions, a search
 * bar, anything) via `<HeaderSlot>`, or add a trailing action beside the app's
 * own via `<HeaderSlot region="end">`, when the app wraps the header + page
 * tree in `<HeaderSlotProvider>`. HeaderShell renders the slot targets
 * internally; with no provider they're a no-op, so bare consumers are
 * unaffected.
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
        "[--header-icon-size:1.25rem] md:[--header-icon-size:1.5rem]",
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
        // Side columns are `minmax(max-content, 1fr)`: never narrower than the
        // controls they hold (so a wide centre — a search bar, a long title —
        // can never squeeze or clip them), but otherwise sharing the leftover
        // space EQUALLY. Equal sides are what keeps centre content centred on
        // the header rather than on whatever the clusters happen to leave over,
        // which is what used to drag a title off-centre whenever one side
        // gained a button. The centre is `minmax(0, auto)` so it still shrinks
        // and truncates instead of overflowing the row.
        className="grid h-[var(--header-height,4rem)] w-full grid-cols-[minmax(max-content,1fr)_minmax(0,auto)_minmax(max-content,1fr)] items-center gap-2 px-4"
      >
        <div data-slot="header-shell-left" className="flex items-center space-x-2">
          {left}
        </div>
        {/* Centre column: hosts the optional brand and the header slot. The
            side columns never shrink below their controls, so slot content
            fills only the space BETWEEN the corner clusters and can never
            overlap them. */}
        <div
          data-slot="header-shell-center"
          className="flex min-w-0 items-center justify-center gap-2"
        >
          {brand}
          {/* A no-op unless a HeaderSlotProvider wraps the header, so bare
              consumers are unaffected. */}
          <HeaderSlotTarget />
        </div>
        {/* `gap-2`, not `space-x-2`: the end slot is a `display: contents`
            anchor, so slot content is a real flex ITEM here but not a direct
            element child. A flex gap spaces it like every other button; the
            `> * + *` margins of space-x-* would skip it entirely and leave it
            flush against its neighbour. Same 8px for existing children. */}
        <div data-slot="header-shell-right" className="flex items-center justify-end gap-2">
          {/* Page-supplied trailing actions sit BEFORE the app's own, so a page
              action (e.g. a save indicator) reads as the first of the trailing
              cluster rather than displacing the overflow menu from the corner. */}
          <HeaderSlotTarget region="end" />
          {right}
        </div>
      </div>
      {/* Page bar pinned under the control row (tabs, search). Part of THIS sticky
          element, so it never drifts against the header while scrolling. */}
      <HeaderSlotTarget region="below" />
      {children}
    </header>
  )
}

export { HeaderShell }
