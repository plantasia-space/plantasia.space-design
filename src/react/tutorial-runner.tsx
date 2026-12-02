"use client"

import * as React from "react"
import { Portal } from "@radix-ui/react-portal"
import { GraduationCapIcon, XIcon } from "lucide-react"

import { Button } from "./button"
import { Popover, PopoverAnchor, PopoverContent } from "./popover"
import { Sheet, SheetContent, SheetTitle } from "./sheet"
import TwoCornerCard from "./two-corner-card"
import { useViewportBelow } from "./use-viewport"
import { cn } from "./utils"

/**
 * TutorialRunner — a guided tutorial over the real UI of an app.
 *
 * A tutorial is a list of steps. Each step points at a real element marked `data-tutorial="<id>"`.
 * That element gets the library's call-to-attention breathe (`ps-attention-breathe`, the same cue the apps
 * already use for "press Play" or "open the inspector") in the tutorial accent; it works on any
 * element, a canvas or the axis pad included. Nothing else on the page is covered or darkened, so
 * the page stays usable.
 *
 * A small card sits beside the element, with the step's words, a progress line, Back, Skip and a
 * close button. On a phone the card is a bottom sheet; the target is scrolled above it, and the sheet
 * moves to the top of the screen when the target can't leave the bottom.
 *
 * A step with `waitFor` has no Next: it goes on when the app reports that the person did the thing
 * (`emitTutorialEvent(name)`, from React or plain DOM code). A step the person already passed shows
 * Next when they come back to it.
 *
 * The close button (or Escape) shrinks the card to a small pill in a corner, with the tutorial's name
 * and step; the pill brings the card back at the same step. The step keeps listening while it is a
 * pill, so doing the thing still moves it on. Skip ends it for good.
 *
 * The runner keeps no storage. The app passes the saved step in (`initialStep`) and saves what the
 * callbacks report; all words come from the app (`labels`, the steps' `title` / `body`). Steps the
 * person's plan can't do are passed with `hidden` and never shown; saved step numbers still count
 * them, so a step number means the same step on every plan.
 */

/** The window event the runner listens to for "the person did the thing". */
export const TUTORIAL_EVENT = "ps:tutorial"

/**
 * Tells a running tutorial that something happened in the app (an effect was added, the axis moved).
 * The step waiting for `name` goes on; any other step ignores it. Safe to call when no tutorial runs.
 */
export function emitTutorialEvent(name: string) {
  if (typeof window === "undefined") return
  window.dispatchEvent(new CustomEvent(TUTORIAL_EVENT, { detail: { name } }))
}

/**
 * The tutorial id asked for with `?tutorial=<id>`: run that tutorial on any account as a preview,
 * saving nothing. `null` when the address doesn't ask for one.
 */
export function readTutorialPreviewParam(search?: string): string | null {
  const query = search ?? (typeof window === "undefined" ? "" : window.location.search)
  const id = new URLSearchParams(query).get("tutorial")
  return id && /^[a-z][a-zA-Z0-9-]{1,39}$/.test(id) ? id : null
}

export type TutorialStep = {
  /** Stable id of the step (for the app's own bookkeeping and React keys). */
  id: string
  /**
   * The `data-tutorial` value of the element this step points at. No target: the card stands alone.
   * A list: the first one on the page wins (e.g. a panel's control, else the button that opens it).
   */
  target?: string | readonly string[]
  title: React.ReactNode
  body?: React.ReactNode
  /** Event name(s) from `emitTutorialEvent` that complete this step. Without it the step has Next. */
  waitFor?: string | readonly string[]
  /** Leave the step out (e.g. the person's plan doesn't include it). It is not shown or counted. */
  hidden?: boolean
  /** Preferred side of the target for the card on desktop. Default `bottom`. */
  side?: "top" | "right" | "bottom" | "left"
  /** Extra content under the body (e.g. the last card's "Watch the video" / "Read the guide"). */
  extra?: React.ReactNode
}

export type Tutorial = {
  id: string
  /** Shown above each step, e.g. "Your first Orbiter". */
  title: React.ReactNode
  steps: readonly TutorialStep[]
}

export type TutorialRunnerLabels = {
  next: string
  back: string
  /** Next on the last step. */
  finish: string
  /** "Skip tutorial": ends it for good. */
  skip: string
  /** Accessible name of the close button: shrinks the card to the pill and keeps the step. */
  close: string
  /** Accessible name of the pill that opens the card again. Default: "<title> · <progress>". */
  reopen?: string
  /** Shown instead of Next on a step that waits for the person. */
  yourTurn: string
  /** "4 / 7" by default (shown steps only). */
  progress?: (step: number, total: number) => string
}

/**
 * Step numbers in the props and callbacks are positions in `tutorial.steps` (1-based), hidden steps
 * included, so a saved step means the same step whatever the person's plan shows. Only the card's
 * "4 / 7" and progress line count shown steps.
 */
export type TutorialRunnerProps = {
  tutorial: Tutorial
  /** Saved step to resume at. A hidden step resumes at the next shown one. Default 1. */
  initialStep?: number
  labels: TutorialRunnerLabels
  /** Called on start and every time the step changes. */
  onStep?: (step: number) => void
  /** The last shown step was completed. */
  onFinish?: (step: number) => void
  /** "Skip tutorial": never suggest it again. */
  onSkip?: (step: number) => void
  /** The close button (or Escape): the card became the pill; the step is kept. */
  onClose?: (step: number) => void
  /** The pill was pressed: the card is back. */
  onReopen?: (step: number) => void
  /** Portal container (a themed scope); defaults to `document.body`. */
  container?: HTMLElement | null
  /** Extra classes for the card. */
  className?: string
}

/** Below this width the card is a bottom sheet. */
const SHEET_BELOW_PX = 640
const GAP_PX = 16
/** Above the app's own layers; an app with higher layers sets `--tutorial-z`. */
const LAYER_STYLE: React.CSSProperties = { zIndex: "var(--tutorial-z, 90)" }
/** The one tutorial ink: the card's bracket, the target's breathe, the progress and "Your turn". */
const ACCENT = "var(--tutorial-accent, var(--highlight))"

function targetSelector(id: string) {
  const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id.replace(/"/g, '\\"')
  return `[data-tutorial="${escaped}"]`
}

/**
 * The element marked `data-tutorial="<id>"` (of a list, the first id found on the page), following it
 * as the app mounts and unmounts things. Page changes are coalesced to one lookup per frame, so a
 * busy page (meters, a playhead) costs one query a frame at most.
 */
function useTutorialTarget(target: string | readonly string[] | undefined): HTMLElement | null {
  const [el, setEl] = React.useState<HTMLElement | null>(null)
  // A stable key, so a list rebuilt on each render doesn't restart the lookup.
  const key = target === undefined ? "" : typeof target === "string" ? target : target.join("\n")
  React.useEffect(() => {
    if (!key || typeof document === "undefined") {
      setEl(null)
      return
    }
    const selectors = key.split("\n").map(targetSelector)
    let frame = 0
    const find = () => {
      frame = 0
      let next: HTMLElement | null = null
      for (const selector of selectors) {
        next = document.querySelector<HTMLElement>(selector)
        if (next) break
      }
      setEl((prev) => (prev === next ? prev : next))
    }
    find()
    const observer = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(find)
    })
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-tutorial"],
    })
    return () => {
      observer.disconnect()
      if (frame) cancelAnimationFrame(frame)
    }
  }, [key])
  return el
}

type Box = { top: number; left: number; width: number; height: number }

/**
 * The element's box on screen, while the phone sheet needs it to stay clear of the target.
 * Read once a frame: targets move with scrolls inside panels, layout changes and animation, which no
 * single observer reports. State only changes when the box does.
 */
function useBox(el: HTMLElement | null): Box | null {
  const [box, setBox] = React.useState<Box | null>(null)
  React.useEffect(() => {
    if (!el) {
      setBox(null)
      return
    }
    let frame = 0
    const read = () => {
      const r = el.getBoundingClientRect()
      setBox((prev) =>
        prev && prev.top === r.top && prev.left === r.left && prev.width === r.width && prev.height === r.height
          ? prev
          : { top: r.top, left: r.left, width: r.width, height: r.height }
      )
      frame = requestAnimationFrame(read)
    }
    read()
    return () => cancelAnimationFrame(frame)
  }, [el])
  return box
}

type TitleComponent = React.ElementType<{ id?: string; className?: string; children?: React.ReactNode }>

function TutorialCard({
  tutorial,
  step,
  index,
  total,
  waiting,
  labels,
  titleId,
  Title = "h2",
  onBack,
  onNext,
  onSkip,
  onClose,
  sheet,
  className,
}: {
  tutorial: Tutorial
  step: TutorialStep
  index: number
  total: number
  waiting: boolean
  labels: TutorialRunnerLabels
  /** Names the surrounding dialog; omitted in the sheet, whose own title component sets it. */
  titleId?: string
  /** The sheet passes its dialog title so the dialog is named by the step's title. */
  Title?: TitleComponent
  onBack: () => void
  onNext: () => void
  onSkip: () => void
  onClose: () => void
  sheet?: boolean
  className?: string
}) {
  const last = index === total - 1
  const progress = labels.progress ? labels.progress(index + 1, total) : `${index + 1} / ${total}`
  const content = (
    <div className={cn("flex flex-col gap-3", sheet ? "px-5 pt-2 pb-4" : "py-1 pl-5 pr-1")}>
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <GraduationCapIcon aria-hidden="true" className="size-3.5 shrink-0 text-[color:var(--tutorial-accent,var(--highlight))]" />
          <span>
            {tutorial.title} · {progress}
          </span>
        </p>
        <button
          type="button"
          data-slot="tutorial-close"
          aria-label={labels.close}
          onClick={onClose}
          className="-mt-1 -mr-1 cursor-pointer rounded-xs p-1 text-muted-foreground opacity-80 outline-none transition-opacity hover:opacity-100 focus-visible:ring-[3px] focus-visible:ring-highlight/50"
        >
          <XIcon className="size-4" />
        </button>
      </div>
      <div aria-live="polite" className="flex flex-col gap-1.5">
        <Title {...(titleId ? { id: titleId } : {})} className="text-base font-semibold leading-snug">
          {step.title}
        </Title>
        {step.body != null && <div className="text-sm leading-relaxed text-foreground/85">{step.body}</div>}
        {step.extra != null && <div className="pt-1 text-sm">{step.extra}</div>}
      </div>
      {total > 1 && (
        <div
          data-slot="tutorial-progress"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index + 1}
          aria-valuetext={progress}
          className="flex gap-1 pt-1"
        >
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={cn(
                "h-[2px] flex-1 rounded-full",
                i <= index ? "bg-[color:var(--tutorial-accent,var(--highlight))]" : "bg-foreground/20"
              )}
            />
          ))}
        </div>
      )}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          data-slot="tutorial-skip"
          onClick={onSkip}
          className="cursor-pointer rounded-xs text-xs text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-highlight/50"
        >
          {labels.skip}
        </button>
        <div className="ml-auto flex items-center gap-1">
          {index > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={onBack}>
              {labels.back}
            </Button>
          )}
          {waiting ? (
            <span data-slot="tutorial-your-turn" className="inline-flex h-8 items-center gap-2 px-3 text-sm">
              <span
                aria-hidden="true"
                className="tutorial-turn-dot inline-block size-2 rounded-full bg-[color:var(--tutorial-accent,var(--highlight))]"
              />
              {labels.yourTurn}
            </span>
          ) : (
            <Button type="button" size="sm" onClick={onNext}>
              {last ? labels.finish : labels.next}
            </Button>
          )}
        </div>
      </div>
    </div>
  )

  if (sheet) {
    return (
      <div data-slot="tutorial-card" data-sheet="" className={className}>
        <div aria-hidden="true" className="mx-auto mt-2 h-1 w-10 rounded-full bg-foreground/20" />
        {content}
      </div>
    )
  }
  return (
    <div
      data-slot="tutorial-card"
      className={cn("w-[340px] max-w-[calc(100vw-32px)] rounded-md bg-popover p-3 text-popover-foreground shadow-md", className)}
    >
      {/* Full-strength bracket in the tutorial ink: the card has no border, so this is its edge. */}
      <TwoCornerCard color={ACCENT} className="[--corner-card-corner-strength:100%]">
        {content}
      </TwoCornerCard>
    </div>
  )
}

/**
 * The card's layer never moves focus, and clicks outside it (on the target, anywhere on the page)
 * never close it. Escape closes it like any library popover: the same as its close button.
 */
const keepOpen = {
  onOpenAutoFocus: (e: Event) => e.preventDefault(),
  onCloseAutoFocus: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
}

/**
 * Phone: the library's non-modal sheet at the bottom, with the target scrolled into the space above
 * it; at the top instead when the target sits at the bottom of a page that can't scroll further.
 */
function SheetPlacement({
  target,
  box,
  container,
  card,
  onEscape,
}: {
  target: HTMLElement | null
  box: Box | null
  container?: HTMLElement | null
  card: (Title: TitleComponent) => React.ReactNode
  onEscape: () => void
}) {
  const [node, setNode] = React.useState<HTMLDivElement | null>(null)
  const [height, setHeight] = React.useState(0)
  React.useLayoutEffect(() => {
    if (!node) return
    const measure = () => setHeight(node.getBoundingClientRect().height)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])

  React.useEffect(() => {
    if (!target || !height) return
    const prevBottom = target.style.scrollMarginBottom
    const prevTop = target.style.scrollMarginTop
    target.style.scrollMarginBottom = `${height + GAP_PX}px`
    target.style.scrollMarginTop = `${GAP_PX}px`
    target.scrollIntoView({ block: "nearest", behavior: "smooth" })
    return () => {
      target.style.scrollMarginBottom = prevBottom
      target.style.scrollMarginTop = prevTop
    }
  }, [target, height])

  const viewport = typeof window === "undefined" ? 0 : window.innerHeight
  const atTop = !!box && !!height && box.top + box.height > viewport - height - GAP_PX / 2 && box.top > height

  return (
    <Sheet open modal={false} onOpenChange={(open) => !open && onEscape()}>
      <SheetContent
        ref={setNode}
        side={atTop ? "top" : "bottom"}
        overlay={false}
        showClose={false}
        container={container}
        aria-describedby={undefined}
        data-slot="tutorial-sheet"
        data-edge={atTop ? "top" : "bottom"}
        style={LAYER_STYLE}
        className={cn(
          "gap-0 bg-popover text-popover-foreground",
          atTop ? "rounded-b-xl pt-[env(safe-area-inset-top)]" : "rounded-t-xl pb-[env(safe-area-inset-bottom)]"
        )}
        {...keepOpen}
      >
        {card(SheetTitle)}
      </SheetContent>
    </Sheet>
  )
}

/**
 * The closed card: a small pill in a corner (bottom right; on a phone, centred at the bottom). An app
 * with a bar at the bottom of the screen sets `--tutorial-pill-bottom` to lift it above the bar.
 * Pressing it opens the card again.
 */
function TutorialPill({
  tutorial,
  focus,
  index,
  total,
  progress,
  label,
  sheet,
  container,
  onOpen,
}: {
  tutorial: Tutorial
  /** Take the focus when it appears (the card it replaces had it). */
  focus: boolean
  index: number
  total: number
  progress: string
  label: string
  sheet: boolean
  container?: HTMLElement | null
  onOpen: () => void
}) {
  const button = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    if (focus) button.current?.focus({ preventScroll: true })
  }, [focus])
  return (
    <Portal container={container ?? undefined} asChild>
      <div
        data-slot="tutorial-pill"
        className={cn(
          "fixed",
          sheet
            ? "left-1/2 -translate-x-1/2 bottom-[calc(var(--tutorial-pill-bottom,16px)+env(safe-area-inset-bottom))]"
            : "right-6 bottom-[var(--tutorial-pill-bottom,24px)]"
        )}
        style={LAYER_STYLE}
      >
        <button
          ref={button}
          type="button"
          aria-label={label}
          onClick={onOpen}
          className="block cursor-pointer rounded-md bg-popover text-popover-foreground shadow-md outline-none focus-visible:ring-[3px] focus-visible:ring-highlight/50"
        >
          <TwoCornerCard color={ACCENT} className="[--corner-card-corner-strength:100%]">
            <span className="flex items-center gap-2.5 whitespace-nowrap px-3 py-2 text-sm">
              {/* The Tutorials icon (the apps' Tutorials page), so the pill reads as a tutorial. */}
              <GraduationCapIcon aria-hidden="true" className="size-4 shrink-0 text-[color:var(--tutorial-accent,var(--highlight))]" />
              <span className="font-semibold">{tutorial.title}</span>
              <span className="text-muted-foreground">{progress}</span>
              {!sheet && total > 1 && (
                <span aria-hidden="true" className="flex gap-0.5">
                  {Array.from({ length: total }, (_, i) => (
                    <span
                      key={i}
                      className={cn(
                        "h-[2px] w-2.5 rounded-full",
                        i <= index ? "bg-[color:var(--tutorial-accent,var(--highlight))]" : "bg-foreground/20"
                      )}
                    />
                  ))}
                </span>
              )}
            </span>
          </TwoCornerCard>
        </button>
      </div>
    </Portal>
  )
}

/** First shown step at or after `from` (a position in the full list); the last shown one past the end. */
function shownFrom(all: readonly TutorialStep[], from: number): TutorialStep | null {
  for (let i = Math.max(from, 0); i < all.length; i += 1) if (!all[i].hidden) return all[i]
  for (let i = all.length - 1; i >= 0; i -= 1) if (!all[i].hidden) return all[i]
  return null
}

function TutorialRunner({
  tutorial,
  initialStep = 1,
  labels,
  onStep,
  onFinish,
  onSkip,
  onClose,
  onReopen,
  container,
  className,
}: TutorialRunnerProps) {
  const all = tutorial.steps
  const shown = React.useMemo(() => all.filter((s) => !s.hidden), [all])
  const [currentId, setCurrentId] = React.useState(() => shownFrom(all, initialStep - 1)?.id ?? null)
  // Furthest position (full list) this run reached: steps before it show Next even when they wait.
  const [reached, setReached] = React.useState(() => {
    const first = shownFrom(all, initialStep - 1)
    return first ? all.indexOf(first) : 0
  })
  const [ended, setEnded] = React.useState(false)
  // Ends the run once. Window events land outside React's render, so two in one tick both see the
  // last step before the state flushes: the ref keeps onFinish (or a close after it) from firing twice.
  const endedRef = React.useRef(false)
  const end = React.useCallback((report: ((step: number) => void) | undefined, step: number) => {
    if (endedRef.current) return
    endedRef.current = true
    setEnded(true)
    report?.(step)
  }, [])
  const sheet = useViewportBelow(SHEET_BELOW_PX)
  const titleId = React.useId()

  const callbacks = React.useRef({ onStep, onFinish, onSkip, onClose, onReopen })
  callbacks.current = { onStep, onFinish, onSkip, onClose, onReopen }
  // Closed to the pill: the run goes on (steps still listen), only the card is out of the way.
  const [minimized, setMinimized] = React.useState(false)
  const pillFocus = React.useRef(false)

  // The current step; when it becomes hidden (or leaves the list), the next shown one takes its place.
  // Last known position of the current step, for when its id leaves the list (steps rebuilt).
  const lastPosition = React.useRef(Math.max(initialStep - 1, 0))
  const found = all.findIndex((s) => s.id === currentId)
  const savedAt = found >= 0 ? found : lastPosition.current
  const current = found >= 0 && !all[found].hidden ? all[found] : shownFrom(all, savedAt)
  if (current) lastPosition.current = all.indexOf(current)
  const position = current ? all.indexOf(current) : -1
  const index = current ? shown.indexOf(current) : -1
  const total = shown.length
  React.useEffect(() => {
    if (current && current.id !== currentId) setCurrentId(current.id)
  }, [current, currentId])

  const target = useTutorialTarget(current?.target)
  const waits = current?.waitFor ? (typeof current.waitFor === "string" ? [current.waitFor] : current.waitFor) : []
  const waiting = waits.length > 0 && position >= reached

  React.useEffect(() => {
    if (!ended && position >= 0) callbacks.current.onStep?.(position + 1)
  }, [position, ended])

  const goNext = React.useCallback(() => {
    if (index < 0) return
    const next = shown[index + 1]
    if (!next) {
      end(callbacks.current.onFinish, position + 1)
      return
    }
    setCurrentId(next.id)
    setReached((r) => Math.max(r, all.indexOf(next)))
  }, [all, shown, index, position, end])

  // "Your turn": the app reports the thing was done. Only while waiting: a step already passed moves
  // on with Next alone.
  const waitKey = waiting ? waits.join("|") : ""
  React.useEffect(() => {
    if (!waitKey || ended) return
    const names = new Set(waitKey.split("|"))
    const onEvent = (event: Event) => {
      const name = (event as CustomEvent<{ name?: string }>).detail?.name
      if (name && names.has(name)) goNext()
    }
    window.addEventListener(TUTORIAL_EVENT, onEvent)
    return () => window.removeEventListener(TUTORIAL_EVENT, onEvent)
  }, [waitKey, ended, goNext])

  // Light the target: the attribute carries the attention breathe in the tutorial accent (effects.css).
  React.useEffect(() => {
    if (!target || ended || minimized) return
    target.setAttribute("data-tutorial-target", "")
    return () => target.removeAttribute("data-tutorial-target")
  }, [target, ended, minimized])
  const box = useBox(target && !ended && !minimized && sheet ? target : null)

  // Desktop: keep the target on screen when the step changes.
  React.useEffect(() => {
    if (!sheet && target && !minimized) target.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [sheet, target, minimized])

  const anchorRef = React.useMemo(() => ({ current: target }), [target])

  if (ended || !current) return null

  const close = () => {
    // The pill takes the focus only when the card had it (Escape or its close button), never from
    // somewhere else on the page.
    const active = typeof document === "undefined" ? null : document.activeElement
    pillFocus.current = !!active?.closest('[data-slot="tutorial-card"]') || active === document.body
    setMinimized(true)
    callbacks.current.onClose?.(position + 1)
  }
  const reopen = () => {
    setMinimized(false)
    callbacks.current.onReopen?.(position + 1)
  }
  const progress = labels.progress ? labels.progress(index + 1, total) : `${index + 1} / ${total}`

  if (minimized) {
    return (
      <TutorialPill
        tutorial={tutorial}
        focus={pillFocus.current}
        index={index}
        total={total}
        progress={progress}
        label={labels.reopen ?? (typeof tutorial.title === "string" ? `${tutorial.title} · ${progress}` : progress)}
        sheet={sheet}
        container={container}
        onOpen={reopen}
      />
    )
  }
  const card = (Title: TitleComponent = "h2") => (
    <TutorialCard
      tutorial={tutorial}
      step={current}
      index={index}
      total={total}
      waiting={waiting}
      labels={labels}
      titleId={Title === "h2" ? titleId : undefined}
      Title={Title}
      sheet={sheet}
      className={className}
      onBack={() => {
        const prev = shown[index - 1]
        if (prev) setCurrentId(prev.id)
      }}
      onNext={goNext}
      onSkip={() => end(callbacks.current.onSkip, position + 1)}
      onClose={close}
    />
  )

  return (
    <>
      {sheet ? (
        <SheetPlacement target={target} box={box} container={container} card={card} onEscape={close} />
      ) : target ? (
        <Popover open modal={false} onOpenChange={(open) => !open && close()}>
          <PopoverAnchor virtualRef={anchorRef as React.RefObject<HTMLElement>} />
          <PopoverContent
            data-slot="tutorial-popover"
            container={container}
            side={current.side ?? "bottom"}
            align="start"
            sideOffset={GAP_PX}
            collisionPadding={GAP_PX}
            aria-labelledby={titleId}
            style={LAYER_STYLE}
            className="w-auto rounded-none bg-transparent p-0 shadow-none"
            {...keepOpen}
          >
            {card()}
          </PopoverContent>
        </Popover>
      ) : (
        // No target on screen (an intro step, or the element isn't mounted yet): bottom-right corner.
        <Portal container={container ?? undefined} asChild>
          <div
            role="dialog"
            aria-modal="false"
            aria-labelledby={titleId}
            data-slot="tutorial-corner"
            className="fixed right-6 bottom-6"
            style={LAYER_STYLE}
          >
            {card()}
          </div>
        </Portal>
      )}
    </>
  )
}

export { TutorialRunner }
