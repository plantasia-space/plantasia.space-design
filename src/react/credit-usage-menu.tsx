/**
 * CreditUsageMenu — the person's credits as a small ring in the card's three tones (plan, bonus,
 * bought), for a tight header or a compose box. Pressing it opens the drop-up: the CreditUsageCard
 * (what is left, its bar and line) with one quiet link to get more beside its ⓘ; the card's ⓘ closes the drop-up and
 * opens CreditDetailsDialog. Presentation only, like the card: `usage.credits` is passed as the usage
 * endpoint gives it, the words come from the consumer. A payload in a shape the card does not know
 * draws an empty ring named with the reload line, and the drop-up says to reload.
 */
import * as React from 'react'

import { Button } from './button'
import {
  CreditDetailsDialog,
  CreditRing,
  CreditUsageCard,
  creditSegments,
  creditsRemaining,
  isCurrentCredits,
  type CreditBalance,
  type CreditUsageCardLabels,
} from './credit-usage-card'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { cn } from './utils'

export interface CreditUsageMenuProps {
  /** `usage.credits` as the endpoint gives it. Nothing renders without it (still loading). */
  credits: CreditBalance | null | undefined
  labels: CreditUsageCardLabels
  /** The drop-up's title ("AI credits"); also starts the ring's accessible name. */
  title: string
  /** What is left, worded by the consumer ("125 credits left"): the ring's hover and accessible name. */
  remainingLabel: (remaining: number) => string
  /** Where to get more credits, with its words ("Get credits"). Opens in the same tab. */
  buyHref?: string
  buyLabel?: React.ReactNode
  /** Get credits in place (the host's sheet): the drop-up closes and this runs; wins over `buyHref`. */
  onBuy?: () => void
  /** A second quiet link, to where the credits are managed ("Plan & credits"). Same tab. */
  manageHref?: string
  manageLabel?: React.ReactNode
  /** `sm` matches a small control beside it (a model picker in a compose box). */
  size?: 'default' | 'sm'
  /** Where the drop-up opens from the ring: up by default, as from a compose box. */
  side?: 'top' | 'bottom'
  align?: 'start' | 'center' | 'end'
  /** Classes for the portalled drop-up and details, so a host can theme its portals. */
  contentClassName?: string
  /** Where the drop-up and the details portal to (a host's themed container). */
  container?: HTMLElement | null
  className?: string
}

function CreditUsageMenu({
  credits,
  labels,
  title,
  remainingLabel,
  buyHref,
  buyLabel,
  onBuy,
  manageHref,
  manageLabel,
  size = 'default',
  side = 'top',
  align = 'start',
  contentClassName,
  container,
  className,
}: CreditUsageMenuProps) {
  const [open, setOpen] = React.useState(false)
  const [details, setDetails] = React.useState(false)
  const trigger = React.useRef<HTMLButtonElement>(null)
  if (!credits) return null
  const current = isCurrentCredits(credits)
  // An unknown shape is never read as "0 left": the ring is named with the reload line.
  const left = current ? remainingLabel(creditsRemaining(credits)) : labels.reload
  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            ref={trigger}
            data-slot="credit-usage-menu"
            aria-label={`${title}: ${left}`}
            title={left}
            className={cn(size === 'sm' && 'size-8', className)}
          >
            <CreditRing segments={current ? creditSegments(credits) : []} />
          </Button>
        </PopoverTrigger>
        <PopoverContent side={side} align={align} container={container} className={cn('w-80 max-w-[calc(100vw-2rem)]', contentClassName)}>
          {/* The credit name sits inside: the content keeps the library's own popover-content slot. */}
          <div data-slot="credit-usage-menu-content">
            <CreditUsageCard
              variant="plain"
              credits={credits}
              title={title}
              labels={labels}
              onInfo={() => {
                // The details open on their own; the drop-up steps aside.
                setOpen(false)
                setDetails(true)
              }}
              action={
                buyLabel && onBuy ? (
                  <button
                    type="button"
                    className="underline-offset-2 hover:text-foreground hover:underline"
                    onClick={() => {
                      setOpen(false)
                      onBuy()
                    }}
                  >
                    {buyLabel}
                  </button>
                ) : buyHref && buyLabel ? (
                  <a href={buyHref} className="underline-offset-2 hover:text-foreground hover:underline">
                    {buyLabel}
                  </a>
                ) : undefined
              }
            />
            {manageHref && manageLabel ? (
              <a
                href={manageHref}
                data-slot="credit-usage-menu-manage"
                className="mt-3 block text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              >
                {manageLabel}
              </a>
            ) : null}
          </div>
        </PopoverContent>
      </Popover>
      <CreditDetailsDialog
        open={details}
        onOpenChange={setDetails}
        credits={credits}
        labels={labels}
        container={container}
        className={contentClassName}
        // The ⓘ that opened it went with the drop-up: focus goes back to the ring.
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          trigger.current?.focus()
        }}
      />
    </>
  )
}

export { CreditUsageMenu }
