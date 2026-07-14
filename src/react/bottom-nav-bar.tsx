"use client"

import * as React from "react"
import { Portal as RadixPortal } from "@radix-ui/react-portal"

import { cn } from "./utils"
import { Button } from "./button"

/**
 * Orientation context so items can adapt without prop-drilling.
 */
const BottomNavBarContext = React.createContext<{ orientation: "bottom" | "rail" }>({
  orientation: "bottom",
})

function useBottomNavBar() {
  return React.useContext(BottomNavBarContext)
}

/**
 * BottomNavBar — presentational mobile navigation shell.
 *
 * Two orientations, matching the platform's responsive nav behavior:
 *  - "bottom" (portrait): fixed bottom bar, items spread evenly, glass surface
 *  - "rail" (landscape): fixed left rail (w-16), items distributed over the
 *    full height, solid surface
 *
 * The shell is data-free by design: the app provides the items (as
 * BottomNavBarItem children, optionally wrapped in its own DropdownMenu /
 * link components), the active state, the orientation (from its own viewport
 * store) and any visibility gating via className. The bar's height comes from
 * `--nav-mobile-bar-height` (fallback 4rem) so apps can theme it.
 *
 * ## Stacking
 * The bottom bar is `position: fixed`, but `fixed` is contained by the nearest
 * positioned/transformed/filtered ancestor — so an app that renders the bar
 * inside its OWN fixed/z-indexed shell traps the bar in that stacking context.
 * The lib bottom Drawer/Sheet portal to `<body>` at `z-50`, so a trapped bar
 * can never sit above them no matter what z it sets locally. Pass `portal` to
 * render the bar at `<body>` level and elevate it above the drawer: the bar
 * stays painted on top while a bottom sheet (docked with `<DrawerContent
 * aboveBar>` / `<SheetContent aboveBar>`) slides DOWN behind it on close. The
 * elevated z reads `--nav-mobile-bar-z` (default 51 = just above the lib
 * drawer's z-50); set it higher/lower to coexist with an app's own modal
 * (e.g. a fullscreen overlay the bar should sit UNDER stays at a higher z).
 * This is the library-owned version of what each consumer used to hand-roll.
 *
 * @param {Object} props - Component props
 * @param {"bottom" | "rail"} [props.orientation="bottom"] - Bar placement mode
 * @param {"glass" | "clear" | "solid"} [props.surface] - Surface treatment; defaults to
 * "glass" for the bottom bar and "solid" for the rail (current brand usage). "clear" is the
 * most transparent (--surface-clear) — for a bar that floats over a live scene.
 * @param {string} [props.topOffset="0px"] - Rail-only top inset (e.g. a desktop
 * shell titlebar height); accepts any CSS length, including var() expressions
 * @param {boolean} [props.overlay=false] - Render a transparent tap-away layer
 * behind the bar (used while a hosted dropdown is open on touch devices)
 * @param {Function} [props.onOverlayClick] - Called when the overlay is tapped
 * @param {boolean} [props.portal=false] - Render the bar at `<body>` level so it
 * escapes the consumer's stacking context, and elevate it above the bottom
 * Drawer/Sheet (`--nav-mobile-bar-z`, default 51). For the bottom bar only.
 * @param {string} [props.className] - Additional classes for the outer wrapper
 * @returns {JSX.Element} The bottom navigation shell
 */
function BottomNavBar({
  orientation = "bottom",
  surface,
  topOffset = "0px",
  overlay = false,
  onOverlayClick,
  portal = false,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  orientation?: "bottom" | "rail"
  surface?: "glass" | "clear" | "solid"
  topOffset?: string
  overlay?: boolean
  onOverlayClick?: () => void
  portal?: boolean
}) {
  const isRail = orientation === "rail"
  const resolvedSurface = surface ?? (isRail ? "solid" : "glass")
  const surfaceClass =
    // `glass` uses the shared `.surface-chrome` (bg-background/88 + backdrop-blur-md)
    // so the nav bar matches the site header and mini player — one translucent app
    // chrome material. Was the heavier, near-opaque `bg-blur-bg`.
    resolvedSurface === "glass" ? "surface-chrome"
      : resolvedSurface === "clear" ? "surface-clear"
      : "bg-background"
  const contextValue = React.useMemo(() => ({ orientation }), [orientation])

  const tree = (
    <BottomNavBarContext.Provider value={contextValue}>
      <div
        data-slot="bottom-nav-bar"
        data-orientation={orientation}
        className={cn(
          isRail && "fixed bottom-0 left-0 z-50 flex w-16 flex-col text-foreground",
          isRail && surfaceClass,
          className
        )}
        style={isRail ? { top: topOffset, ...style } : style}
        {...props}
      >
        {/* Tap-away layer for dropdowns hosted in the bar */}
        {overlay && (
          <div
            data-slot="bottom-nav-bar-overlay"
            className="fixed inset-0 z-40 bg-transparent"
            style={{ touchAction: "none" }}
            onClick={onOverlayClick}
          />
        )}
        <div
          data-slot="bottom-nav-bar-surface"
          className={
            isRail
              ? "flex h-full flex-col items-center justify-between"
              : cn(
                  // `text-foreground` so the bar owns its text colour (like DrawerContent /
                  // SheetContent) — a `portal` bar mounts on <body>, OUTSIDE the consumer's shell, so
                  // it can't inherit the app's foreground; without this its ghost items render in the
                  // ambient (often invisible) colour. Matches the bg-* surface it pairs with.
                  "fixed bottom-0 left-0 right-0 text-foreground",
                  // Non-portalled bars keep their z-50 layer (the legacy in-flow
                  // behavior). Portalled bars sit ABOVE the bottom Drawer/Sheet
                  // (z-50) so the bar stays painted on top and the sheet slides
                  // DOWN behind it on close; below a consumer's own higher modal.
                  // Themeable via --nav-mobile-bar-z (default 51).
                  // `pointer-events-auto`: a MODAL Vaul Drawer/Sheet sets <body> to
                  // `pointer-events: none` while open. A portalled bar mounts on <body>,
                  // so it inherits that and goes inert — a tap on a bar button only
                  // triggers the drawer's outside-dismiss, never the button, so switching
                  // from one open sheet to another takes two taps. Re-enable pointer events
                  // on the bar so a single tap always lands (the drawer still dismisses).
                  portal ? "z-[var(--nav-mobile-bar-z,51)] pointer-events-auto" : "z-50",
                  surfaceClass
                )
          }
          style={
            isRail
              ? // No explicit height: the outer wrapper is top/bottom-anchored,
                // so h-full is already exact (and stays correct inside
                // transformed containing blocks, unlike a 100svh calc).
                undefined
              : {
                  height: "var(--nav-mobile-bar-height, 4rem)",
                  minHeight: "var(--nav-mobile-bar-height, 4rem)",
                }
          }
        >
          <nav
            data-slot="bottom-nav-bar-nav"
            className={
              isRail
                ? "flex w-full flex-1 flex-col items-center"
                : "flex h-full items-center justify-around py-2"
            }
          >
            {children}
          </nav>
        </div>
      </div>
    </BottomNavBarContext.Provider>
  )

  // Portalled: mount the bar as a <body> sibling of the lib Drawer/Sheet so
  // their z-indices compete directly (RadixPortal targets document.body and is
  // SSR-safe — it renders nothing until mounted). Non-portalled: render in place.
  if (portal) return <RadixPortal>{tree}</RadixPortal>
  return tree
}

/**
 * BottomNavBarItem — one slot in the bar.
 *
 * Renders the standard item anatomy (centered column, 20px icon, 10px label)
 * as a ghost Button. In rail orientation items flex to share the full height
 * evenly. Forwards all button props, so it works directly as an asChild
 * trigger for app-composed dropdowns, or wraps custom content (e.g. an
 * avatar) via children.
 *
 * With `asChild`, `children` must be a single element (typically an `<a>` or a
 * router link) and the item anatomy is rendered *inside* it — so a bar item can
 * be a real link that supports Cmd/Ctrl+Click, middle-click and the browser
 * context menu. The slotted element keeps its own children, which stay in the
 * same slot custom content occupies otherwise (between icon and label).
 *
 * @param {Object} props - Component props
 * @param {boolean} [props.asChild] - Render as the single child element
 * @param {React.ComponentType} [props.icon] - Icon component, rendered at 20px
 * @param {React.ReactNode} [props.label] - Small text label under the icon
 * @param {React.ReactNode} [props.children] - Custom leading content (e.g. an
 * avatar), rendered between the icon slot and the label. With `asChild`, the
 * single element to render as.
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The bar item button
 */
function BottomNavBarItem({
  asChild = false,
  icon: Icon,
  label,
  className,
  children,
  ...props
}: React.ComponentProps<typeof Button> & {
  icon?: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  label?: React.ReactNode
}) {
  const { orientation } = useBottomNavBar()

  // Button slots a *single* child, so with asChild the anatomy has to move inside
  // the slotted element rather than sit beside it.
  const slotted = asChild && React.isValidElement(children)
  const anatomy = (nested?: React.ReactNode) => (
    <>
      {Icon && <Icon className="mb-1 size-5" />}
      {nested}
      {label != null && <span className="text-[10px]">{label}</span>}
    </>
  )

  const child = children as React.ReactElement<{ children?: React.ReactNode }>

  return (
    <Button
      data-slot="bottom-nav-bar-item"
      variant="ghost"
      asChild={slotted}
      className={cn(
        "flex w-12 flex-col items-center justify-center gap-0",
        orientation === "bottom" ? "h-12" : "h-auto min-h-0 flex-1",
        className
      )}
      {...props}
    >
      {slotted
        ? React.cloneElement(child, undefined, anatomy(child.props.children))
        : anatomy(children)}
    </Button>
  )
}

export { BottomNavBar, BottomNavBarItem, useBottomNavBar }
