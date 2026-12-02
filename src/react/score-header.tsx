"use client"

import {
  ChevronDown,
  EllipsisVertical,
  MessageCircle,
  Route,
  RouteOff,
  Timer,
  TimerOff,
} from "lucide-react"
import * as React from "react"

import { Avatar, AvatarFallback, AvatarImage } from "./avatar"
import { Button } from "./button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "./dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"
import { cn } from "./utils"

export interface ScoreHeaderPlayer {
  id: string
  name: string
  avatarUrl?: string | null
  /** Two initials shown until the avatar image loads. Derived from `name` when omitted. */
  fallback?: string
}

export interface ScoreHeaderSection {
  id: string
  name: string
  durationMs: number
  /** The players this section of the score lets play. */
  players: readonly ScoreHeaderPlayer[]
}

export interface ScoreHeaderLabels {
  /** Accessible name for the section rail. */
  progress: string
  /** Hold the score where it is. */
  hold: string
  /** Let a held score run again. */
  release: string
  /** Everything reachable — the score stops assigning who plays what. */
  free: string
  /** Reads out the free toggle's state in the folded list: on. */
  freeOn: string
  /** Reads out the free toggle's state in the folded list: off. */
  freeOff: string
  /** Room chat. */
  chat: string
  /** Opens the folded section list on a phone. */
  more: string
  /** Precedes the players of the section that comes after this one. */
  next: string
}

/**
 * A control the HOST puts in the bar — the seam that keeps the bar composable.
 *
 * The bar's own controls are score controls: they read the score's state, which is why they stay
 * built in. Anything that is not about the score (a dice that re-deals the room's hand, say) is one
 * of these, so adding, reordering or dropping it is an app edit rather than a library release.
 */
export interface ScoreHeaderAction {
  /** Stable across renders — the bar keys the control by it. */
  id: string
  /** Accessible name, and the control's tooltip unless `tooltip` overrides it. */
  label: string
  icon: React.ReactNode
  onClick?: () => void
  /** A toggle's state. Leave unset for a control that is not one — it stays out of the a11y tree. */
  pressed?: boolean
  disabled?: boolean
  /**
   * The one glyph-colour utility for this control, e.g. an accent while pressed. Scope it to the
   * icon — `[&_svg]:text-…`, not a bare `text-…` — so it colours the glyph itself rather than the
   * button, which is the only way it survives the pressed state.
   */
  glyph?: string
  /** Replaces the native tooltip; `""` removes it. */
  tooltip?: string
  /**
   * Left out of the bar entirely — not dimmed, not disabled, absent.
   *
   * Saying it here rather than splicing the array keeps the host's own indices steady as a control
   * comes and goes, which is what lets the list be written once as a literal instead of assembled
   * conditionally. It is not what keeps the bar stable: the actions render as ONE keyed child slot
   * in a fixed position, so whatever happens inside it never re-keys the bar's own controls.
   */
  hidden?: boolean
}

/**
 * The name of what is playing — a collection, a queue — at the bar's leading edge.
 *
 * It is the one thing the bar shows with or without a score, which is what lets a studio keep a
 * single header: the name alone while nothing is scored, the name plus the score once one runs.
 */
export interface ScoreHeaderTitle {
  name: string
  /**
   * The menu the name opens — `DropdownMenuItem`s and friends. Leave it out and the name is plain
   * text rather than a control that opens nothing.
   */
  menu?: React.ReactNode
  /** Extra classes for the menu's portalled surface. */
  menuContentClassName?: string
}

interface ScoreHeaderShellProps extends Omit<React.ComponentProps<"div">, "children" | "title"> {
  title?: ScoreHeaderTitle
  /**
   * The host's controls that have to BE a trigger (a popover, a menu): `ScoreHeaderControl`s, so they
   * match the bar. With no score they sit in the trailing corner and the title stays centred; with a
   * score they follow `actions`, and chat still keeps the corner.
   */
  trailing?: React.ReactNode
}

export interface ScoreHeaderScoreProps extends ScoreHeaderShellProps {
  sections: readonly ScoreHeaderSection[]
  /** Everyone in the room — shown in place of a section's own players while `free` is on. */
  roomPlayers?: readonly ScoreHeaderPlayer[]
  /** Position within the whole score. */
  positionMs: number
  running: boolean
  free: boolean
  /** False for anyone who cannot steer the score: the score controls dim and stop responding. */
  canControl?: boolean
  labels: ScoreHeaderLabels
  onTogglePaused?: () => void
  onToggleFree?: () => void
  onOpenChat?: () => void
  /** Unread chat lines — the bar carries the badge once it owns the bubble. */
  chatUnread?: number
  /**
   * The host's own controls, in the order given, between the score controls and chat. Chat keeps
   * the trailing corner by construction — it is the bar's own last control, not the last item, so
   * no host can take that corner off it by appending one more action.
   *
   * Budget one or two visible at a time. Each is a fixed 24px that never shrinks, while the section
   * name beside them is the only thing here that gives way — so on a narrow phone a crowded cluster
   * does not overflow, it quietly truncates the bar's primary readout to nothing. The bar picks its
   * layout from its own width and cannot know how many are coming, so this is the host's call.
   */
  actions?: readonly ScoreHeaderAction[]
  /**
   * The folded section list opened or closed. It only exists in the phone layout, where it hangs
   * from the same corner as anything else the bar opens — so a host that owns a panel there (a chat
   * rail hanging off the bubble beside it) closes that panel on open, rather than letting the two
   * stack on top of each other. The bar cannot do it itself: it does not render the other panel.
   */
  onMoreOpenChange?: (open: boolean) => void
  /** Extra classes for the folded section list's portalled surface. */
  moreContentClassName?: string
}

/**
 * No score at all — `sections` left out, not merely empty. The bar is then the title alone, at the
 * same height the scored bar would be, so a host's reserved strip does not jump when a score starts.
 */
export interface ScoreHeaderTitleOnlyProps extends ScoreHeaderShellProps {
  sections?: undefined
  title: ScoreHeaderTitle
}

export type ScoreHeaderProps = ScoreHeaderScoreProps | ScoreHeaderTitleOnlyProps

/** Below this the bar folds to the current section alone and its progress becomes its bottom edge. */
const PHONE_PX = 720
/** Above this every section is named. */
const ALL_NAMES_PX = 1100
/** Above this the sections either side of the current one are named, and the elapsed clock shows. */
const NEAR_NAMES_PX = 900
/** More than four players in one section and the fourth slot becomes a counter. */
const MAX_AVATARS = 4
const MINUTE_MS = 60_000
const CAUTION_MS = 30_000
/** The hairline of ground between one section and the next. Keep in step with the rail's `gap-`. */
const SECTION_GAP_PX = 3

function formatTime(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

/**
 * Layout effects run before the browser paints; plain effects run after. The bar picks its layout
 * from its own width, so measuring in a plain effect would let a phone paint one frame of the
 * desktop rail before folding. On the server there is nothing to measure and no paint to beat.
 */
const useMeasureEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect

/** The bar reads its own width, so one component serves the room, the phone and the composer. */
function useElementWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [width, setWidth] = React.useState(0)

  useMeasureEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === "undefined") return
    setWidth(el.getBoundingClientRect().width)
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      setWidth(entry.borderBoxSize?.[0]?.inlineSize ?? el.getBoundingClientRect().width)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])

  return width
}

/**
 * Colour is time, not identity: green above a minute, amber under a minute, red under thirty
 * seconds, carried by both the number and the fill so it reads from the corner of the eye. A held
 * score drains to muted — that is the only change holding makes.
 */
function urgencyText(remainingMs: number, running: boolean): string {
  if (!running) return "text-foreground/50"
  if (remainingMs > MINUTE_MS) return "text-success"
  if (remainingMs > CAUTION_MS) return "text-warning"
  return "text-destructive"
}

function urgencyFill(remainingMs: number, running: boolean): string {
  if (!running) return "bg-foreground/50"
  if (remainingMs > MINUTE_MS) return "bg-success"
  if (remainingMs > CAUTION_MS) return "bg-warning"
  return "bg-destructive"
}

function initials(player: ScoreHeaderPlayer): string {
  return player.fallback || player.name.slice(0, 2).toUpperCase()
}

/**
 * The xPlorers a section grants, as overlapping circles — the circle is the xPlorer's own shape, so
 * a player can never be mistaken for a track or a world.
 */
function PlayerStack({
  players,
  dim,
  label,
}: {
  players: readonly ScoreHeaderPlayer[]
  dim?: boolean
  label?: string
}) {
  if (players.length === 0) return null
  const overflow = players.length > MAX_AVATARS ? players.length - (MAX_AVATARS - 1) : 0
  const shown = overflow ? players.slice(0, MAX_AVATARS - 1) : players

  return (
    <span
      data-slot="score-header-players"
      className={cn("flex shrink-0 items-center pl-[11px]", dim && "opacity-50")}
    >
      {label ? (
        <span className="pr-2 text-[9px] tracking-[0.06em] text-foreground/40">{label}</span>
      ) : null}
      <span className="flex -space-x-[5px]">
        {shown.map((player) => (
          <Avatar key={player.id} size={16} className="border border-background">
            {player.avatarUrl ? <AvatarImage src={player.avatarUrl} alt="" /> : null}
            {/* --muted is the page ground in both themes, so the disc needs its own fill to read. */}
            <AvatarFallback className="bg-foreground/25 text-[7px] font-medium text-foreground">
              {initials(player)}
            </AvatarFallback>
          </Avatar>
        ))}
        {overflow ? (
          <span className="flex size-4 items-center justify-center rounded-full border border-background bg-foreground/25 text-[7px] font-medium text-foreground">
            +{overflow}
          </span>
        ) : null}
      </span>
    </span>
  )
}

export type ScoreHeaderControlProps = Omit<
  React.ComponentProps<typeof Button>,
  "variant" | "size" | "aria-label"
> & {
  /** Accessible name, and — unless `title` says otherwise — the control's hover tooltip. */
  label: string
  pressed?: boolean
  /**
   * The one glyph-colour utility for this control. Defaults to the bar's own foreground. Scope it to
   * the icon — `[&_svg]:text-…`, not a bare `text-…` — so it colours the glyph rather than the
   * button, which is the only way it survives the pressed state.
   */
  glyph?: string
  /**
   * The native hover tooltip, defaulting to `label`. Pass `""` to remove it — which is what a host
   * wrapping this in its own tooltip primitive wants, or the browser's tooltip and that one both
   * appear on hover.
   */
  title?: string
}

/**
 * Every control in the bar is one of these — including the ones that are somebody else's trigger.
 * Unmatched props are forwarded (ref included), so this can sit under a Radix `asChild` trigger
 * without swallowing the wiring that makes it open anything.
 *
 * Exported because `actions` only covers a control that is a button. A host whose control has to BE
 * a trigger — a menu, a popover — renders one of these itself and still matches the bar exactly,
 * rather than re-deriving these sizes and that pressed treatment from the outside and drifting.
 */
export function ScoreHeaderControl({
  label,
  pressed,
  glyph,
  title,
  className,
  children,
  ...props
}: ScoreHeaderControlProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      aria-pressed={pressed}
      // The accessible name doubles as the hover tooltip. A native one rather than the library's,
      // because a control here may already be somebody's Radix `asChild` trigger and wrapping it in
      // a second Radix primitive is what breaks that wiring. Pass `title=""` for no tooltip.
      title={title ?? label}
      {...props}
      className={cn(
        "size-6 shrink-0 p-0 [&_svg]:size-4",
        // The bar never fills a control, so the ghost variant's pressed treatment — a solid
        // foreground fill with background-coloured content — has to go: with the fill removed it
        // would leave a black glyph on a black bar. Colour is set on the GLYPH rather than the
        // button so it beats that inherited rule outright instead of racing it in the stylesheet.
        //
        // BOTH halves of that treatment, the text colour included. The bar's own controls never felt
        // the text half because their colour lands on the `<svg>` directly, but a host reading
        // `glyph` as "a colour utility" and writing a plain `text-…` would have been overridden by
        // it while pressed — a background-coloured glyph on a background-coloured bar, i.e. gone.
        // Cancelled here so that mistake reads as an unstyled glyph rather than a missing one.
        "aria-pressed:bg-transparent dark:aria-pressed:bg-transparent",
        "aria-pressed:text-inherit dark:aria-pressed:text-inherit",
        "disabled:pointer-events-none disabled:opacity-[0.26]",
        // Exactly ONE glyph-colour utility reaches any control — two of equal weight would be
        // settled by stylesheet order rather than by intent.
        glyph ?? "[&_svg]:text-foreground",
        className
      )}
    >
      {children}
    </Button>
  )
}

/**
 * The name, and — when the host gives it one — the menu it opens. Beside a score it is `compact`: a
 * chip that gives way before the score does, since the score is what changes while you watch.
 */
function HeaderTitle({ title, compact }: { title: ScoreHeaderTitle; compact: boolean }) {
  // `shrink` in both modes: the menu's Button refuses to shrink by default, and a name that cannot
  // shrink cannot truncate — alone in the bar it would spill off both edges instead.
  const shape = cn(
    "flex h-6 min-w-0 max-w-full shrink items-center gap-1 rounded-md px-2 text-xs font-semibold text-foreground",
    compact && "max-w-[40%] bg-foreground/8"
  )
  const name = <span className="truncate">{title.name}</span>

  if (!title.menu) {
    return (
      <span data-slot="score-header-title" className={shape}>
        {name}
      </span>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          data-slot="score-header-title"
          className={cn(
            shape,
            "gap-1 font-semibold has-[>svg]:px-2 hover:bg-foreground/10 data-[state=open]:bg-foreground/12"
          )}
        >
          {name}
          <ChevronDown className="size-3.5 shrink-0 text-foreground/60" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={compact ? "start" : "center"}
        className={cn("min-w-[12rem]", title.menuContentClassName)}
      >
        {title.menu}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The host's trailing controls, wrapped the same way and keyed the same in every layout: the bar
 * changes layout when a score starts and when its width crosses the phone line, and a host's popover
 * open on one of these must not be closed by that.
 */
function trailingSlot(trailing: React.ReactNode, className?: string) {
  return trailing ? (
    <span key="trailing" data-slot="score-header-trailing" className={cn("flex items-center gap-1 empty:hidden", className)}>
      {trailing}
    </span>
  ) : null
}

/**
 * The room's score transport — and, when a host gives it a `title`, the header that names what is
 * playing. Leave `sections` out and it is that title alone; pass them and the score joins the same
 * bar, so a studio never stacks a name bar on top of a score bar.
 *
 * One component for both modes rather than one each: a room opens with no score and gains one, and
 * swapping components at that moment would remount the whole bar — closing a menu somebody had open
 * on the name, and dropping their focus with it.
 */
export function ScoreHeader(allProps: ScoreHeaderProps) {
  const ref = React.useRef<HTMLDivElement>(null)
  const width = useElementWidth(ref)
  const phone = width > 0 && width < PHONE_PX
  const onMoreOpenChange = allProps.sections === undefined ? undefined : allProps.onMoreOpenChange
  /**
   * The folded list exists only in the phone layout, so growing past that width unmounts the popover
   * outright — and an unmounted Radix popover never reports itself closed. Say so here, or a host
   * that shut something of its own when the list opened is stranded in that state by a rotation.
   */
  React.useEffect(() => {
    if (!phone) onMoreOpenChange?.(false)
  }, [phone, onMoreOpenChange])

  if (allProps.sections === undefined) {
    // No score: the title alone, centred, at the height the scored bar would take at this width.
    const { title, sections: _noScore, trailing, className, ...props } = allProps
    return (
      <div
        ref={ref}
        data-slot="score-header"
        data-layout="title"
        className={cn(
          // With trailing controls, three columns: the two sides are equal, so the title stays in the
          // middle of the bar however wide the controls are, and it gives way before they do. Placed
          // by grid, not by a spacer: the title stays the bar's first child, so it is the same element
          // when a score starts (a menu open on it stays open).
          trailing
            ? "grid grid-cols-[1fr_minmax(0,max-content)_1fr] items-center bg-background px-2 text-foreground [&>[data-slot=score-header-title]]:col-start-2 [&>[data-slot=score-header-title]]:row-start-1"
            : "flex items-center justify-center bg-background px-2 text-foreground",
          phone ? "h-8" : "h-10",
          className
        )}
        {...props}
      >
        <HeaderTitle title={title} compact={false} />
        {trailingSlot(trailing, "col-start-3 row-start-1 justify-self-end")}
      </div>
    )
  }

  const {
    sections,
    title,
    roomPlayers = [],
    positionMs,
    running,
    free,
    canControl = false,
    labels,
    onTogglePaused,
    onToggleFree,
    onOpenChat,
    chatUnread = 0,
    actions = [],
    trailing,
    onMoreOpenChange: _reportedAbove,
    moreContentClassName,
    className,
    ...props
  } = allProps
  const namedScope = width >= ALL_NAMES_PX ? "all" : width >= NEAR_NAMES_PX ? "near" : "current"
  const showElapsed = width >= NEAR_NAMES_PX

  const durations = sections.map((section) => Math.max(0, section.durationMs))
  const totalMs = durations.reduce((sum, duration) => sum + duration, 0)
  /**
   * The shares already add up to the whole rail, so the gaps between them have to come out of the
   * sections rather than be added on top — otherwise a long score pushes the rail wider than the
   * bar and slides the clock and the controls off the end. Each section gives back an equal slice
   * of the total gap, which leaves the sum exactly 100% however many sections there are.
   */
  const gapShare =
    sections.length > 1 ? (SECTION_GAP_PX * (sections.length - 1)) / sections.length : 0
  const safePosition = Math.min(totalMs, Math.max(0, positionMs))

  // A score that has not resolved to any length yet is at its BEGINNING, not its end. Seeding the
  // cursor at the last section is right for a finished score, but with every duration zero the
  // test below never passes and the bar would light its final section on the first frame.
  let cursor = 0
  let activeIndex = totalMs > 0 ? sections.length - 1 : 0
  for (let index = 0; index < sections.length; index += 1) {
    cursor += durations[index]
    if (safePosition < cursor) {
      activeIndex = index
      break
    }
  }
  const activeStart = durations.slice(0, activeIndex).reduce((sum, duration) => sum + duration, 0)
  const activeDuration = durations[activeIndex] ?? 0
  const sectionElapsed = Math.max(0, safePosition - activeStart)
  const sectionRemaining = Math.max(0, activeDuration - sectionElapsed)
  const sectionProgress = activeDuration ? Math.min(100, (sectionElapsed / activeDuration) * 100) : 0
  const timeText = urgencyText(sectionRemaining, running)
  const timeFill = urgencyFill(sectionRemaining, running)

  /** Free lifts the score's assignment, so the section shows the whole room instead. */
  const playersOf = (index: number) =>
    free && index === activeIndex && roomPlayers.length > 0
      ? roomPlayers
      : (sections[index]?.players ?? [])

  const holdControl = onTogglePaused ? (
    <ScoreHeaderControl
      label={running ? labels.hold : labels.release}
      pressed={!running}
      disabled={!canControl}
      onClick={onTogglePaused}
    >
      {/* Struck through while the score is held — the state, not the action. */}
      {running ? <Timer /> : <TimerOff />}
    </ScoreHeaderControl>
  ) : null

  const reachControl = onToggleFree ? (
    <ScoreHeaderControl
      label={labels.free}
      pressed={free}
      disabled={!canControl}
      onClick={onToggleFree}
      glyph={free ? "[&_svg]:text-[var(--ps-entity-orbiter)]" : undefined}
    >
      {free ? <RouteOff /> : <Route />}
    </ScoreHeaderControl>
  ) : null

  /**
   * The host's controls, built from the same primitive as the bar's own so the row reads as one
   * cluster rather than as the bar plus somebody's toolbar beside it. A hidden action is simply
   * absent — the bar never reserves a gap for a control that is not there.
   */
  const actionControls = actions
    .filter((action) => !action.hidden)
    .map((action) => (
      <ScoreHeaderControl
        key={action.id}
        label={action.label}
        title={action.tooltip}
        pressed={action.pressed}
        disabled={action.disabled}
        glyph={action.glyph}
        onClick={action.onClick}
      >
        {action.icon}
      </ScoreHeaderControl>
    ))

  const chatControl = onOpenChat ? (
    <ScoreHeaderControl label={labels.chat} onClick={onOpenChat} className="relative">
      <MessageCircle />
      {/* A dot, not a number: the count lives in the panel, the bar only says "there is something". */}
      {chatUnread > 0 ? (
        <span
          className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-success"
          aria-hidden="true"
        />
      ) : null}
    </ScoreHeaderControl>
  ) : null

  const remainingClock = (
    <time
      data-slot="score-header-remaining"
      className={cn("w-11 shrink-0 text-right text-xs tabular-nums", timeText)}
    >
      −{formatTime(sectionRemaining)}
    </time>
  )

  /** Everything the wide bar shows, folded: every section, its players, its length. */
  const foldedList = (
    <Popover onOpenChange={onMoreOpenChange}>
      <PopoverTrigger asChild>
        {/* A ScoreHeaderControl like every other control in the bar, not a bare ghost Button: the ghost
            variant leaves the glyph to whatever it inherits, and every other control here states
            its colour outright rather than depending on what the host happens to pass down. */}
        <ScoreHeaderControl label={labels.more}>
          <EllipsisVertical />
        </ScoreHeaderControl>
      </PopoverTrigger>
      <PopoverContent align="end" className={cn("w-[19rem] p-0", moreContentClassName)}>
        <ul className="flex flex-col">
          {sections.map((section, index) => {
            const active = index === activeIndex
            return (
              <li
                key={section.id}
                aria-current={active ? "step" : undefined}
                className="flex h-[34px] items-center gap-2.5 px-3"
              >
                <span
                  className={cn(
                    "w-[74px] shrink-0 truncate text-xs",
                    active ? "font-semibold text-foreground" : "text-foreground/40"
                  )}
                >
                  {section.name}
                </span>
                <PlayerStack players={playersOf(index)} dim={!active} />
                <span className="flex-1" />
                {active ? (
                  <span className={cn("text-[11px] tabular-nums", timeText)}>
                    −{formatTime(sectionRemaining)}
                  </span>
                ) : null}
                <span className="text-[11px] tabular-nums text-foreground/40">
                  {formatTime(durations[index])}
                </span>
              </li>
            )
          })}
        </ul>
        {onToggleFree ? (
          <button
            type="button"
            aria-pressed={free}
            disabled={!canControl}
            onClick={onToggleFree}
            className={cn(
              "flex h-11 w-full items-center gap-2.5 px-3 text-left",
              "[&_svg]:size-[15px] [&_svg]:shrink-0",
              "disabled:pointer-events-none disabled:opacity-[0.26]",
              free && "[&_svg]:text-[var(--ps-entity-orbiter)]"
            )}
          >
            {free ? <RouteOff /> : <Route />}
            <span className="flex-1 text-xs">{labels.free}</span>
            <span className="text-[11px] text-foreground/45">
              {free ? labels.freeOn : labels.freeOff}
            </span>
          </button>
        ) : null}
      </PopoverContent>
    </Popover>
  )

  if (phone) {
    const nextPlayers = playersOf(activeIndex + 1)
    return (
      <div
        ref={ref}
        data-slot="score-header"
        data-layout="phone"
        className={cn(
          "relative flex h-8 items-center gap-2 bg-background px-2 text-foreground",
          className
        )}
        {...props}
      >
        {title ? <HeaderTitle title={title} compact /> : null}
        <span className="flex min-w-0 flex-1 items-center">
          <span className="truncate text-[11px] font-semibold">{sections[activeIndex]?.name}</span>
          <PlayerStack players={playersOf(activeIndex)} />
        </span>
        {remainingClock}
        <PlayerStack players={nextPlayers} dim label={labels.next} />
        {holdControl}
        {actionControls}
        {trailingSlot(trailing)}
        {chatControl}
        {foldedList}
        {/* The progress is the header's own bottom edge, so the bar costs no vertical space. */}
        <span
          className="absolute -inset-x-px -bottom-px h-0.5 bg-foreground/24"
          aria-label={labels.progress}
        >
          <span
            className={cn("block h-0.5", timeFill)}
            style={{ width: `${sectionProgress}%` }}
            aria-hidden="true"
          />
        </span>
      </div>
    )
  }

  return (
    <div
      ref={ref}
      data-slot="score-header"
      data-layout="bar"
      className={cn(
        "flex h-10 items-center gap-2.5 bg-background px-3 text-foreground",
        className
      )}
      {...props}
    >
      {title ? <HeaderTitle title={title} compact /> : null}
      {showElapsed ? (
        <time
          data-slot="score-header-elapsed"
          className="w-[38px] shrink-0 text-xs tabular-nums text-foreground/50"
        >
          {formatTime(sectionElapsed)}
        </time>
      ) : null}

      {/* Nothing in the rail is pressable — the score decides when a section ends, the rail reports. */}
      <div
        data-slot="score-header-rail"
        className="flex h-[22px] min-w-0 flex-1 items-center gap-[3px]"
        aria-label={labels.progress}
      >
        {sections.map((section, index) => {
          const active = index === activeIndex
          const named =
            namedScope === "all" ||
            (namedScope === "near" && Math.abs(index - activeIndex) <= 1) ||
            active
          return (
            <div
              key={section.id}
              data-slot="score-header-section"
              aria-current={active ? "step" : undefined}
              className={cn(
                "relative flex h-[22px] min-w-0 items-center justify-center overflow-hidden whitespace-nowrap",
                active
                  ? "text-foreground"
                  : cn(
                      "border-b-[3px] border-foreground/14",
                      index < activeIndex ? "text-foreground/55" : "text-foreground/38"
                    )
              )}
              style={{
                width: `max(0px, ${totalMs ? (durations[index] / totalMs) * 100 : 0}% - ${gapShare}px)`,
              }}
            >
              {named ? (
                <span className={cn("truncate text-[11px]", active && "font-semibold")}>
                  {section.name}
                </span>
              ) : null}
              <PlayerStack players={playersOf(index)} dim={!active} />
              {active ? (
                <span className="absolute inset-x-0 bottom-0 h-[3px] bg-foreground/26" aria-hidden="true">
                  <span
                    className={cn("block h-[3px]", timeFill)}
                    style={{ width: `${sectionProgress}%` }}
                  />
                </span>
              ) : null}
            </div>
          )
        })}
      </div>

      {remainingClock}
      {holdControl}
      {reachControl}
      {actionControls}
      {trailingSlot(trailing)}
      {chatControl}
    </div>
  )
}
