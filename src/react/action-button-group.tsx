"use client"

import * as React from "react"

import { cn } from "./utils"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuShortcut,
} from "./dropdown-menu"

/**
 * ActionButtonGroup — the orbiters "corner" button-group, promoted to the shared library as a pure,
 * controlled, presentation-only control. It models BOTH corner variants as one component:
 *
 *   • cycle / menu-only  (`expandable={false}` — orbiters top corners, info & more): always a single
 *     trigger button showing the selected option's icon; a menu re-picks / toggles options.
 *   • expandable         (`expandable` + `collapsed` — orbiters bottom corners, transport &
 *     interaction): an action-stack of icon buttons when expanded; the same single-button + menu when
 *     collapsed (tight space). The collapsed trigger shows the selected option's icon.
 *
 * Each option declares how it behaves (`kind`):
 *   • "select" (default) — part of the single-selection group (`value` / `onChange`): info & interaction.
 *   • "toggle"           — independent on/off (`checked` / `onToggle`): the "more" corner's tooltips,
 *                          MIDI-learn, fullscreen. Supported in BOTH the menu and the stack buttons.
 *   • "action"           — momentary press (`onTrigger`): the "more" corner's share, transport stop/record.
 * A single group can mix kinds (the "more" corner is toggles + one action).
 *
 * It is viewport-dumb: the consumer owns the breakpoint and passes `collapsed` (orbiters already
 * computes its viewport/height state). For apps that just want auto behavior, pair it with the
 * exported `useCollapseBelow` ResizeObserver hook. There is intentionally NO media query baked in.
 *
 * Selection style mirrors orbiters (NOT a contrasting fill): an active/checked stack item is
 * transparent; its icon shifts to the highlight ink (`--abg-active`) and an underline bar
 * animates in. The menu keeps the Radix highlight (inverted row on hover / press-drag) and tints the
 * active/checked row with the same highlight ink. The library owns presentation + interaction only and
 * imports no app managers — the parent wires the emitted events.
 *
 * The collapsed/cycle menu replicates the orbiters press-drag-release gesture (press the trigger →
 * drag onto an option → release to commit) on top of Radix, while keeping Radix's click + keyboard
 * paths; picking anything closes the menu (orbiters `_hideDropdownMenu`). Icons are passed in as nodes
 * (`option.icon`, e.g. `<Icon name="…"/>`) — the component sizes and centers them via an internal slot.
 *
 * Sizing/highlight are theming hooks: `--abg-size` (button box, default 3rem) and `--abg-active`
 * (highlight ink, default the theme's `--highlight`). Override via `className`/`style` or per app.
 */
export type ActionOptionKind = "select" | "toggle" | "action"

export type ActionOption = {
  /** Stable identifier emitted via onChange/onTrigger/onToggle. */
  value: string
  /** Accessible label (menu text, button aria-label/title). */
  label: string
  /** Icon node, e.g. `<Icon name="play-circle" />`. Shown (sized + centered) in the stack button,
   *  menu row, and (when selected) the collapsed trigger. For dynamic icons (transport play↔pause)
   *  the parent just passes a different node. */
  icon?: React.ReactNode
  /** Labeled groups: the short word under the icon ("Draw", "Fold"). Default `label`. */
  short?: string
  /** A text face in place of the icon ("×2"), in the stack button and the menu row. */
  glyph?: string
  disabled?: boolean
  /** Behavior. Default "select". See the component doc. */
  kind?: ActionOptionKind
  /** On/off state for `kind="toggle"` (controlled by the parent). */
  checked?: boolean
  /** Optional DOM attributes spread onto THIS option's rendered element — the action-stack
   *  button when expanded, and the menu row when collapsed. MIDI-agnostic: the library stays
   *  unaware of automation; consumers use it to stamp a stable `id` + `data-automatable` so an
   *  option can be a per-option MIDI-learn target. Do not pass `key`/`onClick`/`value` here. */
  domProps?: Record<string, string | number | boolean | undefined>
  /** The keyboard shortcut that does the same, as people read it ("⌘Z", "A"): shown at the end of
   *  the menu row. The stack button says it in its tooltip instead (the app's hint layer). */
  shortcut?: string
}

export interface ActionButtonGroupProps {
  options: ActionOption[]
  /** Controlled selection for `kind="select"` options — shown as the collapsed trigger icon and
   *  marked active. */
  value?: string
  /** Uncontrolled initial selection (defaults to the first select option). */
  defaultValue?: string
  /** A select option's value changed (fires only when it actually differs). */
  onChange?: (value: string) => void
  /** A select/action option was activated — fires on every activation, even when the selected value
   *  is unchanged (e.g. re-pressing transport play to pause). Wire momentary actions here. */
  onTrigger?: (value: string) => void
  /** A toggle option flipped — receives the option value and its next on/off state. */
  onToggle?: (value: string, checked: boolean) => void

  /** false = cycle/menu-only (never an action stack). true = action stack when expanded, menu when
   *  collapsed. */
  expandable?: boolean
  /** Controlled collapse (only meaningful when `expandable`). Drive it from the consumer's viewport /
   *  height state, or from `useCollapseBelow`. Ignored for the cycle variant (always a menu). */
  collapsed?: boolean

  /** Menu open direction when collapsed/cycle. drop-up = "top". */
  placement?: "top" | "bottom" | "left" | "right"
  /** Menu alignment relative to the trigger. */
  align?: "start" | "center" | "end"
  /** Action-stack layout direction (expanded variant only). */
  orientation?: "horizontal" | "vertical"

  /**
   * Toolbar look: every stack button is an icon over its `short` word, and the collapsed trigger is
   * the icon over the group's `caption` with a chevron (the piano roll's bottom toolbar). Buttons grow
   * to fit the word; the menu gets the caption as its heading. Default false: square icon buttons.
   */
  labeled?: boolean
  /** Labeled: the group's name, under the collapsed trigger's icon and atop its menu ("Grid", "Edit"). */
  caption?: string
  /** A value shown beside the collapsed trigger's icon ("1/16", "Axis X"). */
  triggerText?: string

  /** Override the collapsed trigger icon (e.g. the "more" corner always shows a fixed glyph rather
   *  than the selected option's icon). */
  triggerIcon?: React.ReactNode
  /** Collapsed trigger shows the selected option's icon. Default true. */
  showSelectedAsIcon?: boolean

  /** Optional DOM attributes spread onto the COLLAPSED/cycle trigger button. MIDI-agnostic:
   *  consumers stamp a stable `id` + `data-automatable` so the cycle variant (which has no
   *  per-option stack) can be a SINGLE MIDI-learn target — e.g. a stepping source/waveform
   *  select. Ignored in the expanded action-stack layout (use `ActionOption.domProps` there). */
  triggerProps?: Record<string, string | number | boolean | undefined>

  className?: string
  style?: React.CSSProperties
  "aria-label"?: string
  /** Optional Radix Portal container for the COLLAPSED/cycle dropdown menu. Defaults to
   *  `document.body`. Pass a themed element so the portalled menu inherits that scope's tokens
   *  instead of the host document's theme (e.g. an embedding app's own theme-scope root). */
  container?: HTMLElement | null
}

// Labeled toolbar button: icon over a short word, 50px tall, as wide as the word needs, sharp corners.
const LABELED_BUTTON =
  "relative inline-flex shrink-0 flex-col items-center justify-center gap-1 bg-transparent " +
  "outline-none cursor-pointer transition-colors h-[50px] min-w-11 px-[5px] " +
  "focus-visible:ring-[3px] focus-visible:ring-highlight/50 " +
  "disabled:opacity-55 disabled:pointer-events-none"
const GLYPH_LABELED = "flex h-[18px] items-center justify-center text-[15px] leading-none tabular-nums"

const MENU_ITEM_SELECTOR = '[data-slot="action-button-group-menu-item"]'
const TRIGGER_SELECTOR = '[data-slot="action-button-group-trigger"]'

// Box + highlight defaults, overridable via className/style. The icon fills ~60% of the box and is
// centered. `--abg-active` is the active ink: the theme's highlight unless a host sets its own.
const ROOT_VARS = "[--abg-size:3rem] [--abg-active:var(--highlight)]"

// Square, transparent icon button shared by the action-stack items and the collapsed trigger — the
// orbiters look: no fill, no border; ink shifts to the highlight when active; centered icon slot.
const ICON_BUTTON =
  "relative inline-flex shrink-0 items-center justify-center rounded-md bg-transparent " +
  "outline-none cursor-pointer transition-colors size-[var(--abg-size)] " +
  "focus-visible:ring-[3px] focus-visible:ring-highlight/50 " +
  "disabled:opacity-55 disabled:pointer-events-none"

// Active/checked rows read from the highlight ink alone — the menu items carry no
// left check/dot column (toggles trail a checkmark on the right; selected rows just
// shift to the active ink), so every real icon stays flush-left and aligned.
const MENU_ITEM_CLASS = cn(
  "data-[state=checked]:text-[color:var(--abg-active)]",
  "data-[pointer-active]:bg-[color:var(--color-popover-foreground)] data-[pointer-active]:text-[color:var(--color-popover)]",
)

const kindOf = (o: ActionOption): ActionOptionKind => o.kind ?? "select"

/** Sizes + centers whatever icon node the consumer passed, forcing the inner svg (and the library
 *  <Icon> span, which defaults to size-4) to fill the slot. */
function IconSlot({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex items-center justify-center [&>*]:!size-full [&_svg]:!size-full",
        className,
      )}
    >
      {children}
    </span>
  )
}

export function ActionButtonGroup({
  options,
  value: valueProp,
  defaultValue,
  onChange,
  onTrigger,
  onToggle,
  expandable = false,
  collapsed = false,
  placement = "bottom",
  align = "center",
  orientation = "horizontal",
  triggerIcon,
  showSelectedAsIcon = true,
  triggerProps,
  labeled = false,
  caption,
  triggerText,
  className,
  style,
  container,
  "aria-label": ariaLabel,
}: ActionButtonGroupProps) {
  // Controllable selection — defaults to the first *select* option (a toggle/action-only group, e.g.
  // "more", has no selection).
  const firstSelect = options.find((o) => kindOf(o) === "select")?.value
  const [valueState, setValueState] = React.useState<string | undefined>(
    defaultValue ?? firstSelect,
  )
  const isControlled = valueProp !== undefined
  const value = isControlled ? valueProp : valueState

  const commit = React.useCallback(
    (o: ActionOption) => {
      if (o.disabled) return
      const kind = kindOf(o)
      if (kind === "toggle") {
        onToggle?.(o.value, !o.checked)
        return
      }
      if (kind === "action") {
        onTrigger?.(o.value)
        return
      }
      // select
      if (o.value !== value) {
        if (!isControlled) setValueState(o.value)
        onChange?.(o.value)
      }
      onTrigger?.(o.value)
    },
    [value, isControlled, onChange, onTrigger, onToggle],
  )

  const isActive = (o: ActionOption) => {
    const kind = kindOf(o)
    if (kind === "toggle") return !!o.checked
    if (kind === "action") return false
    return o.value === value
  }

  const selected = options.find((o) => o.value === value)
  const showStack = expandable && !collapsed

  // ---- Expanded action stack -------------------------------------------------------------------
  if (showStack) {
    return (
      <div
        role="group"
        aria-label={ariaLabel}
        data-slot="action-button-group"
        data-expanded="true"
        style={style}
        className={cn(
          ROOT_VARS,
          "inline-flex items-center gap-1",
          orientation === "vertical" && "flex-col",
          className,
        )}
      >
        {options.map((o) => {
          const active = isActive(o)
          const isAction = kindOf(o) === "action"
          return (
            <button
              key={o.value}
              type="button"
              data-slot="action-button-group-item"
              data-active={active || undefined}
              aria-pressed={isAction ? undefined : active}
              aria-label={o.label}
              title={o.label}
              disabled={o.disabled}
              onClick={() => commit(o)}
              className={cn(
                labeled ? LABELED_BUTTON : ICON_BUTTON,
                "text-muted-foreground hover:text-foreground",
                "data-[active]:text-[color:var(--abg-active)]",
              )}
              {...o.domProps}
            >
              {o.glyph ? (
                <span aria-hidden="true" className={labeled ? GLYPH_LABELED : "text-base leading-none tabular-nums"}>{o.glyph}</span>
              ) : (
                <IconSlot className={labeled ? "size-[18px]" : "size-[60%]"}>{o.icon}</IconSlot>
              )}
              {labeled && <span className="text-[10px] leading-none whitespace-nowrap">{o.short ?? o.label}</span>}
              {/* Active indicator: an underline bar that scales in (orbiters .action-stack__button::after). */}
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-x-[22%] bottom-[8%] h-0.5 origin-center rounded-full",
                  "bg-[color:var(--abg-active)] transition-[opacity,transform] duration-150",
                  active ? "opacity-100 scale-x-100" : "opacity-0 scale-x-[0.35]",
                )}
              />
            </button>
          )
        })}
      </div>
    )
  }

  // ---- Collapsed / cycle: single trigger + menu, with the press-drag-release gesture ------------
  return (
    <CollapsedMenu
      options={options}
      value={value}
      commit={commit}
      placement={placement}
      align={align}
      triggerIcon={triggerIcon ?? (showSelectedAsIcon ? selected?.icon : undefined)}
      triggerLabel={ariaLabel ?? selected?.label}
      triggerProps={triggerProps}
      labeled={labeled}
      caption={caption}
      triggerText={triggerText}
      className={className}
      style={style}
      container={container}
    />
  )
}

interface CollapsedMenuProps {
  options: ActionOption[]
  value?: string
  commit: (option: ActionOption) => void
  placement: NonNullable<ActionButtonGroupProps["placement"]>
  align: NonNullable<ActionButtonGroupProps["align"]>
  triggerIcon?: React.ReactNode
  triggerLabel?: string
  triggerProps?: ActionButtonGroupProps["triggerProps"]
  labeled?: boolean
  caption?: string
  triggerText?: string
  className?: string
  style?: React.CSSProperties
  container?: HTMLElement | null
}

function CollapsedMenu({
  options,
  value,
  commit,
  placement,
  align,
  triggerIcon,
  triggerLabel,
  triggerProps,
  labeled = false,
  caption,
  triggerText,
  className,
  style,
  container,
}: CollapsedMenuProps) {
  const [open, setOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  // The pointer gesture owns the open state while a press is in flight, so Radix's own
  // pointerdown/select handlers can't fight it (see handleOpenChange).
  const gesture = React.useRef({
    active: false,
    pointerId: -1,
    wasOpen: false,
    item: null as Element | null,
  })

  // If the component unmounts mid-press (no pointerup/cancel delivered), clear the in-flight gesture
  // state so a stale hover attribute / active flag can't leak.
  React.useEffect(() => {
    const g = gesture.current
    return () => {
      if (g.active) {
        g.item?.removeAttribute("data-pointer-active")
        g.active = false
        g.item = null
      }
    }
  }, [])

  const optionByValue = (v: string | null) =>
    v == null ? undefined : options.find((o) => o.value === v)

  const itemFromPoint = (x: number, y: number): HTMLElement | null => {
    const el = document.elementFromPoint(x, y)
    return (el?.closest(MENU_ITEM_SELECTOR) as HTMLElement | null) ?? null
  }

  const clearHover = () => {
    gesture.current.item?.removeAttribute("data-pointer-active")
    gesture.current.item = null
  }

  const handleOpenChange = (next: boolean) => {
    // During an active press the gesture is the source of truth; ignore Radix's requests.
    if (gesture.current.active) return
    setOpen(next)
  }

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return
    gesture.current = { active: true, pointerId: e.pointerId, wasOpen: open, item: null }
    try {
      triggerRef.current?.setPointerCapture(e.pointerId)
    } catch {
      /* capture is best-effort */
    }
    if (!open) setOpen(true)
    // Prevent text selection / scroll-start so the drag stays a menu gesture.
    e.preventDefault()
  }

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const g = gesture.current
    if (!g.active || e.pointerId !== g.pointerId) return
    const item = itemFromPoint(e.clientX, e.clientY)
    if (item === g.item) return
    clearHover()
    if (item && !item.hasAttribute("data-disabled")) {
      item.setAttribute("data-pointer-active", "")
      item.focus({ preventScroll: true })
      g.item = item
    }
  }

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const g = gesture.current
    if (!g.active || e.pointerId !== g.pointerId) return
    try {
      triggerRef.current?.releasePointerCapture(e.pointerId)
    } catch {
      /* no-op */
    }
    const item = itemFromPoint(e.clientX, e.clientY)
    const onTrigger = !!document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest(TRIGGER_SELECTOR)
    clearHover()
    g.active = false

    if (item && !item.hasAttribute("data-disabled")) {
      const o = optionByValue(item.getAttribute("data-value"))
      if (o) commit(o)
      setOpen(false)
    } else if (onTrigger) {
      // Released on the trigger: keep it open if this press is what opened it (so the user can
      // pick); close it if it was already open (tap-to-dismiss).
      setOpen(!g.wasOpen)
    } else {
      setOpen(false)
    }
  }

  const onPointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    const g = gesture.current
    if (!g.active || e.pointerId !== g.pointerId) return
    try {
      triggerRef.current?.releasePointerCapture(e.pointerId)
    } catch {
      /* no-op */
    }
    clearHover()
    g.active = false
  }

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange} modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          ref={triggerRef}
          type="button"
          data-slot="action-button-group-trigger"
          aria-label={triggerLabel}
          title={triggerLabel}
          style={style}
          className={cn(
            ROOT_VARS,
            labeled ? cn(LABELED_BUTTON, "px-2 text-muted-foreground hover:text-foreground data-[state=open]:bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)]") : ICON_BUTTON,
            !labeled && "text-foreground",
            className,
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          {...triggerProps}
        >
          {labeled ? (
            <>
              <span className="flex h-[18px] items-center gap-[5px]">
                <IconSlot className="size-[18px]">{triggerIcon}</IconSlot>
                {triggerText && <span className="text-xs tabular-nums whitespace-nowrap text-foreground">{triggerText}</span>}
              </span>
              {/* The chevron hangs off the caption's end: the caption itself stays centred under the icon. */}
              <span className="relative flex items-center px-[10px] text-[10px] leading-none whitespace-nowrap">
                {caption ?? triggerLabel}
                <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="absolute right-0 opacity-60" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
              </span>
            </>
          ) : (
            <IconSlot className="size-[60%]">{triggerIcon}</IconSlot>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        container={container}
        side={placement}
        align={align}
        data-slot="action-button-group-content"
        className={labeled ? "rounded-none min-w-[200px]" : undefined}
      >
        {labeled && caption && (
          <DropdownMenuLabel className="px-2.5 pt-1 pb-1.5 text-[10px] font-normal text-muted-foreground">{caption}</DropdownMenuLabel>
        )}
        {/* The RadioGroup provides Radix context for the select items; toggle (checkbox) and action
            (plain) items render alongside and manage their own state. */}
        <DropdownMenuRadioGroup
          value={value ?? ""}
          onValueChange={(v) => {
            const o = optionByValue(v)
            if (o) commit(o)
          }}
        >
          {options.map((o) => {
            const kind = kindOf(o)
            const icon = o.glyph ? (
              <span aria-hidden="true" className="w-5 shrink-0 text-center text-[13px] tabular-nums">{o.glyph}</span>
            ) : o.icon ? (
              <IconSlot className="size-5 shrink-0">{o.icon}</IconSlot>
            ) : null
            // NB: `key` must be passed as a real JSX prop, not via the spread — React does not read
            // `key` out of a spread object.
            const shared = {
              "data-slot": "action-button-group-menu-item",
              "data-value": o.value,
              "data-kind": kind,
              disabled: o.disabled,
              className: MENU_ITEM_CLASS,
              ...o.domProps,
            }

            if (kind === "toggle") {
              return (
                <DropdownMenuCheckboxItem
                  key={o.value}
                  {...shared}
                  indicator="right"
                  checked={!!o.checked}
                  // Selection is driven through `commit`; block Radix's own checked write-back.
                  onCheckedChange={() => commit(o)}
                >
                  {icon}
                  {o.label}
                  {o.shortcut ? <DropdownMenuShortcut>{o.shortcut}</DropdownMenuShortcut> : null}
                </DropdownMenuCheckboxItem>
              )
            }
            if (kind === "action") {
              return (
                <DropdownMenuItem key={o.value} {...shared} onSelect={() => commit(o)}>
                  {icon}
                  {o.label}
                  {o.shortcut ? <DropdownMenuShortcut>{o.shortcut}</DropdownMenuShortcut> : null}
                </DropdownMenuItem>
              )
            }
            return (
              <DropdownMenuRadioItem key={o.value} {...shared} indicator="none" value={o.value}>
                {icon}
                {o.label}
                {o.shortcut ? <DropdownMenuShortcut>{o.shortcut}</DropdownMenuShortcut> : null}
              </DropdownMenuRadioItem>
            )
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
