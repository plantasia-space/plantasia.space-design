"use client"

import { Portal } from "@radix-ui/react-portal"
import * as React from "react"

import { cn } from "./utils"

/**
 * Header content slots — let any page render arbitrary content (a title, a
 * ButtonGroup, anything) INSIDE the app header, present from first paint.
 *
 * Unlike a scroll-driven sticky element, the slot content genuinely lives in
 * the header, so it needs no scroll to rise into the band and no
 * background/pointer-events trick to clear the header controls.
 *
 * Anatomy:
 * - `<HeaderSlotProvider>` wraps the header + page tree (mounted once by the
 *   app so both `HeaderShell` and the page can reach it).
 * - `HeaderShell` renders a `<HeaderSlotTarget />` per region internally; each
 *   registers a header node (a no-op when no provider is present).
 * - A page renders `<HeaderSlot>{node}</HeaderSlot>`; `node` is portalled into
 *   that region's target so it paints in the header.
 *
 * Three regions:
 * - `center` (the default) — the flexible band between the corner clusters.
 *   Content centres in it; the common case is a page title.
 * - `end` — inside the header's TRAILING cluster, alongside the app's own
 *   header actions. A page action belongs here when it should read as one of
 *   those actions (sitting next to the overflow menu) rather than as page
 *   content. Putting it at the right edge of `center` instead leaves it in a
 *   different column, visibly adrift from the buttons it belongs with.
 * - `below` — a full-width row UNDER the header's control row, inside the same
 *   sticky element. For a page bar that must stay pinned right under the
 *   header (tabs, a search row). A separate sticky bar next to the header is
 *   two scroll layers, and on a busy page (iOS above all) they land on
 *   different sub-pixel positions frame to frame, so the bar visibly jitters
 *   against the header. Inside the header they move as one.
 */

type HeaderSlotRegion = "center" | "end" | "below"

type HeaderSlotTargets = Record<HeaderSlotRegion, HTMLElement | null>

const HeaderSlotTargetsContext = React.createContext<HeaderSlotTargets>({
  center: null,
  end: null,
  below: null,
})
const HeaderSlotRegisterContext = React.createContext<
  ((region: HeaderSlotRegion, el: HTMLElement | null) => void) | null
>(null)

/**
 * Owns the slot target nodes. Must wrap both the header and the page content
 * so the header can expose the targets and pages can fill them.
 */
function HeaderSlotProvider({ children }: { children: React.ReactNode }) {
  const [targets, setTargets] = React.useState<HeaderSlotTargets>({
    center: null,
    end: null,
    below: null,
  })
  const register = React.useCallback(
    (region: HeaderSlotRegion, el: HTMLElement | null) => {
      setTargets((prev) => (prev[region] === el ? prev : { ...prev, [region]: el }))
    },
    []
  )
  return (
    <HeaderSlotRegisterContext.Provider value={register}>
      <HeaderSlotTargetsContext.Provider value={targets}>
        {children}
      </HeaderSlotTargetsContext.Provider>
    </HeaderSlotRegisterContext.Provider>
  )
}

/**
 * Rendered internally by `HeaderShell`, once per region.
 *
 * `center` paints a centered, full-width band over the header's flexible
 * CENTER column, between the left and right control clusters. Because it's a
 * real grid column (not an overlay), its content can never overlap the corner
 * controls, and no pointer-events juggling is needed. `w-full min-w-0` lets
 * content either center (a title) or fill the space (a search bar, tabs).
 *
 * `end` is a `display: contents` anchor inside the trailing cluster: it
 * generates no box of its own, so page content becomes a direct flex child of
 * that cluster and is spaced by the cluster's own rule, exactly like the app's
 * buttons. That is also why an unfilled `end` costs nothing — an empty box
 * would still take a slot in `space-x-*` and open a gap next to the last
 * button on every page that never fills it.
 *
 * Renders nothing unless a `HeaderSlotProvider` is present, so a bare
 * `HeaderShell` behaves exactly as before.
 */
function HeaderSlotTarget({
  region = "center",
  className,
}: {
  region?: HeaderSlotRegion
  className?: string
}) {
  const register = React.useContext(HeaderSlotRegisterContext)
  const ref = React.useCallback(
    (el: HTMLElement | null) => register?.(region, el),
    [register, region]
  )
  if (!register) return null
  return (
    <div
      ref={ref}
      data-slot={`header-slot-target-${region}`}
      className={cn(
        region === "center"
          ? "flex w-full min-w-0 items-center justify-center"
          : region === "below"
            ? // A block row that collapses to nothing while empty, so pages that never
              // fill it keep the header exactly as tall as before.
              "w-full min-w-0 empty:hidden"
            : "contents",
        className
      )}
    />
  )
}

/**
 * Rendered by a page to fill a header slot. Renders nothing until that
 * region's target is mounted (e.g. before the header hydrates, or if no
 * provider is present), then portals `children` into it.
 */
function HeaderSlot({
  children,
  region = "center",
}: {
  children: React.ReactNode
  region?: HeaderSlotRegion
}) {
  const targets = React.useContext(HeaderSlotTargetsContext)
  const target = targets[region]
  if (!target) return null
  // `display: contents` keeps Radix's portal wrapper out of the layout so the
  // slot content participates directly in the target's flexbox (truncation,
  // centering) as if it were a direct child.
  return (
    <Portal container={target} className="contents">
      {children}
    </Portal>
  )
}

export { HeaderSlot, HeaderSlotProvider, HeaderSlotTarget }
export type { HeaderSlotRegion }
