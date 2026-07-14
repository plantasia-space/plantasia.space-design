"use client"

import { Portal } from "@radix-ui/react-portal"
import * as React from "react"

import { cn } from "./utils"

/**
 * Header content slot — lets any page render arbitrary content (a title, a
 * ButtonGroup, anything) INSIDE the app header, present from first paint.
 *
 * Unlike a scroll-driven sticky element, the slot content genuinely lives in
 * the header, so it needs no scroll to rise into the band and no
 * background/pointer-events trick to clear the header controls.
 *
 * Anatomy:
 * - `<HeaderSlotProvider>` wraps the header + page tree (mounted once by the
 *   app so both `HeaderShell` and the page can reach it).
 * - `HeaderShell` renders `<HeaderSlotTarget />` internally; it registers the
 *   header's centered content node (a no-op when no provider is present).
 * - A page renders `<HeaderSlot>{node}</HeaderSlot>`; `node` is portalled into
 *   that target so it paints in the header band.
 *
 * The slot doesn't know or care whether it holds text or buttons — "title" is
 * only the common case. Single center slot for now; named regions
 * (start / center / end) are an easy extension if a title and a right-aligned
 * action ever need to coexist.
 */

const HeaderSlotTargetContext = React.createContext<HTMLElement | null>(null)
const HeaderSlotRegisterContext = React.createContext<
  ((el: HTMLElement | null) => void) | null
>(null)

/**
 * Owns the single slot target node. Must wrap both the header and the page
 * content so the header can expose the target and pages can fill it.
 */
function HeaderSlotProvider({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = React.useState<HTMLElement | null>(null)
  return (
    <HeaderSlotRegisterContext.Provider value={setTarget}>
      <HeaderSlotTargetContext.Provider value={target}>
        {children}
      </HeaderSlotTargetContext.Provider>
    </HeaderSlotRegisterContext.Provider>
  )
}

/**
 * Rendered internally by `HeaderShell`. Paints a centered, full-width band over
 * the header's flexible CENTER column, between the left and right control
 * clusters. Because it's a real grid column (not an overlay), its content can
 * never overlap the corner controls, and no pointer-events juggling is needed.
 * `w-full min-w-0` lets content either center (a title) or fill the space (a
 * search bar / a row of tabs). Renders nothing unless a `HeaderSlotProvider` is
 * present, so a bare `HeaderShell` behaves exactly as before.
 */
function HeaderSlotTarget({ className }: { className?: string }) {
  const register = React.useContext(HeaderSlotRegisterContext)
  if (!register) return null
  return (
    <div
      ref={register}
      className={cn("flex w-full min-w-0 items-center justify-center", className)}
    />
  )
}

/**
 * Rendered by a page to fill the header slot with arbitrary content. Renders
 * nothing until the target is mounted (e.g. before the header hydrates, or if
 * no provider is present), then portals `children` into the header band.
 */
function HeaderSlot({ children }: { children: React.ReactNode }) {
  const target = React.useContext(HeaderSlotTargetContext)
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
