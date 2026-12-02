'use client'

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Flower2, Snail } from 'lucide-react'
import { Icon } from './icons/Icon'
import { KINGDOM_VALUES, type Kingdom } from './kingdoms'
import { Button } from './button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip'
import { cn } from './utils'

/**
 * One choosable source category — a kingdom (plantae / fungi / animalia), and by the same shape any
 * library, album or collection the catalogue grows into. Purely data: the component knows no domain.
 */
export interface KingdomOption {
  value: string
  /** Row text in the dropdown, and the tooltip on the icon variant. */
  label: string
  /** Optional glyph. Required in practice by `variant="icons"` — a row with no icon falls back to
   *  its label's first character so the strip never renders an empty button. */
  icon?: React.ComponentType<{ className?: string }>
  /** Optional second line in a dropdown row. The icon strip has no room for it and ignores it. */
  description?: string
  disabled?: boolean
}

const FungiIcon = ({ className }: { className?: string }) => <Icon name="fungi" aria-hidden className={className} />

/**
 * The one kingdom list, with each kingdom's glyph, for every surface that picks one (a release
 * form, a Studio's name and cover suggester). Names are the host's, so they translate:
 * `kingdomOptions` pairs this list with them.
 */
const KINGDOM_ICON: Record<Kingdom, React.ComponentType<{ className?: string }>> = { plantae: Flower2, fungi: FungiIcon, animalia: Snail }
export const KINGDOMS: ReadonlyArray<{ value: Kingdom; icon: React.ComponentType<{ className?: string }> }> = Object.freeze(
  KINGDOM_VALUES.map((value) => ({ value, icon: KINGDOM_ICON[value] })),
)

/** The kingdom list as `KingdomSelector` options, named by the host. */
export function kingdomOptions(label: (kingdom: Kingdom) => string): KingdomOption[] {
  return KINGDOMS.map(({ value, icon }) => ({ value, label: label(value), icon }))
}

const kingdomSelectorVariants = cva('flex items-center', {
  variants: {
    variant: {
      /** The scalable surface: one trigger, an unbounded scrollable list. */
      dropdown: 'w-full',
      /** The compact strip. Readable to about four options; past that it wraps and stops scanning. */
      icons: 'flex-wrap gap-1',
    },
    size: {
      sm: 'gap-1',
      default: 'gap-2',
    },
  },
  defaultVariants: { variant: 'dropdown', size: 'default' },
})

export interface KingdomSelectorProps
  extends Omit<React.ComponentProps<'div'>, 'onChange' | 'defaultValue'>,
    VariantProps<typeof kingdomSelectorVariants> {
  options: KingdomOption[]
  value: string
  onValueChange: (value: string) => void
  disabled?: boolean
  /** Trigger text while `value` matches no option. Dropdown only. */
  placeholder?: string
  /** Accessible name for the whole control (the trigger, or the strip's group). */
  'aria-label'?: string
  /**
   * Radix Portal container for the dropdown list. Defaults to `document.body`; pass the themed
   * scope element (e.g. the studio's forced-dark root) so the list inherits that scope's tokens
   * rather than the host document's theme.
   */
  container?: HTMLElement | null
  triggerClassName?: string
  contentClassName?: string
  /**
   * Draw the dropdown trigger as a bordered field. Off by default: this control sits in rows of
   * ghost buttons (the cropper's toolbar, a form's regenerate row), where a boxed field is the odd
   * one out. Turn it on where the selector stands alone as a form input.
   */
  bordered?: boolean
}

/**
 * Pick one source category. Two surfaces, one API:
 *
 *  - `variant="dropdown"` (the default) — the lib `Select`, one row per option with its glyph and an
 *    optional description. This is the default because the catalogue grows: a list scrolls, a strip
 *    of icons does not.
 *  - `variant="icons"` — the compact `Button variant="ghost" size="icon"` strip with a tooltip per
 *    glyph, for the few-option surfaces that already read that way.
 *
 * Controlled only: it holds no selection state, so the same value can drive a selector inside a
 * dialog and another outside it without the two drifting apart.
 */
export function KingdomSelector({
  options,
  value,
  onValueChange,
  variant = 'dropdown',
  size = 'default',
  disabled = false,
  placeholder,
  container,
  className,
  triggerClassName,
  contentClassName,
  bordered = false,
  'aria-label': ariaLabel,
  ...props
}: KingdomSelectorProps) {
  const selected = options.find((o) => o.value === value)

  if (variant === 'icons') {
    return (
      <TooltipProvider>
        <div
          data-slot="kingdom-selector"
          data-variant="icons"
          role="group"
          aria-label={ariaLabel}
          className={cn(kingdomSelectorVariants({ variant, size }), className)}
          {...props}
        >
          {options.map((option) => {
            const Icon = option.icon
            const isActive = option.value === value
            return (
              <Tooltip key={option.value}>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    data-slot="kingdom-selector-option"
                    // aria-pressed, not aria-selected: these are toggle buttons, not listbox rows.
                    aria-pressed={isActive}
                    aria-label={option.label}
                    disabled={disabled || option.disabled}
                    className={cn(
                      size === 'sm' && 'h-8 w-8',
                      isActive ? 'text-foreground' : 'text-muted-foreground',
                    )}
                    onClick={() => onValueChange(option.value)}
                  >
                    {Icon ? (
                      <Icon className="h-4 w-4" />
                    ) : (
                      <span aria-hidden="true" className="text-xs font-semibold uppercase">
                        {option.label.slice(0, 1)}
                      </span>
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent container={container}>{option.label}</TooltipContent>
              </Tooltip>
            )
          })}
        </div>
      </TooltipProvider>
    )
  }

  const SelectedIcon = selected?.icon

  return (
    <div
      data-slot="kingdom-selector"
      data-variant="dropdown"
      className={cn(kingdomSelectorVariants({ variant, size }), className)}
      {...props}
    >
      <Select value={value} onValueChange={onValueChange} disabled={disabled}>
        <SelectTrigger
          data-slot="kingdom-selector-trigger"
          aria-label={ariaLabel}
          className={cn(
            size === 'sm' && 'h-8 text-xs',
            // `border-0` alone is not enough: the trigger's base sets `border-[var(--border)]`,
            // which Tailwind v4 reads as an ambiguous WIDTH, so it can win the merge. Clearing the
            // colour too makes the result the same either way.
            !bordered && 'border-0 border-transparent bg-transparent shadow-none',
            triggerClassName,
          )}
        >
          {/* SelectValue is given explicit children, which overrides Radix's default of mirroring
              the selected item's whole ItemText into the trigger — otherwise the row's icon and
              description come along and the trigger renders the glyph twice, stacked. */}
          <span className="flex min-w-0 items-center gap-2">
            {SelectedIcon ? <SelectedIcon className="h-4 w-4 shrink-0 opacity-80" /> : null}
            <SelectValue placeholder={placeholder}>
              {selected ? <span className="truncate">{selected.label}</span> : null}
            </SelectValue>
          </span>
        </SelectTrigger>
        <SelectContent container={container} className={contentClassName}>
          {options.map((option) => {
            const Icon = option.icon
            return (
              <SelectItem
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                data-slot="kingdom-selector-option"
              >
                <span className="flex min-w-0 items-center gap-2">
                  {Icon ? <Icon className="h-4 w-4 shrink-0 opacity-80" /> : null}
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">{option.label}</span>
                    {option.description ? (
                      <span className="truncate text-xs opacity-70">{option.description}</span>
                    ) : null}
                  </span>
                </span>
              </SelectItem>
            )
          })}
        </SelectContent>
      </Select>
    </div>
  )
}

export { kingdomSelectorVariants }
