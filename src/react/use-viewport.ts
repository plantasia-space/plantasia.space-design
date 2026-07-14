"use client"

import * as React from "react"

// The breakpoint VALUES live in the framework-agnostic `../breakpoints` module (no "use client", its
// own `plantasia.space-design/breakpoints` entry) so server code can read them. Re-exported here so
// `plantasia.space-design/react` consumers get the value + the hooks from one import.
export { NAV_BREAKPOINT, NAV_BREAKPOINT_PX, NAV_MOBILE_MEDIA_QUERY } from "../breakpoints"
import { NAV_BREAKPOINT } from "../breakpoints"

/**
 * useViewportBelow — `true` when the viewport width is strictly below `px`. SSR-safe (returns
 * `false` until mounted, so server and first client render agree) and updates on resize.
 *
 * The library stays viewport-dumb about *components* (see use-collapse-below.ts) — this is the shared
 * hook for the breakpoint *policy*. Apps still decide what to do with it: root layers a three-state
 * nav (portrait / landscape-rail / desktop) on top, EW swaps its inspector sidebar↔bottom-bar.
 */
export function useViewportBelow(px: number): boolean {
  const query = `(max-width: ${px - 1}px)`
  const [below, setBelow] = React.useState(false)

  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return
    const mql = window.matchMedia(query)
    const update = () => setBelow(mql.matches)
    update()
    // addEventListener('change') is the modern API; fall back to addListener for older Safari.
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", update)
      return () => mql.removeEventListener("change", update)
    }
    mql.addListener(update)
    return () => mql.removeListener(update)
  }, [query])

  return below
}

/**
 * useIsMobileNav — `true` below the shared NAV_BREAKPOINT (use the desktop sidebar at/above it).
 * The convenience path; call useViewportBelow(px) directly for a one-off custom threshold.
 */
export function useIsMobileNav(): boolean {
  return useViewportBelow(NAV_BREAKPOINT)
}
