import * as React from 'react'

import { DRAG_THRESHOLD_PX, containingBlockRect, cornerForPoint, readCorner, writeCorner, type DockCorner } from './corner-dock'
import { cn } from './utils'

export type FloatingDockCorner = DockCorner

export interface FloatingDockProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /**
   * The dock's contents, given the corner it sits in so a window it opens can grow away from the
   * edges (up from a bottom corner, down from a top one).
   */
  children: (corner: FloatingDockCorner) => React.ReactNode
  defaultCorner?: FloatingDockCorner
  /** Where the chosen corner is remembered. `null` (default) remembers nothing. */
  storageKey?: string | null
  onCornerChange?: (corner: FloatingDockCorner) => void
  /** Room to leave at the bottom edge on top of the safe area (a bottom bar). Any CSS length. */
  bottomClearance?: string
  /** The same at the top edge (a header). */
  topClearance?: string
  /**
   * `corners` (default): a drag snaps to the nearest corner. `free`: it stays where it is dropped,
   * kept inside the box and clear of the edges' clearances; the corner given to `children` is then
   * the quarter it sits in, so a window it opens still grows toward the room. The room left on that
   * side, in px, is set on the dock as `--floating-dock-room`: cap the window's height with it.
   */
  placement?: 'corners' | 'free'
  /**
   * The name of the dock's home: a `FloatingDockHome` with this `name` somewhere on the page (a
   * place reserved for it in a sidebar, say). The dock starts there and its handle sits exactly over
   * the home, following it as the page moves. Dragged away, it floats (by `placement`); dropped back
   * on the home, it docks again, and the home shows a dot that brings it back. While no home is on
   * screen (a layout without that sidebar, a phone), `defaultCorner` is its home instead: it sits
   * there, and away from it leaves the same dot there.
   */
  home?: string
  /** The side in px of the stand-in home in `defaultCorner`: the size of the handle. */
  homeSize?: number
  /** The accessible name of the stand-in home's dot. */
  homeLabel?: string
}

/** Where a free dock sits: the quarter, and its handle's distance in px from that quarter's edges. */
type FreeSpot = { corner: FloatingDockCorner; x: number; y: number }

/** What a dock with a home remembers: home, or away (and then its spot or corner as usual). */
const HOME_VALUE = '{"home":true}'

function readSpot(key: string | null, fallback: FloatingDockCorner): FreeSpot | null {
  if (!key || typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw?.startsWith('{')) return null
    const spot = JSON.parse(raw) as Partial<FreeSpot>
    if (typeof spot.x !== 'number' || typeof spot.y !== 'number') return null
    return { corner: readCornerValue(spot.corner, fallback), x: Math.max(0, spot.x), y: Math.max(0, spot.y) }
  } catch {
    return null
  }
}

/** Whether a dock with a home is at home: nothing remembered yet counts as home. */
function readAtHome(key: string | null): boolean {
  if (!key || typeof window === 'undefined') return true
  try {
    const raw = window.localStorage.getItem(key)
    return raw === null || raw === HOME_VALUE
  } catch {
    return true
  }
}

function writeRaw(key: string | null, value: string) {
  if (!key || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* private mode: the dock just resets next boot */
  }
}

const readCornerValue = (value: unknown, fallback: FloatingDockCorner): FloatingDockCorner =>
  value === 'top-left' || value === 'top-right' || value === 'bottom-left' || value === 'bottom-right' ? value : fallback

function writeSpot(key: string | null, spot: FreeSpot) {
  writeRaw(key, JSON.stringify(spot))
}

// ─── Homes ──────────────────────────────────────────────────────────────────────────────────────
// A dock and its home are usually far apart in the tree (a page-level dock, a home in a sidebar),
// so they meet by name: the dock says here whether it is away and how to call it back.

type HomeState = { comeBack: (() => void) | null }
const NO_HOME: HomeState = { comeBack: null }
const homeStates = new Map<string, HomeState>()
const homeListeners = new Set<() => void>()

function setHomeState(name: string, state: HomeState) {
  if ((homeStates.get(name) ?? NO_HOME).comeBack === state.comeBack) return
  if (state.comeBack) homeStates.set(name, state)
  else homeStates.delete(name)
  for (const listener of homeListeners) listener()
}

function useHomeState(name: string): HomeState {
  return React.useSyncExternalStore(
    (listener) => {
      homeListeners.add(listener)
      return () => homeListeners.delete(listener)
    },
    () => homeStates.get(name) ?? NO_HOME,
    () => NO_HOME,
  )
}

const homeSelector = (name: string) => `[data-floating-dock-home="${CSS.escape(name)}"]`

/** The home's box, or null while it is not on screen (absent, hidden, or folded to nothing). */
function homeRect(name: string): DOMRect | null {
  const el = document.querySelector<HTMLElement>(homeSelector(name))
  if (!el) return null
  const rect = el.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return null
  if (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null
  return rect
}

/** A drop this close to the home (px, past its edges) counts as on it. */
const HOME_CATCH_PX = 24

/** Ceiling on following one layout transition, in case its end event never arrives. */
const FOLLOW_MAX_MS = 1000
/** Frames after a transition ends, so the last measurement is the landed one. */
const FOLLOW_SETTLE_MS = 50

export interface FloatingDockHomeProps extends React.ComponentProps<'div'> {
  /** The `home` a `FloatingDock` names. */
  name: string
  /** The home's side in px: the size of the dock's handle. */
  size?: number
  /** The accessible name of the dot that brings an away dock back. */
  returnLabel?: string
}

/**
 * The place a `FloatingDock` lives when it is not floating: an empty box the size of the dock's
 * handle, laid out wherever the dock belongs (a sidebar's footer, say). The dock pins its handle
 * over it. While the dock is away the home shows a dot; pressing it brings the dock back.
 */
export function FloatingDockHome({ name, size = 36, returnLabel = 'Bring back', className, style, ...props }: FloatingDockHomeProps) {
  const { comeBack } = useHomeState(name)
  return (
    <div
      data-slot="floating-dock-home"
      data-floating-dock-home={name}
      className={cn('ps-floating-dock-home', className)}
      style={{ width: size, height: size, ...style }}
      {...props}
    >
      {comeBack ? (
        <button type="button" className="ps-floating-dock-home-return" aria-label={returnLabel} title={returnLabel} onClick={comeBack} />
      ) : null}
    </div>
  )
}

/**
 * A small thing that floats over a page in one of its four corners (or, with `placement="free"`,
 * anywhere) — a chat button, an assistant —
 * and that the person can drag to another corner by its handle (`data-floating-dock-handle`). A
 * press that moves less than a few pixels is a click and goes through; a longer drag moves the dock,
 * snaps it to the nearest corner of the box it is laid out in on release and swallows the click. The
 * corner is remembered per `storageKey`. It snaps, remembers and measures exactly as the room chat's
 * bubble does (shared `corner-dock`). With `home`, it lives docked on a `FloatingDockHome` until
 * dragged away.
 */
export function FloatingDock({
  children,
  defaultCorner = 'bottom-right',
  storageKey = null,
  onCornerChange,
  bottomClearance = '0px',
  topClearance = '0px',
  placement = 'corners',
  home,
  homeSize = 36,
  homeLabel = 'Bring back',
  className,
  style,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onClickCapture,
  ...props
}: FloatingDockProps) {
  // The server and the first render agree on the default; the remembered corner arrives after mount.
  const [corner, setCorner] = React.useState<FloatingDockCorner>(defaultCorner)
  const [spot, setSpot] = React.useState<FreeSpot | null>(null)
  // Docked on its home (only with a `home`), and whether that home is on screen right now.
  const [atHome, setAtHome] = React.useState(Boolean(home))
  const [homeShown, setHomeShown] = React.useState(false)
  const free = placement === 'free'
  const docked = Boolean(home) && atHome && homeShown
  React.useEffect(() => {
    const homeNow = Boolean(home) && readAtHome(storageKey)
    setAtHome(homeNow)
    const remembered = free && !homeNow ? readSpot(storageKey, defaultCorner) : null
    setSpot(remembered)
    setCorner(remembered?.corner ?? (homeNow ? defaultCorner : readCorner(storageKey, defaultCorner)))
  }, [storageKey, defaultCorner, free, home])

  const root = React.useRef<HTMLDivElement>(null)

  // The edges' clearances in px (a header, a bottom bar), so the room stops short of them. Resolved
  // when they change or the window does, never per frame: the probe is a DOM write.
  const clearance = React.useRef({ top: 0, bottom: 0 })
  React.useLayoutEffect(() => {
    const resolve = () => {
      const el = root.current
      if (!el) return
      const probe = document.createElement('div')
      probe.style.cssText = 'position:absolute;visibility:hidden;width:0'
      const px = (value: string) => {
        probe.style.height = value
        return probe.getBoundingClientRect().height
      }
      el.appendChild(probe)
      clearance.current = { top: px(topClearance), bottom: px(bottomClearance) }
      probe.remove()
    }
    resolve()
    window.addEventListener('resize', resolve)
    return () => window.removeEventListener('resize', resolve)
  }, [topClearance, bottomClearance])

  // Free spots and homes can sit mid-screen: tell what the dock holds how far it may grow.
  const measureRoom = React.useCallback((at: FloatingDockCorner) => {
    const el = root.current
    if (!el) return
    const handle = el.querySelector('[data-floating-dock-handle]')?.getBoundingClientRect()
    if (!handle) return
    const box = containingBlockRect(el)
    const gap = parseFloat(getComputedStyle(el).rowGap) || 0
    const room = at.startsWith('top')
      ? box.top + box.height - clearance.current.bottom - handle.bottom - gap - 16
      : handle.top - box.top - clearance.current.top - gap - 16
    el.style.setProperty('--floating-dock-room', `${Math.max(0, Math.round(room))}px`)
  }, [])

  // Docked, but the home is gone (another layout): fall back to the default corner.
  const shownCorner = home && atHome && !homeShown ? defaultCorner : corner

  React.useLayoutEffect(() => {
    if (!free || docked) return
    const measure = () => measureRoom(shownCorner)
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [free, docked, shownCorner, spot, measureRoom])

  // At home: pin the handle over the home, and follow it — it moves with a sidebar that slides or
  // resizes, a page that scrolls a sticky sidebar, a route that swaps the layout. Written to the
  // dock's style directly, so following it never re-renders what the dock holds.
  const cornerRef = React.useRef(corner)
  cornerRef.current = corner
  React.useLayoutEffect(() => {
    if (!home) {
      setHomeShown(false)
      return
    }
    // Watched away too: whether the home is on screen decides where the dot is (it, or the corner).
    const place = () => {
      const el = root.current
      const rect = homeRect(home)
      setHomeShown(Boolean(rect))
      if (!atHome || !el || !rect) return
      const box = containingBlockRect(el)
      const next = cornerForPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, box)
      const x = next.endsWith('left') ? rect.left - box.left : box.left + box.width - rect.right
      const y = next.startsWith('top') ? rect.top - box.top : box.top + box.height - rect.bottom
      el.style.setProperty('--floating-dock-home-x', `${Math.round(x)}px`)
      el.style.setProperty('--floating-dock-home-y', `${Math.round(y)}px`)
      if (next !== cornerRef.current) setCorner(next)
      measureRoom(next)
    }
    let frame: number | null = null
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(() => { frame = null; place() })
    }
    place()

    // A transition on an ancestor of the home moves it without resizing it, and nothing else fires
    // while it runs: follow it frame by frame until it lands.
    let follow: number | null = null
    let followUntil = 0
    const step = () => {
      place()
      follow = performance.now() < followUntil ? requestAnimationFrame(step) : null
    }
    const movesHome = (event: TransitionEvent) => {
      const el = document.querySelector(homeSelector(home))
      return Boolean(el && event.target instanceof Element && event.target.contains(el))
    }
    const onRun = (event: TransitionEvent) => {
      if (!movesHome(event)) return
      followUntil = performance.now() + FOLLOW_MAX_MS
      if (follow === null) follow = requestAnimationFrame(step)
    }
    const onSettle = (event: TransitionEvent) => {
      if (!movesHome(event)) return
      // Only shortens: an interrupted transition's cancel lands beside its replacement's run.
      followUntil = Math.min(followUntil, performance.now() + FOLLOW_SETTLE_MS)
      if (follow === null) follow = requestAnimationFrame(step)
    }
    const resize = new ResizeObserver(schedule)
    let watched: Element | null = null
    const watch = () => {
      const el = document.querySelector(homeSelector(home))
      if (el === watched) return
      resize.disconnect()
      watched = el
      if (el) resize.observe(el)
    }
    watch()
    const mutations = new MutationObserver(() => {
      watch()
      schedule()
    })
    mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] })
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, { capture: true, passive: true })
    document.addEventListener('transitionrun', onRun, true)
    document.addEventListener('transitionend', onSettle, true)
    document.addEventListener('transitioncancel', onSettle, true)
    return () => {
      if (frame !== null) cancelAnimationFrame(frame)
      if (follow !== null) cancelAnimationFrame(follow)
      resize.disconnect()
      mutations.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, { capture: true })
      document.removeEventListener('transitionrun', onRun, true)
      document.removeEventListener('transitionend', onSettle, true)
      document.removeEventListener('transitioncancel', onSettle, true)
    }
  }, [home, atHome, measureRoom])

  // A home without its dock (on screen, or not) shows the dot that calls it back.
  const comeBack = React.useCallback(() => {
    writeRaw(storageKey, HOME_VALUE)
    setSpot(null)
    setAtHome(true)
  }, [storageKey])
  React.useEffect(() => {
    if (!home) return
    setHomeState(home, { comeBack: atHome ? null : comeBack })
    return () => setHomeState(home, NO_HOME)
  }, [home, atHome, comeBack])

  // Without a home on screen, that corner is then the home: a stand-in, placed exactly as a docked dock is, under it while it
  // is there, a dot that calls it back while it is away, and the place a drop docks it.
  const standIn = React.useRef<HTMLDivElement>(null)
  const spare = Boolean(home) && !homeShown

  const drag = React.useRef<{ x: number; y: number; id: number; moved: boolean } | null>(null)
  const swallowClick = React.useRef(false)

  // The drag moves the dock by its style only: nothing re-renders (an open window with it) per move.
  const setOffset = (x: number, y: number) => {
    const el = root.current
    if (el) el.style.translate = x || y ? `${x}px ${y}px` : ''
  }
  const stop = () => {
    drag.current = null
    setOffset(0, 0)
    root.current?.removeAttribute('data-dragging')
  }

  return (
    <>
    {spare ? (
      <div
        aria-hidden={atHome ? true : undefined}
        className="ps-floating-dock ps-floating-dock-stand-in"
        data-dock-corner={defaultCorner}
        style={{ '--floating-dock-bottom': bottomClearance, '--floating-dock-top': topClearance, zIndex: style?.zIndex } as React.CSSProperties}
      >
        <div ref={standIn} className="ps-floating-dock-home" style={{ width: homeSize, height: homeSize }}>
          {atHome ? null : (
            <button type="button" className="ps-floating-dock-home-return" aria-label={homeLabel} title={homeLabel} onClick={comeBack} />
          )}
        </div>
      </div>
    ) : null}
    <div
      ref={root}
      data-slot="floating-dock"
      // NOT `data-corner`: that attribute belongs to the brand corner-bracket decoration.
      data-dock-corner={shownCorner}
      data-dock-free={spot && !docked ? '' : undefined}
      data-dock-home={docked ? '' : undefined}
      className={cn('ps-floating-dock', className)}
      style={
        {
          '--floating-dock-bottom': bottomClearance,
          '--floating-dock-top': topClearance,
          ...(spot ? { '--floating-dock-x': `${spot.x}px`, '--floating-dock-y': `${spot.y}px` } : {}),
          ...style,
        } as React.CSSProperties
      }
      {...props}
      onPointerDown={(e) => {
        onPointerDown?.(e)
        // Cleared at the start of every press: a touch drag sends no click, so the flag would
        // otherwise eat the next real tap.
        swallowClick.current = false
        if (e.button !== 0) return
        // Only the handle drags: fields and lists inside an open window keep their gestures.
        if (!(e.target as HTMLElement).closest('[data-floating-dock-handle]')) return
        drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }
      }}
      onPointerMove={(e) => {
        onPointerMove?.(e)
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        const dx = e.clientX - d.x
        const dy = e.clientY - d.y
        if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
        if (!d.moved) {
          d.moved = true
          e.currentTarget.setPointerCapture?.(e.pointerId)
          e.currentTarget.setAttribute('data-dragging', '')
        }
        setOffset(dx, dy)
      }}
      onPointerUp={(e) => {
        onPointerUp?.(e)
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        if (!d.moved) {
          stop()
          return
        }
        swallowClick.current = true
        const box = containingBlockRect(root.current)
        // Measured before the drag offset is cleared: where the handle was let go.
        const handle = root.current?.querySelector('[data-floating-dock-handle]')?.getBoundingClientRect()
        // Dropped on its home (or near it): docked again.
        const target = home ? (homeRect(home) ?? standIn.current?.getBoundingClientRect() ?? null) : null
        if (handle && target) {
          const cx = handle.left + handle.width / 2
          const cy = handle.top + handle.height / 2
          const onHome =
            cx >= target.left - HOME_CATCH_PX &&
            cx <= target.right + HOME_CATCH_PX &&
            cy >= target.top - HOME_CATCH_PX &&
            cy <= target.bottom + HOME_CATCH_PX
          if (onHome) {
            stop()
            comeBack()
            return
          }
        }
        if (home) setAtHome(false)
        if (free) {
          stop()
          if (handle) {
            const next = cornerForPoint(handle.left + handle.width / 2, handle.top + handle.height / 2, box)
            const fromLeft = handle.left - box.left
            const fromTop = handle.top - box.top
            const x = Math.max(0, next.endsWith('left') ? fromLeft : box.width - fromLeft - handle.width)
            const y = Math.max(0, next.startsWith('top') ? fromTop : box.height - fromTop - handle.height)
            const placed = { corner: next, x: Math.round(x), y: Math.round(y) }
            setSpot(placed)
            setCorner(next)
            writeSpot(storageKey, placed)
            onCornerChange?.(next)
          }
          return
        }
        stop()
        const next = cornerForPoint(e.clientX, e.clientY, box)
        setCorner(next)
        writeCorner(storageKey, next)
        onCornerChange?.(next)
      }}
      onPointerCancel={(e) => {
        onPointerCancel?.(e)
        stop()
      }}
      onClickCapture={(e) => {
        onClickCapture?.(e)
        if (!swallowClick.current) return
        swallowClick.current = false
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      {children(shownCorner)}
    </div>
    </>
  )
}
