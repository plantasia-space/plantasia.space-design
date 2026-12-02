"use client"

import * as React from "react"

import { ChevronDown } from "lucide-react"

import { CornerBrackets } from "./corner-button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "./dropdown-menu"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip"
import { cn } from "./utils"

/**
 * StepNav — the step header of a multi-step editor (a studio's Identity · Instrument · Visual ·
 * Release, or Audio · Animations · Export · Release). One button per step, in order, with the
 * current step framed by the brand corner brackets in full ink (no fill).
 *
 * - `compact` drops the labels and keeps the icons (the phone header); each step keeps its label as
 *   its accessible name and shows it in its tooltip.
 * - `collapsed` folds the steps into one button naming where you are ("Step 2 of 4 · Story"); it
 *   opens the steps as a menu. For a header too narrow for a row of steps, whose icons alone would
 *   not say which step is which. It wins over `compact`.
 * - A step's `description` is its tooltip on the full-width header.
 * - `disabled` takes a step out entirely (it can't be focused or chosen).
 * - `blockedReason` keeps a step visible and focusable but refuses it: choosing it calls
 *   `onBlockedSelect` instead of `onValueChange`, and the reason shows in its tooltip.
 *
 * Keyboard: the header is one tab stop (the current step). Arrow keys, Home and End move focus
 * between steps; Enter or Space goes to the focused step. Moving focus never changes the step on its
 * own, since leaving a step can ask the app for a confirmation.
 *
 * It is a `<nav>` whose current item carries `aria-current="step"`, not a tab list: the steps swap
 * whole layouts rather than a panel under the header.
 */
export type StepNavStep<V extends string = string> = {
  value: V
  label: string
  /** Glyph shown before the label (and alone when compact). */
  icon?: React.ReactNode
  /** Tooltip on the full-width header: what the step is for. */
  description?: React.ReactNode
  disabled?: boolean
  /** Set while the step can't be entered yet; explains why in the tooltip. */
  blockedReason?: React.ReactNode
}

export type StepNavProps<V extends string = string> = Omit<
  React.ComponentProps<"nav">,
  "onChange" | "children"
> & {
  steps: ReadonlyArray<StepNavStep<V>>
  value: V
  onValueChange: (value: V) => void
  /** Called when a blocked step is chosen, e.g. to point at what still has to be done. */
  onBlockedSelect?: (value: V) => void
  /** Icons only; labels become accessible names and tooltips. */
  compact?: boolean
  /** One button naming the current step, opening the steps as a menu. Wins over `compact`. */
  collapsed?: boolean
  /**
   * Where you are among the steps, in the app's language; the step's name follows it. `index`
   * counts from 1. Default: `Step {index} of {count}`.
   */
  positionLabel?: (at: { index: number; count: number }) => React.ReactNode
  /** Portal container for the collapsed menu (as `tooltipContainer` is for the tooltips). */
  menuContainer?: HTMLElement | null
  /** Extra classes for the collapsed menu, e.g. a theme scope for the portalled surface. */
  menuClassName?: string
  /** Portal container for the tooltips, so they inherit a themed scope rather than the page's. */
  tooltipContainer?: HTMLElement | null
  /** Extra classes for the tooltips, e.g. a theme scope for the portalled surface. */
  tooltipClassName?: string
  tooltipSide?: React.ComponentProps<typeof TooltipContent>["side"]
  /** Extra classes for each step button. */
  itemClassName?: string
}

const NAV_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"])

function StepNav<V extends string = string>({
  steps,
  value,
  onValueChange,
  onBlockedSelect,
  compact = false,
  collapsed = false,
  positionLabel,
  menuContainer,
  menuClassName,
  tooltipContainer,
  tooltipClassName,
  tooltipSide = "bottom",
  itemClassName,
  className,
  onKeyDown: onKeyDownProp,
  ...props
}: StepNavProps<V>) {
  const itemRefs = React.useRef<Array<HTMLButtonElement | null>>([])
  const focusable = steps.map((s) => !s.disabled)
  const currentIndex = steps.findIndex((s) => s.value === value)
  // The one tab stop: the current step, or the first reachable one when the current can't be focused.
  const tabStop = currentIndex >= 0 && focusable[currentIndex] ? currentIndex : focusable.indexOf(true)

  const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    onKeyDownProp?.(event)
    if (event.defaultPrevented || !NAV_KEYS.has(event.key)) return
    const from = itemRefs.current.findIndex((el) => el === document.activeElement)
    if (from < 0) return
    const order = steps.map((_, i) => i).filter((i) => focusable[i])
    if (order.length === 0) return
    const at = order.indexOf(from)
    let next: number
    if (event.key === "Home") next = order[0]
    else if (event.key === "End") next = order[order.length - 1]
    else {
      const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1
      next = order[(at + step + order.length) % order.length]
    }
    event.preventDefault()
    itemRefs.current[next]?.focus()
  }

  if (collapsed) {
    const at = Math.max(0, currentIndex)
    const current = steps[at]
    if (!current) return null
    const choose = (next: string) => {
      const step = steps.find((s) => s.value === next)
      if (!step || step.value === value) return
      if (step.blockedReason != null && step.blockedReason !== false) onBlockedSelect?.(step.value)
      else onValueChange(step.value)
    }
    return (
      <nav
        data-slot="step-nav"
        data-collapsed
        className={cn("inline-flex min-w-0 items-center", className)}
        onKeyDown={onKeyDownProp}
        {...props}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              data-slot="step-nav-trigger"
              aria-current="step"
              className={cn(
                "inline-flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-2 text-sm font-medium text-foreground outline-none cursor-pointer",
                "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
                "focus-visible:ring-highlight/50 focus-visible:ring-[3px]",
                itemClassName
              )}
            >
              {/* One row, always: the step's glyph, where you are, then the step's name while the
                  header has room for it. When it has not, the name wraps under and is clipped whole
                  (never cut mid-word): the glyph still says which step, the menu names them all. */}
              {current.icon}
              <span className="flex h-[1lh] min-w-0 flex-wrap items-baseline gap-x-1 overflow-hidden text-left">
                <span className="whitespace-nowrap">
                  {positionLabel ? positionLabel({ index: at + 1, count: steps.length }) : `Step ${at + 1} of ${steps.length}`}
                </span>{" "}
                <span className="whitespace-nowrap">· {current.label}</span>
              </span>
              <ChevronDown className="opacity-60" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" sideOffset={4} container={menuContainer} className={menuClassName}>
            <DropdownMenuRadioGroup value={value} onValueChange={choose}>
              {steps.map((step, i) => {
                const blocked = step.blockedReason != null && step.blockedReason !== false
                return (
                  <DropdownMenuRadioItem
                    key={step.value}
                    value={step.value}
                    data-slot="step-nav-menu-item"
                    data-value={step.value}
                    data-blocked={blocked || undefined}
                    disabled={step.disabled}
                    className="items-start"
                  >
                    <span className="mt-0.5 [&_svg]:size-4">{step.icon}</span>
                    <span className="flex min-w-0 flex-col">
                      <span className={blocked ? "opacity-50" : undefined}>
                        {i + 1}. {step.label}
                      </span>
                      {(blocked || step.description) && (
                        <span className="text-xs opacity-70">{blocked ? step.blockedReason : step.description}</span>
                      )}
                    </span>
                  </DropdownMenuRadioItem>
                )
              })}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>
    )
  }

  return (
    <TooltipProvider>
      <nav
        data-slot="step-nav"
        data-compact={compact || undefined}
        className={cn(
          "inline-flex items-center [--btn-corner-offset:1px] [--btn-corner-size:9px]",
          compact ? "gap-0" : "gap-0.5",
          className
        )}
        onKeyDown={onKeyDown}
        {...props}
      >
        {steps.map((step, i) => {
          const current = step.value === value
          const blocked = step.blockedReason != null && step.blockedReason !== false
          const tip = blocked ? step.blockedReason : compact ? step.label : step.description
          const button = (
            <button
              ref={(el) => {
                itemRefs.current[i] = el
              }}
              type="button"
              data-slot="step-nav-item"
              data-value={step.value}
              data-blocked={blocked || undefined}
              aria-current={current ? "step" : undefined}
              aria-disabled={blocked || undefined}
              aria-label={compact ? step.label : undefined}
              disabled={step.disabled}
              tabIndex={i === tabStop ? 0 : -1}
              onClick={() => {
                if (blocked) onBlockedSelect?.(step.value)
                else if (!current) onValueChange(step.value)
              }}
              className={cn(
                "relative overflow-visible inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-transparent py-2 text-sm font-medium outline-none transition-colors cursor-pointer",
                "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
                "focus-visible:ring-highlight/50 focus-visible:ring-[3px]",
                "text-[color:color-mix(in_oklch,var(--foreground)_38%,transparent)] hover:text-foreground",
                "aria-[current=step]:text-foreground",
                "disabled:pointer-events-none disabled:opacity-50",
                "data-[blocked]:cursor-not-allowed data-[blocked]:opacity-50 data-[blocked]:hover:text-[color:color-mix(in_oklch,var(--foreground)_38%,transparent)]",
                // px, not rem: an app may set its own root font size under the header.
                compact ? "w-[32px] px-0" : "px-4",
                itemClassName
              )}
            >
              {step.icon}
              {!compact && <span>{step.label}</span>}
              <CornerBrackets />
            </button>
          )
          // Always wrapped, so a tooltip that comes or goes (a step unblocked while focused) doesn't
          // remount the button and drop focus.
          const hasTip = tip != null && tip !== false && tip !== ""
          return (
            <Tooltip key={step.value} enabled={hasTip}>
              <TooltipTrigger asChild>{button}</TooltipTrigger>
              {hasTip && (
                <TooltipContent
                  side={tooltipSide}
                  sideOffset={4}
                  container={tooltipContainer}
                  className={tooltipClassName}
                >
                  {tip}
                </TooltipContent>
              )}
            </Tooltip>
          )
        })}
      </nav>
    </TooltipProvider>
  )
}

export { StepNav }
