"use client"

import * as React from "react"
import { cn } from "../utils"
import { Icon } from "../icons/Icon"

import { MODULE_ACCENT as ACCENT, MODULE_RADIUS, moduleFg as fg } from "./module-tokens"
import { MODULE_HEAD, ModuleChainSelectionContext, nextSelection, type ModuleChainSelectionApi } from "./module-chain-selection"

const useIsoLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect

/**
 * Past this many px of room, a scrollbar that went away is reported gone. Below it the host's
 * modules (shorter by the scrollbar) may have narrowed just enough to fit; growing back would
 * overflow again, so the bar's height stays off them: no flicker between the two layouts.
 */
const SCROLLBAR_SLACK = 32

/** The short line between two stages of a chain. */
function Link() {
  return (
    <span aria-hidden="true" className="flex flex-none items-center">
      <span className="block h-px w-3" style={{ background: fg(25) }} />
    </span>
  )
}

/** The overview strip's own height. */
const OVERVIEW_TRACK = 12
/**
 * Room under the strip, matching the chain's own padding above it (its `py-2`), so the strip sits
 * centred between the modules and whatever is below.
 */
const OVERVIEW_GAP = 8
/** What the strip adds under the chain, as reported to the host. */
const OVERVIEW_HEIGHT = OVERVIEW_TRACK + OVERVIEW_GAP
/**
 * Corners from the theme's small radius (square in the default theme), capped so a round theme
 * doesn't turn the 12 px strip into a pill; the blocks inside take half, to nest in the track.
 */
const OVERVIEW_RADIUS = "min(var(--radius-sm, 0px), 6px)"
const BLOCK_RADIUS = "min(calc(var(--radius-sm, 0px) / 2), 3px)"
/** Pointer travel (px) under which a press on the overview is a click, not a drag. */
const CLICK_SLOP = 3
/** Room (px) left before a module the overview jumps to, so its edge doesn't sit on the chain's. */
const JUMP_INSET = 12

export type ModuleChainProps = {
  className?: string
  /** Caption at the chain's input end (e.g. "in"); omit for none. */
  inLabel?: string
  /** Caption at the chain's output end (e.g. "out"); omit for none. */
  outLabel?: string
  /** The modules, in signal order (ModulePanels), then optionally a ModuleChainAdd. */
  children?: React.ReactNode
  /**
   * The height its sideways scrollbar (or overview strip) takes, whenever it changes: 0 while the
   * stages fit (or the scrollbars overlay). The host takes it off the stages' height, so the chain
   * never outgrows the box it sits in and no second, vertical scrollbar appears to show the first.
   */
  onScrollbarHeight?: (px: number) => void
  /**
   * Replace the native sideways scrollbar with an overview strip under the chain: one block per
   * stage, at its share of the chain's width, and a window for the part in view. Drag the window
   * (or anywhere on the strip) to scroll, click a block to bring that stage into view, roll the
   * wheel over it to scroll sideways. Shown only while the stages overflow. The browser's own bar
   * is faint or hidden on many systems, and a sideways wheel is not something every mouse has.
   */
  overview?: boolean
  /**
   * The modules in it can be selected, the same way in every rack: a press on a module selects it
   * alone, Shift + a press on its header (or its folded column) adds it to the selection or takes it
   * out, and ← / → on a header select the neighbour. Each ModulePanel that takes part names itself
   * with `selectionId`, at any depth in the chain. Selected modules get the accent header (and
   * their block on the overview strip). What a selection does is the host's. Every such module also
   * folds to its column on a double-click on its header (and opens again), unless its host keeps its
   * own `fold`: the chain keeps those folds while it is mounted.
   */
  selectable?: boolean
  /**
   * The selected modules' `selectionId`s, the last being the one the keyboard is on. Omit it and the
   * chain keeps its own selection.
   */
  selection?: readonly string[]
  /** The selection after a press or a key, for a host that keeps it (or acts on it). */
  onSelectionChange?: (selection: string[]) => void
  /**
   * The folded modules among those whose host keeps no fold of its own (by `selectionId`). Omit it
   * and the chain keeps them while it is mounted; pass it to keep them past that (a drawer closed).
   */
  folded?: readonly string[]
  onFoldedChange?: (folded: string[]) => void
} & React.HTMLAttributes<HTMLDivElement>

/**
 * A module chain in signal order: each child is one stage, joined by a short line, between an
 * optional input and output caption. It scrolls sideways when the stages outgrow it; the stages
 * keep their own widths.
 */
export function ModuleChain({
  className,
  inLabel,
  outLabel,
  children,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  onScrollbarHeight,
  overview = false,
  selectable = false,
  selection: selectionProp,
  onSelectionChange,
  folded: foldedProp,
  onFoldedChange,
  id,
  style,
  ...rest
}: ModuleChainProps) {
  const box = React.useRef<HTMLDivElement>(null)
  const list = React.useRef<HTMLDivElement>(null)
  const report = React.useRef(onScrollbarHeight)
  report.current = onScrollbarHeight
  const measuring = !!onScrollbarHeight
  // Shown only while the stages overflow (with the same slack as the native bar, so no flicker).
  const [overflowing, setOverflowing] = React.useState(false)
  const autoId = React.useId()
  const scrollerId = id ?? `module-chain-${autoId}`
  // Before paint: the first frame already leaves room for the bar.
  useIsoLayoutEffect(() => {
    const el = box.current
    if ((!measuring && !overview) || !el || typeof ResizeObserver === "undefined") return
    let last = -1
    let shown = false
    const measure = () => {
      let bar: number
      if (overview) {
        const over = el.scrollWidth > el.clientWidth + 1
        shown = over || (shown && el.scrollWidth > el.clientWidth - SCROLLBAR_SLACK)
        setOverflowing(shown)
        bar = shown ? OVERVIEW_HEIGHT : 0
      } else {
        const cs = getComputedStyle(el)
        const raw = el.offsetHeight - el.clientHeight - (parseFloat(cs.borderTopWidth) || 0) - (parseFloat(cs.borderBottomWidth) || 0)
        // offset/client heights are whole px, borders may not be: under a px is no scrollbar.
        bar = raw >= 1 ? Math.round(raw) : 0
        if (bar === 0 && last > 0 && el.scrollWidth > el.clientWidth - SCROLLBAR_SLACK) bar = last
      }
      if (bar !== last) { last = bar; report.current?.(bar) }
    }
    // The box resizing, or the stages growing past it (a module added, opened or folded).
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    if (list.current) observer.observe(list.current)
    measure()
    return () => observer.disconnect()
  }, [measuring, overview])
  const select = useChainSelection(box, selectable, selectionProp, onSelectionChange, foldedProp, onFoldedChange)
  const stages = React.Children.toArray(children).filter(Boolean)
  const caption = (text: string) => (
    <span aria-hidden="true" className="flex flex-none items-center text-[9px]" style={{ color: fg(40) }}>{text}</span>
  )
  const chain = (
    <div
      ref={box}
      id={overview ? scrollerId : id}
      data-slot="module-chain"
      className={cn(
        "flex items-stretch overflow-x-auto py-2",
        className,
      )}
      // Inline, so a global `scrollbar-width` (the apps set one) can't bring the native bar back.
      style={overview ? { ...style, scrollbarWidth: "none" } : style}
      {...rest}
    >
      {inLabel && caption(inLabel)}
      {/* Only the stages are the list; captions and the closing link sit beside it. */}
      <div ref={list} role="list" aria-label={ariaLabel} aria-labelledby={ariaLabelledBy} className="flex items-stretch">
        {stages.map((stage, i) => (
          <div key={(React.isValidElement(stage) && stage.key) || i} role="listitem" className="flex flex-none items-stretch">
            {(i > 0 || inLabel) && <Link />}
            {stage}
          </div>
        ))}
      </div>
      {outLabel && (
        <>
          <Link />
          {caption(outLabel)}
        </>
      )}
    </div>
  )
  const body = !overview ? chain : (
    <>
      {chain}
      {overflowing && <ModuleChainOverview scroller={box} list={list} controls={scrollerId} count={stages.length} />}
    </>
  )
  return select ? <ModuleChainSelectionContext.Provider value={select}>{body}</ModuleChainSelectionContext.Provider> : body
}

/** The chain's selection, kept here unless the host keeps it; null when the chain isn't selectable. */
function useChainSelection(
  box: React.RefObject<HTMLDivElement | null>,
  selectable: boolean,
  controlled: readonly string[] | undefined,
  onChange: ((selection: string[]) => void) | undefined,
  foldedControlled: readonly string[] | undefined,
  onFoldedChange: ((folded: string[]) => void) | undefined,
): ModuleChainSelectionApi | null {
  const [own, setOwn] = React.useState<readonly string[]>([])
  const selection = controlled ?? own
  const latest = React.useRef({ selection, onChange, controlled: controlled !== undefined })
  latest.current = { selection, onChange, controlled: controlled !== undefined }
  // A press in progress: the focus it moves is the press's, not the keyboard's.
  const pressing = React.useRef(false)
  const set = React.useCallback((next: string[]) => {
    const { selection: was, onChange: report, controlled: hosted } = latest.current
    if (next === was) return
    if (!hosted) setOwn(next)
    report?.(next)
  }, [])
  const has = React.useMemo(() => new Set(selection), [selection])
  // Folds for the modules whose host keeps none: the host's when it passes them, else kept here.
  const [ownFolds, setOwnFolds] = React.useState<readonly string[]>([])
  const foldList = foldedControlled ?? ownFolds
  const folds = React.useMemo(() => new Set(foldList), [foldList])
  const foldLatest = React.useRef({ foldList, onFoldedChange, hosted: foldedControlled !== undefined })
  foldLatest.current = { foldList, onFoldedChange, hosted: foldedControlled !== undefined }
  const toggleFold = React.useCallback((id: string) => {
    const { foldList: was, onFoldedChange: report, hosted } = foldLatest.current
    const next = was.includes(id) ? was.filter((x) => x !== id) : [...was, id]
    if (!hosted) setOwnFolds(next)
    report?.(next)
  }, [])
  return React.useMemo<ModuleChainSelectionApi | null>(() => {
    if (!selectable) return null
    return {
      has: (id) => has.has(id),
      press: (id, event) => {
        // Only the main button selects: a right-click opens a control's menu, keeping the selection.
        if (event.button > 0) return
        pressing.current = true
        const release = () => { pressing.current = false; window.removeEventListener("pointerup", release, true); window.removeEventListener("pointercancel", release, true) }
        window.addEventListener("pointerup", release, true)
        window.addEventListener("pointercancel", release, true)
        if (!event.shiftKey) return set(nextSelection(latest.current.selection, id, false))
        // Shift on a control (a fine knob drag) leaves the selection alone.
        const target = event.target instanceof Element ? event.target : null
        if (target?.closest(MODULE_HEAD)) set(nextSelection(latest.current.selection, id, true))
      },
      focusIn: (id) => {
        if (pressing.current || latest.current.selection.includes(id)) return
        set([id])
      },
      step: (id, dir) => {
        const root = box.current
        if (!root) return false
        const all = Array.from(root.querySelectorAll<HTMLElement>("[data-selection-id]"))
        const at = all.findIndex((el) => el.dataset.selectionId === id)
        const next = all[at + dir]
        const nextId = next?.dataset.selectionId
        if (at < 0 || !next || !nextId) return false
        set([nextId])
        // Its header takes the keyboard (a folded module is all header).
        const head = next.matches("[data-folded]") ? next : next.querySelector<HTMLElement>('[data-slot="module-panel-header"]')
        head?.focus()
        next.scrollIntoView?.({ block: "nearest", inline: "nearest" })
        return true
      },
      folded: (id) => folds.has(id),
      toggleFold,
    }
  }, [selectable, has, set, box, folds, toggleFold])
}

type Span = { left: number; width: number; selected: boolean }

type Layout = { spans: Span[]; extent: number; inset: [number, number] }

function sameLayout(a: Layout, b: Layout): boolean {
  return a.extent === b.extent && a.inset[0] === b.inset[0] && a.inset[1] === b.inset[1] && a.spans.length === b.spans.length
    && a.spans.every((s, i) => s.left === b.spans[i].left && s.width === b.spans[i].width && s.selected === b.spans[i].selected)
}

/**
 * What the strip draws a block for: each module (a ModulePanel, at any depth, so a rack laid out as
 * one row of its own still shows its modules one by one), or each stage when there are none.
 */
function blockElements(list: HTMLElement): Element[] {
  const panels = Array.from(list.querySelectorAll('[data-slot="module-panel"]')).filter((el) => !el.parentElement?.closest('[data-slot="module-panel"]'))
  return panels.length ? panels : Array.from(list.children)
}

/** Each block's span in the scroller's content, the content's full width, and the chain's side padding. */
function measureStages(scroller: HTMLElement, list: HTMLElement): Layout {
  const origin = scroller.getBoundingClientRect().left - scroller.scrollLeft
  const spans = blockElements(list).map((item) => {
    const r = item.getBoundingClientRect()
    // A selected module (ModulePanel `focused`) marks its block in the accent.
    return { left: r.left - origin, width: r.width, selected: item.matches("[data-focused]") || !!item.querySelector("[data-focused]") }
  })
  const cs = getComputedStyle(scroller)
  return { spans, extent: scroller.scrollWidth, inset: [parseFloat(cs.paddingLeft) || 0, parseFloat(cs.paddingRight) || 0] }
}

/**
 * The strip under an overflowing chain: a block per stage and a window for the part in view.
 * Positions are written straight to the DOM on scroll, so scrolling never re-renders the chain.
 */
function ModuleChainOverview({
  scroller,
  list,
  controls,
  count,
}: {
  scroller: React.RefObject<HTMLDivElement | null>
  list: React.RefObject<HTMLDivElement | null>
  controls: string
  count: number
}) {
  const track = React.useRef<HTMLDivElement>(null)
  const win = React.useRef<HTMLSpanElement>(null)
  const blocks = React.useRef<(HTMLSpanElement | null)[]>([])
  const [layout, setLayout] = React.useState<Layout>({ spans: [], extent: 1, inset: [0, 0] })
  const layoutRef = React.useRef(layout)
  layoutRef.current = layout

  // The window and the stage in view follow the scroll.
  const paint = React.useCallback(() => {
    const el = scroller.current
    const w = win.current
    const t = track.current
    if (!el || !w || !t) return
    const { spans, extent } = layoutRef.current
    const k = 100 / Math.max(1, extent)
    w.style.left = `${el.scrollLeft * k}%`
    w.style.width = `${el.clientWidth * k}%`
    const mid = el.scrollLeft + el.clientWidth / 2
    spans.forEach((s, i) => {
      const b = blocks.current[i]
      if (b) b.dataset.current = String(mid >= s.left && mid < s.left + s.width)
    })
    t.setAttribute("aria-valuenow", String(Math.round((el.scrollLeft / Math.max(1, extent - el.clientWidth)) * 100)))
  }, [scroller])

  // The blocks follow the stages' sizes.
  useIsoLayoutEffect(() => {
    const el = scroller.current
    const ls = list.current
    if (!el || !ls) return
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => update())
    // Each module is watched as it comes (added, or opened from its folded column), let go as it goes.
    let watched = new Set<Element>()
    const update = () => {
      const now = new Set(blockElements(ls))
      now.forEach((c) => { if (!watched.has(c)) observer?.observe(c) })
      watched.forEach((c) => { if (!now.has(c)) observer?.unobserve(c) })
      watched = now
      const next = measureStages(el, ls)
      setLayout((was) => (sameLayout(was, next) ? was : next))
    }
    update()
    observer?.observe(el)
    observer?.observe(ls)
    // A module selected or let go, added or taken out. Other changes inside a module (a screen, a
    // step light) touch no module element, so they cost no measuring.
    const touchesModules = (nodes: NodeList) => Array.from(nodes).some((n) => n instanceof Element && (n.matches('[data-slot="module-panel"]') || !!n.querySelector('[data-slot="module-panel"]')))
    const marks = typeof MutationObserver === "undefined" ? null : new MutationObserver((records) => {
      if (records.some((r) => r.type === "attributes" || touchesModules(r.addedNodes) || touchesModules(r.removedNodes))) update()
    })
    marks?.observe(ls, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-focused"] })
    return () => { observer?.disconnect(); marks?.disconnect() }
  }, [scroller, list, count])

  useIsoLayoutEffect(() => {
    paint()
    const el = scroller.current
    if (!el) return
    el.addEventListener("scroll", paint, { passive: true })
    return () => el.removeEventListener("scroll", paint)
  }, [paint, layout])

  // A vertical wheel over the strip scrolls sideways; non-passive so the page doesn't scroll too.
  React.useEffect(() => {
    const t = track.current
    if (!t) return
    const wheel = (e: WheelEvent) => {
      const el = scroller.current
      if (!el) return
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      if (!d) return
      e.preventDefault()
      el.scrollLeft += e.deltaMode === 1 ? d * 16 : d
    }
    t.addEventListener("wheel", wheel, { passive: false })
    return () => t.removeEventListener("wheel", wheel)
  }, [scroller])

  const jumpTo = (i: number) => {
    const el = scroller.current
    const s = layoutRef.current.spans[i]
    if (!el || !s) return
    el.scrollTo({ left: Math.max(0, s.left - JUMP_INSET), behavior: "smooth" })
  }

  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = scroller.current
    const t = track.current
    if (!el || !t || e.button > 0) return
    const rect = t.getBoundingClientRect()
    const k = layoutRef.current.extent / Math.max(1, rect.width)
    const onWindow = e.target === win.current
    const block = blocks.current.findIndex((b) => b === e.target)
    const x0 = e.clientX
    let s0 = el.scrollLeft
    let moved = false
    t.setPointerCapture?.(e.pointerId)
    const move = (ev: PointerEvent) => {
      if (!moved && Math.abs(ev.clientX - x0) < CLICK_SLOP) return
      if (!moved && !onWindow) {
        // Off the window: the window first comes to the pointer, then follows it.
        el.scrollLeft = (x0 - rect.left) * k - el.clientWidth / 2
        s0 = el.scrollLeft
      }
      moved = true
      el.scrollLeft = s0 + (ev.clientX - x0) * k
    }
    const up = () => {
      t.removeEventListener("pointermove", move)
      t.removeEventListener("pointerup", up)
      t.removeEventListener("pointercancel", up)
      if (moved || onWindow) return
      if (block >= 0) jumpTo(block)
      else el.scrollTo({ left: (x0 - rect.left) * k - el.clientWidth / 2, behavior: "smooth" })
    }
    t.addEventListener("pointermove", move)
    t.addEventListener("pointerup", up)
    t.addEventListener("pointercancel", up)
  }

  // Arrows step a stage at a time; Home/End go to the chain's ends.
  const key = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = scroller.current
    if (!el) return
    const { spans } = layoutRef.current
    const at = el.scrollLeft + JUMP_INSET + 1
    if (e.key === "ArrowRight") {
      const next = spans.findIndex((s) => s.left > at)
      if (next >= 0) jumpTo(next)
      else el.scrollTo({ left: el.scrollWidth, behavior: "smooth" })
    } else if (e.key === "ArrowLeft") {
      let prev = -1
      spans.forEach((s, i) => { if (s.left < at - 2) prev = i })
      if (prev >= 0) jumpTo(prev)
      else el.scrollTo({ left: 0, behavior: "smooth" })
    } else if (e.key === "Home") el.scrollTo({ left: 0, behavior: "smooth" })
    else if (e.key === "End") el.scrollTo({ left: el.scrollWidth, behavior: "smooth" })
    else return
    e.preventDefault()
  }

  const { spans, extent, inset } = layout
  const k = 100 / Math.max(1, extent)
  return (
    <div
      ref={track}
      data-slot="module-chain-overview"
      role="scrollbar"
      aria-controls={controls}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      tabIndex={0}
      onPointerDown={down}
      onKeyDown={key}
      className="relative flex-none cursor-pointer select-none outline-none focus-visible:ring-1 focus-visible:ring-highlight"
      // Inset like the chain's stages, so each block sits under its module's column.
      style={{ height: OVERVIEW_TRACK, marginBottom: OVERVIEW_GAP, marginLeft: inset[0], marginRight: inset[1], borderRadius: OVERVIEW_RADIUS, touchAction: "none", background: fg(4) }}
    >
      {spans.map((s, i) => (
        <span
          key={i}
          ref={(n) => { blocks.current[i] = n }}
          aria-hidden="true"
          data-slot="module-chain-overview-block"
          data-selected={s.selected || undefined}
          className="absolute top-[3px] bottom-[3px] bg-[color-mix(in_oklab,var(--foreground)_14%,transparent)] data-[current=true]:bg-[color-mix(in_oklab,var(--foreground)_34%,transparent)]"
          style={{
            left: `${s.left * k}%`,
            width: `max(2px, calc(${s.width * k}% - 2px))`,
            borderRadius: BLOCK_RADIUS,
            ...(s.selected && { background: ACCENT }),
          }}
        />
      ))}
      <span
        ref={win}
        aria-hidden="true"
        data-slot="module-chain-overview-window"
        className="absolute inset-y-0 cursor-grab active:cursor-grabbing"
        style={{ background: fg(10), borderRadius: OVERVIEW_RADIUS }}
      />
    </div>
  )
}

export type ModuleChainAddProps = {
  /** What the tile says: "Add module", or why it can't. */
  label: string
  /**
   * `vertical`: a narrow tile, its label read bottom to top, for a place between modules or a chain
   * that needs its width for the modules. `horizontal` (the default): the label under the icon.
   */
  orientation?: "horizontal" | "vertical"
} & React.ComponentProps<"button">

/**
 * The dashed tile in a chain (at its end, or between modules) that adds a module. A plain button, so a menu trigger
 * (`DropdownMenuTrigger asChild`) can wrap it to open a picker.
 */
export const ModuleChainAdd = React.forwardRef<HTMLButtonElement, ModuleChainAddProps>(function ModuleChainAdd(
  { className, label, orientation = "horizontal", disabled, style, ...rest },
  ref,
) {
  const vertical = orientation === "vertical"
  return (
    <button
      ref={ref}
      type="button"
      data-slot="module-chain-add"
      data-orientation={orientation}
      disabled={disabled}
      className={cn(
        "flex h-full min-h-11 flex-col items-center justify-center gap-[5px] border border-dashed bg-transparent text-[10.5px] cursor-pointer disabled:cursor-default",
        vertical ? "flex-none px-[7px] py-3 justify-start" : "px-[18px]",
        className,
      )}
      style={{ borderColor: fg(disabled ? 10 : 24), color: fg(disabled ? 30 : 60), borderRadius: MODULE_RADIUS, ...style }}
      {...rest}
    >
      <Icon name="module-add" className="flex-none" style={{ width: 14, height: 14 }} />
      {vertical ? (
        <span className="whitespace-nowrap" style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}>{label}</span>
      ) : label}
    </button>
  )
})
