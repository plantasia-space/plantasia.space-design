"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { ChevronDown, ChevronUp } from "lucide-react"

import { cn } from "./utils"

/**
 * CornerButton — a ghost icon button that frames itself with the brand corner
 * brackets, ported from the EW Studio dock (`dockButton.js`) into the shared
 * library so any app (Studio, Orbiters, dashboard) can use it as a normal button.
 *
 * Two kinds, same look:
 *   • `kick`   — momentary action (Stop, Play, Volume). The brackets flash in the
 *                active ink on release, then fade. Fires `onClick`.
 *   • `toggle` — holds an on/off state (Lock, Segment). When on, the brackets pin
 *                framed in the active ink and the label/icon shift to it (no fill).
 *                Reflects `pressed` via `aria-pressed` and fires `onPressedChange`.
 *
 * Controlled (`pressed` + `onPressedChange`) or uncontrolled (`defaultPressed`).
 * The corner geometry + hover/press animation come from `effects.css`
 * (`[data-corner]`); the active ink is `--corner-active` (default `--foreground`
 * — full ink, on-brand for the monochrome palette; override to e.g. `var(--success)`
 * or `var(--primary)` when an on-state needs an accent).
 */
const CORNERS = ["tl", "tr", "bl", "br"] as const

/** The four brand corner-bracket spans. Drop into any relative, overflow-visible
 *  host whose styling adopts the `[data-corner]` convention (see effects.css). */
export function CornerBrackets() {
  return (
    <>
      {CORNERS.map((c) => (
        <span key={c} data-corner={c} aria-hidden="true" />
      ))}
    </>
  )
}

export type CornerLayout = "stacked" | "inline" | "icon"

/** A drop-up / drop-down menu trigger shows a small caret hinting which way its menu opens:
 *  `"up"` (drop-up, e.g. a dock/bottom-bar button whose menu opens above) or `"down"` (drop-down). */
export type CornerDropIndicator = "up" | "down"

/** Default layout: stacked (icon over label) when a label is present, icon-only
 *  otherwise. Shared by CornerButton and the SliderButton trigger. */
export function resolveCornerLayout(
  layout: CornerLayout | null | undefined,
  label: React.ReactNode
): CornerLayout {
  return layout ?? (label != null ? "stacked" : "icon")
}

/** The shared inner face of a corner-framed ghost button: optional icon, optional
 *  label, an optional drop-up/down caret, then the corner brackets. Used by both
 *  CornerButton and the SliderButton trigger so the markup lives in one place. */
export function CornerFace({
  icon,
  label,
  children,
  dropIndicator,
}: {
  icon?: React.ReactNode
  label?: React.ReactNode
  children?: React.ReactNode
  dropIndicator?: CornerDropIndicator
}) {
  const Caret = dropIndicator === "down" ? ChevronDown : ChevronUp
  return (
    <>
      {icon != null ? (
        <span aria-hidden="true" className="inline-flex items-center justify-center">
          {icon}
        </span>
      ) : null}
      {label != null ? <span>{label}</span> : null}
      {children}
      {dropIndicator ? (
        // Absolutely centred just BELOW the face so it signals "opens a menu" without reflowing the
        // icon/label stack — the icon stays aligned with sibling buttons. The host must leave a little
        // room beneath the button (the brackets host is `overflow-visible`). Inline size beats the
        // layout's `[&_svg]:size-*` rule so the caret stays small.
        <span
          aria-hidden="true"
          data-drop-indicator={dropIndicator}
          className="pointer-events-none absolute bottom-[-0.4rem] left-1/2 -translate-x-1/2 opacity-70"
        >
          <Caret strokeWidth={1.7} style={{ width: "0.7rem", height: "0.7rem" }} />
        </span>
      ) : null}
      <CornerBrackets />
    </>
  )
}

export const cornerButtonVariants = cva(
  // ghost base: transparent, no border; muted ink at rest → full ink on hover; the
  // corner spans need a relative, overflow-visible host. Active ink defaults to success.
  "relative overflow-visible inline-flex shrink-0 cursor-pointer select-none items-center justify-center " +
    "rounded-md bg-transparent font-medium outline-none transition-colors " +
    "text-[color:color-mix(in_oklch,var(--foreground)_72%,transparent)] hover:text-foreground " +
    "[--corner-color:color-mix(in_oklch,var(--foreground)_30%,transparent)] [--corner-active:var(--foreground)] " +
    "aria-pressed:text-[color:var(--corner-active)] " +
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 " +
    "focus-visible:ring-highlight/50 focus-visible:ring-[3px] " +
    "disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      layout: {
        // icon over label — the dock default
        stacked: "min-w-16 flex-col gap-1 px-2.5 py-1.5 text-[0.625rem] leading-tight [&_svg]:size-[18px]",
        // icon beside label
        inline: "h-9 flex-row gap-2 px-3 text-sm [&_svg]:size-[18px]",
        // icon only
        icon: "size-9 [&_svg]:size-5",
      },
    },
    defaultVariants: { layout: "stacked" },
  }
)

export interface CornerButtonProps
  extends Omit<React.ComponentProps<"button">, "onClick">,
    VariantProps<typeof cornerButtonVariants> {
  /** `kick` = momentary (flash on release); `toggle` = holds on/off. Default `kick`. */
  kind?: "kick" | "toggle"
  /** Controlled toggle state (kind="toggle"). */
  pressed?: boolean
  /** Uncontrolled initial toggle state (kind="toggle"). Default false. */
  defaultPressed?: boolean
  /** Fired for toggles with the next pressed value. */
  onPressedChange?: (pressed: boolean) => void
  /** Icon node (a lucide icon, the library <Icon>, or any svg). */
  icon?: React.ReactNode
  /** Optional caption shown under (stacked) / beside (inline) the icon. */
  label?: React.ReactNode
  /** Show a drop-up (`"up"`) or drop-down (`"down"`) caret under the face — for buttons that open a
   *  menu (e.g. a dock/bottom-bar trigger). Replaces app-side chevron hacks; the caret is positioned
   *  by the library so every consumer renders it identically. */
  dropIndicator?: CornerDropIndicator
  onClick?: React.MouseEventHandler<HTMLButtonElement>
}

export const CornerButton = React.forwardRef<HTMLButtonElement, CornerButtonProps>(function CornerButton({
  kind = "kick",
  pressed: pressedProp,
  defaultPressed = false,
  onPressedChange,
  icon,
  label,
  layout,
  dropIndicator,
  className,
  children,
  onClick,
  ...props
}, ref) {
  const isToggle = kind === "toggle"
  const [uncontrolled, setUncontrolled] = React.useState(defaultPressed)
  const pressed = pressedProp ?? uncontrolled
  const [flash, setFlash] = React.useState(false)
  const flashTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  React.useEffect(() => () => clearTimeout(flashTimer.current), [])

  const resolvedLayout = resolveCornerLayout(layout, label)

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e)
    if (isToggle) {
      const next = !pressed
      if (pressedProp === undefined) setUncontrolled(next)
      onPressedChange?.(next)
      return
    }
    // kick — momentary bracket flash in the active ink
    clearTimeout(flashTimer.current)
    setFlash(true)
    flashTimer.current = setTimeout(() => setFlash(false), 180)
  }

  return (
    <button
      ref={ref}
      type="button"
      data-slot="corner-button"
      data-kind={kind}
      data-flash={!isToggle && flash ? "true" : undefined}
      aria-pressed={isToggle ? pressed : undefined}
      className={cn(cornerButtonVariants({ layout: resolvedLayout }), className)}
      onClick={handleClick}
      {...props}
    >
      <CornerFace icon={icon} label={label} dropIndicator={dropIndicator}>
        {children}
      </CornerFace>
    </button>
  )
})
CornerButton.displayName = "CornerButton"
