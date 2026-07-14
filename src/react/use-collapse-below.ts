"use client"

import * as React from "react"

/**
 * useCollapseBelow — optional helper for `ActionButtonGroup` (and any control with a structural
 * expand/collapse swap). Observes an element's content-box width and returns `true` once it drops
 * below `px`, so a consumer that just wants auto behavior can do:
 *
 *   const ref = useRef<HTMLDivElement>(null)
 *   const collapsed = useCollapseBelow(ref, 360)
 *   return <div ref={ref}><ActionButtonGroup expandable collapsed={collapsed} … /></div>
 *
 * It is intentionally NOT baked into the component: the library stays viewport-dumb and each app owns
 * its own breakpoint policy (orbiters already computes its viewport/height state and passes
 * `collapsed` directly). This hook is the convenience path, not the only path.
 *
 * Attach `ref` to an element that is present when the hook mounts — the observer subscribes once on
 * mount and won't re-attach if `ref.current` populates later (e.g. behind a condition that flips
 * after the first render).
 */
export function useCollapseBelow(
  ref: React.RefObject<HTMLElement | null>,
  px: number,
): boolean {
  const [collapsed, setCollapsed] = React.useState(false)

  React.useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === "undefined") return

    // Measure the border-box on both the initial read and on resize so the threshold compares the
    // same box (contentRect is the content-box — it would disagree with getBoundingClientRect when
    // the element has padding/border).
    const update = (width: number) => setCollapsed(width < px)
    update(el.getBoundingClientRect().width)

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const width = entry.borderBoxSize?.[0]?.inlineSize ?? el.getBoundingClientRect().width
      update(width)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref, px])

  return collapsed
}
