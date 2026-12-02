/**
 * ModelPicker — the platform's one model choice: the chosen model's name and what this request
 * costs with it, opening a searchable list of every model with its price. The options are the
 * models the backend offers, each with the backend's plan for THIS request (a dry run of the
 * route, or the catalog's plan for a fixed price): nothing here knows a model or works out a
 * price. Prices read through `CreditPrice` ("~13 credits · up to 41"), worded by the consumer's
 * `priceWords`, with `costNote` ("per request") as a quieter word beside it in the list.
 */
import * as React from 'react'
import { Bot, ChevronsUpDown } from 'lucide-react'

import { Button } from './button'
import { CreditPrice, creditPriceText, type CreditPlanPrice, type CreditPriceWords } from './credit-price'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './command'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { cn } from './utils'

/** One model, as the services catalog lists it (`allowedSkus[]`). */
export interface ModelPickerOption {
  sku: string
  label: string
  /** The backend's plan for this request with this model (what it usually comes to, what it holds). */
  price?: CreditPlanPrice | null
  /** Listed but not pickable (not in the person's plan, not enough credits). */
  disabled?: boolean
}

export interface ModelPickerProps {
  options: ModelPickerOption[]
  /** The chosen sku. A sku the options no longer list shows as nothing chosen. */
  value: string
  onValueChange: (sku: string) => void
  /** The words for a price (`credits`, `upTo`). Without them no price shows. */
  priceWords?: CreditPriceWords
  /** A quieter word after each listed cost ("per request"): the unit the cost is for. */
  costNote?: React.ReactNode
  /** The trigger's accessible name ("Model"). */
  label?: string
  /** The trigger's text while nothing is chosen. Defaults to `label`. */
  placeholder?: string
  searchPlaceholder?: string
  /** Read out on the current model's row ("current"). */
  currentLabel?: string
  /** Shown when the search matches nothing. */
  emptyLabel?: React.ReactNode
  disabled?: boolean
  /** `sm` for tight rows (a compose box); `default` for forms. */
  size?: 'default' | 'sm'
  className?: string
  /** Classes for the portalled list, so a host can theme its portal. */
  contentClassName?: string
  /** Where the list portals to (a host's themed container, a fullscreen element). */
  container?: HTMLElement | null
  side?: 'top' | 'bottom'
  /** The mark beside the chosen model and the ticked row (the service's kind); a robot by default. */
  icon?: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
}

/** The text cmdk filters and highlights by: name first, so a search for the name finds it. */
const itemValue = (o: ModelPickerOption) => `${o.label || ''} ${o.sku}`.trim()
const nameOf = (o: ModelPickerOption) => o.label || o.sku

function ModelPicker({
  options,
  value,
  onValueChange,
  priceWords,
  costNote,
  label = 'Model',
  placeholder,
  searchPlaceholder = 'Search model...',
  currentLabel = 'current',
  emptyLabel = '—',
  disabled,
  size = 'default',
  className,
  contentClassName,
  container,
  side,
  icon: Icon = Bot,
}: ModelPickerProps) {
  const [open, setOpen] = React.useState(false)
  const selected = options.find((o) => o.sku === value)
  const cost = (o?: ModelPickerOption) => (priceWords && o?.price ? <CreditPrice price={o.price} words={priceWords} /> : null)
  const selectedCost = cost(selected)
  const selectedCostText = priceWords && selected?.price ? creditPriceText(selected.price, priceWords) : ''
  const shown = selected ? nameOf(selected) : placeholder || label

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size={size === 'sm' ? 'sm' : 'default'}
          role="combobox"
          aria-expanded={open}
          aria-label={selected ? `${label}: ${shown}${selectedCostText ? `, ${selectedCostText}` : ''}` : label}
          disabled={disabled}
          data-slot="model-picker"
          className={cn('w-full justify-between', className)}
        >
          <div className="flex min-w-0 items-center gap-2">
            {selected ? <Icon className="h-4 w-4 shrink-0 text-current opacity-80" aria-hidden /> : null}
            <span className="truncate">{shown}</span>
            {selectedCost ? (
              <span className="ml-1 whitespace-nowrap text-[11px] text-current opacity-80">· {selectedCost}</span>
            ) : null}
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        data-slot="model-picker-content"
        className={cn('p-0', contentClassName)}
        style={{ width: 'var(--radix-popover-trigger-width)', minWidth: '12rem' }}
        align="start"
        side={side}
        sideOffset={4}
        container={container}
      >
        {/* Opens on the chosen model, so Enter keeps it rather than picking the first row. */}
        {/* A chosen model that can no longer be picked is not highlighted (Enter would do nothing). */}
        <Command defaultValue={selected && !selected.disabled ? itemValue(selected) : undefined}>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyLabel}</CommandEmpty>
            <CommandGroup>
              {options.map((o) => {
                const isActive = value === o.sku
                const optionCost = cost(o)
                return (
                  <CommandItem
                    key={o.sku}
                    value={itemValue(o)}
                    disabled={o.disabled}
                    onSelect={() => {
                      onValueChange(o.sku)
                      setOpen(false)
                    }}
                  >
                    <Icon className={cn('mr-2 h-4 w-4', isActive ? 'opacity-100' : 'opacity-0')} aria-hidden />
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {nameOf(o)}
                        {isActive ? <span className="sr-only">, {currentLabel}</span> : null}
                      </span>
                      {optionCost ? (
                        <span className="text-[10px] text-muted-foreground">
                          {optionCost}
                          {costNote ? <span className="opacity-70"> · {costNote}</span> : null}
                        </span>
                      ) : null}
                    </div>
                  </CommandItem>
                )
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export { ModelPicker }
