// A small thing docked in one of four corners that the person drags to another: the room chat's
// bubble and the floating dock both snap, remember and measure the same way, from here.

export type DockCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

export const CORNERS: DockCorner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']
/** Below this a press is a click, above it a drag. */
export const DRAG_THRESHOLD_PX = 8

export const isCorner = (value: unknown): value is DockCorner =>
  CORNERS.includes(value as DockCorner)

export function readCorner(key: string | null | undefined, fallback: DockCorner): DockCorner {
  if (!key || typeof window === 'undefined') return fallback
  try {
    const stored = window.localStorage.getItem(key)
    return isCorner(stored) ? stored : fallback
  } catch {
    return fallback
  }
}

export function writeCorner(key: string | null | undefined, corner: DockCorner) {
  if (!key || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, corner)
  } catch {
    /* private mode — the dock just resets next boot */
  }
}

/**
 * The box a `position: fixed` dock is actually laid out against. Usually the viewport, but any
 * ancestor with a transform/filter/containment establishes a containing block instead — which is
 * exactly what a host that frames the dock inside a panel does. Snapping against the viewport
 * there would make whole corners unreachable.
 */
export function containingBlockRect(el: HTMLElement | null) {
  for (let node = el?.parentElement ?? null; node; node = node.parentElement) {
    const s = getComputedStyle(node)
    const contained =
      s.transform !== 'none' ||
      s.filter !== 'none' ||
      s.perspective !== 'none' ||
      /\b(paint|layout|strict|content)\b/.test(s.contain) ||
      /\b(transform|filter|perspective)\b/.test(s.willChange)
    if (contained) {
      // A fixed child is laid out against the padding box: inside the borders.
      const r = node.getBoundingClientRect()
      return { left: r.left + node.clientLeft, top: r.top + node.clientTop, width: node.clientWidth, height: node.clientHeight }
    }
  }
  return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }
}

/** The corner a released pointer landed nearest to, within the dock's own containing block. */
export function cornerForPoint(x: number, y: number, box: ReturnType<typeof containingBlockRect>) {
  const vertical = y < box.top + box.height / 2 ? 'top' : 'bottom'
  const horizontal = x < box.left + box.width / 2 ? 'left' : 'right'
  return `${vertical}-${horizontal}` as DockCorner
}
