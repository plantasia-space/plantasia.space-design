"use client"

import * as React from "react"

import { cn } from "./utils"

/**
 * FitText — a one-line label that gives way to its neighbours: it shrinks with an ellipsis as the
 * room around it closes, and hides entirely once less than `minWidth` is left (a session name beside
 * a header's controls).
 *
 * It measures the free room in its row — the row's width less its other items and the gaps — never
 * its own width, so hiding it cannot free the room that would bring it back (no flicker). Put it in
 * a flex row whose width is set by its container (a grid column, a stretched block), not by its
 * content; the row's other items should not shrink.
 */
export type FitTextProps = React.ComponentProps<"span"> & {
  /** Narrowest the text is shown at, in px; below it the text hides. */
  minWidth?: number
}

function FitText({ minWidth = 64, className, children, title, ref, ...props }: FitTextProps) {
  const selfRef = React.useRef<HTMLSpanElement | null>(null)
  const [fits, setFits] = React.useState(true)

  const setRefs = React.useCallback(
    (el: HTMLSpanElement | null) => {
      selfRef.current = el
      if (typeof ref === "function") ref(el)
      else if (ref) (ref as React.MutableRefObject<HTMLSpanElement | null>).current = el
    },
    [ref]
  )

  // The text's own width, read while it is shown: a short name that fits whole never hides.
  const naturalWidth = React.useRef(0)

  React.useLayoutEffect(() => {
    const self = selfRef.current
    const row = self?.parentElement
    if (!self || !row || typeof ResizeObserver === "undefined") return undefined

    const measure = () => {
      if (getComputedStyle(self).display !== "none") naturalWidth.current = self.scrollWidth
      const style = getComputedStyle(row)
      const gap = parseFloat(style.columnGap) || 0
      const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0)
      const items = Array.from(row.children).filter(
        (el) => el !== self && getComputedStyle(el).display !== "none"
      )
      const taken = items.reduce((sum, el) => sum + el.getBoundingClientRect().width, 0)
      // One gap between each pair of items, counting this label as one of them.
      const free = row.clientWidth - padding - taken - gap * items.length
      const needed = naturalWidth.current > 0 ? Math.min(minWidth, naturalWidth.current) : minWidth
      setFits(free >= needed)
    }

    const ro = new ResizeObserver(measure)
    // Watch the row and every item in it, and follow items that come and go (a toggle that appears
    // on another step, a status badge).
    const watch = () => {
      ro.disconnect()
      ro.observe(row)
      for (const el of Array.from(row.children)) if (el !== self) ro.observe(el)
      measure()
    }
    const mo = new MutationObserver(watch)
    mo.observe(row, { childList: true })
    watch()
    return () => {
      mo.disconnect()
      ro.disconnect()
    }
  }, [minWidth, children])

  return (
    <span
      ref={setRefs}
      data-slot="fit-text"
      data-hidden={fits ? undefined : ""}
      // `hidden` last, so a display class from the caller can't keep a label that no longer fits.
      className={cn("min-w-0 flex-[0_1_auto] truncate", className, !fits && "hidden")}
      title={title ?? (typeof children === "string" ? children : undefined)}
      {...props}
    >
      {children}
    </span>
  )
}

export { FitText }
