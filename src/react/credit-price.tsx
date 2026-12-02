/**
 * CreditPrice — the platform's one way to show what an AI request costs: the backend's answer for
 * that exact request (its plan: what it usually comes to and what it holds), never a number worked
 * out here. One rule for every surface: when the request holds more than it usually comes to it
 * reads "~typical · up to hold"; when both are the same, just the number. Nothing here rounds,
 * multiplies or maps a price: the backend sends whole credits.
 */
import * as React from 'react'

import { cn } from './utils'

/** The backend's plan for one request (a dry run of its route, or the catalog's plan for a fixed price). */
export interface CreditPlanPrice {
  /** What it usually comes to, in whole credits. */
  typical: number
  /** What it holds when it starts (the most it can charge), in whole credits. */
  hold: number
}

/** The words, per locale. `credits(5)` → "5 credits"; `upTo(9)` → "up to 9". */
export interface CreditPriceWords {
  credits: (n: number) => string
  upTo: (n: number) => string
  /** The sign before a typical price ("~"). */
  about?: string
}

const valid = (p?: CreditPlanPrice | null): p is CreditPlanPrice =>
  !!p && Number.isFinite(p.typical) && Number.isFinite(p.hold) && p.hold >= 0 && p.typical >= 0

/** Whether the price varies: it holds more than it usually comes to. */
export function creditPriceVaries(price?: CreditPlanPrice | null): boolean {
  return valid(price) && price.hold > price.typical
}

/** The price as one string (an accessible name, a confirm question). Empty without a price. */
export function creditPriceText(price: CreditPlanPrice | null | undefined, words: CreditPriceWords): string {
  if (!valid(price)) return ''
  if (!creditPriceVaries(price)) return words.credits(price.hold)
  return `${words.about ?? '~'}${words.credits(price.typical)} · ${words.upTo(price.hold)}`
}

export interface CreditPriceProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  price: CreditPlanPrice | null | undefined
  words: CreditPriceWords
}

function CreditPrice({ price, words, className, ...props }: CreditPriceProps) {
  if (!valid(price)) return null
  const varies = creditPriceVaries(price)
  return (
    <span data-slot="credit-price" className={cn('whitespace-nowrap tabular-nums', className)} {...props}>
      {varies ? `${words.about ?? '~'}${words.credits(price.typical)}` : words.credits(price.hold)}
      {varies ? <span data-slot="credit-price-hold" className="opacity-70"> · {words.upTo(price.hold)}</span> : null}
    </span>
  )
}

export { CreditPrice }
