"use client"

import * as React from "react"

const QUERY = "(hover: hover) and (pointer: fine)"

/**
 * useCanHover — `true` when the pointer can actually hover (a mouse or trackpad), `false` on
 * touch. The distinction the library cares about is not screen WIDTH: a small window on a laptop
 * can still hover, and a large tablet still cannot. Anything that reveals content on hover needs
 * a second way in where this is false.
 *
 * Optimistically `true` until mounted, so server and first client render agree and the
 * hover-capable case (the common one on desktop) does not flash a touch affordance.
 */
export function useCanHover(): boolean {
  const [canHover, setCanHover] = React.useState(true)

  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return
    const mql = window.matchMedia(QUERY)
    const update = () => setCanHover(mql.matches)
    update()
    // Older Safari and some WebViews only have the deprecated addListener; calling the modern
    // method there throws inside the effect and the touch path is never selected.
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", update)
      return () => mql.removeEventListener("change", update)
    }
    mql.addListener(update)
    return () => mql.removeListener(update)
  }, [])

  return canHover
}
