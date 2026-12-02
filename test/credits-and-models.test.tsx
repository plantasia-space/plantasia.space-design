/**
 * CreditUsageCard, CreditDetailsDialog, CreditUsageMenu and ModelPicker: the platform's one credit
 * display and one model choice. The card shows what is left of one balance, a bar split by source and
 * when credits reset and expire; the details show every source and the bought credits by the day they
 * expire; a payload of an unknown shape is never read as 0 credits. The picker shows each model's
 * cost in the consumer's words and hands back the chosen sku.
 */
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import {
  CreditDetailsDialog,
  CreditRing,
  CreditUsageCard,
  creditExpiryGroups,
  creditSegments,
  creditTotals,
  heldSources,
  isCurrentCredits,
  type CreditBalance,
} from '../src/react/credit-usage-card'
import { ModelPicker } from '../src/react/model-picker'
import { CreditPrice, creditPriceText } from '../src/react/credit-price'
import { CreditUsageMenu } from '../src/react/credit-usage-menu'

// The searchable list measures itself and scrolls its active row into view; jsdom has neither.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver
Element.prototype.scrollIntoView ??= function scrollIntoView() {}

const day = (date: Date) => date.toISOString().slice(0, 10)
const LABELS = {
  used: (used: number, total: number) => `${used} used of ${total}`,
  resets: 'Monthly resets 1 Nov',
  nextExpiry: (n: number, date: Date) => `${n} bought expire ${day(date)}`,
  info: 'About your AI credits',
  plan: 'Plan',
  bonus: 'Bonus',
  bought: 'Bought',
  reload: 'Reload to see your credits',
  detailsTitle: 'Your AI credits',
  detailsIntro: 'One balance for every AI action.',
  left: (total: number) => `left of ${total}`,
  monthlyCredits: 'Monthly credits',
  planNote: 'resets 1 Nov',
  boughtCredits: 'Bought credits',
  expiresOn: (n: number, date: Date) => `${n} expire ${day(date)}`,
  spendOrder: (sources: string[]) => `Order: ${sources.join(', ')}.`,
  boughtLasts: 'Bought credits last 12 months.',
  close: 'Close',
}

const LOTS = [
  { id: 'c', remaining: 250, expiresAt: '2027-09-14T10:00:00.000Z' },
  { id: 'a', remaining: 130, expiresAt: '2026-11-18T17:40:00.000Z' },
  { id: 'b', remaining: 50.125, expiresAt: '2026-11-18T09:12:00.000Z' },
  { id: 'spent', remaining: 0, expiresAt: '2026-12-01T00:00:00.000Z' },
  { id: 'legacy', remaining: 40, expiresAt: null },
]

/** `usage.credits` as the endpoint gives it. */
const balance = (parts: Omit<CreditBalance, 'schema'>): CreditBalance => ({ schema: 2, bought: { total: 0, used: 0 }, ...parts })
const FULL = balance({
  plan: { total: 200, used: 136, remaining: 64 },
  monthlyTopup: { total: 40, used: 40 },
  bought: { total: 750, used: 120, remaining: 630, lots: LOTS },
})

describe('credit numbers', () => {
  it('sums what is left of each source and of the balance; a part without remaining is total less used', () => {
    expect(creditTotals(FULL)).toMatchObject({
      plan: { left: 64, total: 200 },
      // A spent bonus still counts: what was used stays true.
      bonus: { left: 0, total: 40 },
      bought: { left: 630, total: 750 },
      left: 694,
      total: 990,
      used: 296,
    })
  })

  it('left never goes above a total; a part sent without one takes used + left', () => {
    expect(creditTotals(balance({ plan: { total: 100, used: 0, remaining: 140 }, bought: { used: 10, remaining: 30 } }))).toMatchObject({
      plan: { left: 100, total: 100 },
      bought: { left: 30, total: 40 },
    })
  })

  it('splits the total by what each source has left, for the bar and the ring', () => {
    const [plan, bonus, bought] = creditSegments(FULL)
    expect(plan).toBeCloseTo(64 / 990)
    expect(bonus).toBe(0)
    expect(bought).toBeCloseTo(630 / 990)
    expect(creditSegments(balance({}))).toEqual([0, 0, 0])
  })

  it('sums what expires per day, soonest first, leaving out spent lots and lots that never expire', () => {
    const groups = creditExpiryGroups(LOTS)
    expect(groups.map((g) => [day(g.date), g.credits])).toEqual([
      ['2026-11-18', 180],
      ['2027-09-14', 250],
    ])
    // The day's first expiry is the date given.
    expect(groups[0].date.toISOString()).toBe('2026-11-18T09:12:00.000Z')
  })
})

describe('CreditUsageCard', () => {
  it('what is left of the total, one bar, and the line: reset, then the soonest bought expiry', () => {
    const { container } = render(<CreditUsageCard credits={FULL} labels={LABELS} title="AI credits" />)
    expect(screen.getByRole('heading', { name: 'AI credits' })).toBeTruthy()
    expect(screen.getByText('694')).toBeTruthy()
    expect(screen.getByText('left of 990')).toBeTruthy()
    expect(screen.getByText('Monthly resets 1 Nov · 180 bought expire 2026-11-18')).toBeTruthy()
    expect(container.querySelectorAll('[data-slot="credit-usage-bar"]')).toHaveLength(1)
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Plan 64 · Bought 630')
  })

  it('the number says it is what is left; what is used comes on hover', () => {
    render(<CreditUsageCard credits={FULL} labels={LABELS} />)
    expect(screen.getByText('694').parentElement!.getAttribute('title')).toBe('296 used of 990')
  })

  it('nothing else on the card: no rows, no lots', () => {
    const { container } = render(<CreditUsageCard credits={FULL} labels={LABELS} title="AI credits" />)
    expect(screen.queryByText('Monthly credits')).toBeNull()
    expect(screen.queryByText('Bought credits')).toBeNull()
    expect(container.querySelector('[data-slot="credit-details-row"]')).toBeNull()
  })

  it('a bar segment per source with credits left, sized by its share of the total', () => {
    const { container } = render(<CreditUsageCard credits={FULL} labels={LABELS} />)
    const segments = [...container.querySelectorAll('[data-slot="credit-usage-bar"] > div')] as HTMLElement[]
    expect(segments.map((s) => s.dataset.tone)).toEqual(['0', '2'])
    expect(parseFloat(segments[1].style.width)).toBeCloseTo((630 / 990) * 100)
  })

  it('no reset words and no expiring lots: no line', () => {
    const { container } = render(
      <CreditUsageCard credits={balance({ plan: { total: 100, used: 0 } })} labels={{ ...LABELS, resets: undefined }} />,
    )
    expect(container.querySelector('p.text-xs')).toBeNull()
  })

  it('ⓘ opens the details', () => {
    render(<CreditUsageCard credits={FULL} labels={LABELS} title="AI credits" />)
    fireEvent.click(screen.getByRole('button', { name: 'About your AI credits' }))
    expect(screen.getByRole('dialog', { name: 'Your AI credits' })).toBeTruthy()
  })

  it('ⓘ hands over to the host when it asks to', () => {
    const onInfo = vi.fn()
    render(<CreditUsageCard credits={FULL} labels={LABELS} onInfo={onInfo} />)
    fireEvent.click(screen.getByRole('button', { name: 'About your AI credits' }))
    expect(onInfo).toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('the action sits in the header beside the ⓘ, with no line anywhere', () => {
    const { container } = render(<CreditUsageCard credits={FULL} labels={LABELS} variant="plain" title="AI credits" action={<a href="/buy">Get credits</a>} />)
    const action = container.querySelector('[data-slot="credit-usage-action"]')!
    expect(action.parentElement!.contains(screen.getByRole('button', { name: 'About your AI credits' }))).toBe(true)
    expect(within(action as HTMLElement).getByRole('link', { name: 'Get credits' })).toBeTruthy()
    expect(container.querySelector('[class*="border-t"]')).toBeNull()
  })

  it('bar: the bar and one small line with the ⓘ, no title, no summary line', () => {
    const { container } = render(<CreditUsageCard credits={FULL} labels={LABELS} variant="bar" title="AI credits" />)
    expect(screen.queryByRole('heading')).toBeNull()
    expect(container.querySelectorAll('[data-slot="credit-usage-bar"]')).toHaveLength(1)
    expect(screen.getByText('694')).toBeTruthy()
    expect(screen.queryByText(/Monthly resets/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'About your AI credits' }))
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('renders nothing before the credits arrive', () => {
    const { container } = render(<CreditUsageCard credits={null} labels={LABELS} />)
    expect(container.innerHTML).toBe('')
  })
})

describe('CreditDetailsDialog', () => {
  const open = () => render(<CreditDetailsDialog open onOpenChange={() => {}} credits={FULL} labels={LABELS} />)

  it('a ring with what is left inside, and its legend', () => {
    open()
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('694')).toBeTruthy()
    expect(within(dialog).getByText('left of 990')).toBeTruthy()
    const legend = dialog.querySelector('[data-slot="credit-details-legend"]')!
    expect([...legend.querySelectorAll('li')].map((l) => l.textContent)).toEqual(['Plan 64', 'Bought 630'])
    expect(dialog.querySelectorAll('[data-slot="credit-ring-arc"]')).toHaveLength(2)
  })

  it('the monthly credits, then the bought credits by the day they expire, then the two sentences', () => {
    open()
    const dialog = screen.getByRole('dialog')
    expect([...dialog.querySelectorAll('[data-slot="credit-details-row"]')].map((r) => r.textContent)).toEqual([
      'Monthly credits64 / 200',
      'Plan · resets 1 Nov64 / 200',
      'Bought credits630 / 750',
      '180 expire 2026-11-18',
      '250 expire 2027-09-14',
    ])
    expect(within(dialog).getByText('Order: plan, bought. Bought credits last 12 months.')).toBeTruthy()
    expect(within(dialog).getByText('296 used of 990')).toBeTruthy()
  })

  it('keeps the library\'s own dialog-content slot (hosts style and stack by it); its name sits inside', () => {
    render(<CreditDetailsDialog open onOpenChange={() => {}} credits={FULL} labels={LABELS} />)
    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('data-slot')).toBe('dialog-content')
    expect(dialog.querySelector('[data-slot="credit-details"]')).toBeTruthy()
  })

  it('closes with its labelled button', () => {
    const onOpenChange = vi.fn()
    render(<CreditDetailsDialog open onOpenChange={onOpenChange} credits={FULL} labels={LABELS} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('a bonus with credits left shows in every place; the moment it is spent it shows nowhere', () => {
    const withBonus = balance({ plan: { total: 100, used: 100 }, monthlyTopup: { total: 40, used: 10 }, bought: { total: 0, used: 0 } })
    const { unmount } = render(<CreditDetailsDialog open onOpenChange={() => {}} credits={withBonus} labels={LABELS} />)
    expect(screen.getByText('Bonus')).toBeTruthy()
    expect(screen.getByText('Bonus 30')).toBeTruthy()
    unmount()
    const spent = balance({ plan: { total: 100, used: 10 }, monthlyTopup: { total: 40, used: 40 } })
    const card = render(<CreditUsageCard credits={spent} labels={LABELS} />)
    expect(card.container.textContent).toContain('left of 140')
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Plan 90')
    card.unmount()
    render(<CreditDetailsDialog open onOpenChange={() => {}} credits={spent} labels={LABELS} />)
    expect(screen.queryByText(/Bonus/)).toBeNull()
  })

  it('a source with no credits shows no row and no legend entry', () => {
    render(<CreditDetailsDialog open onOpenChange={() => {}} credits={balance({ plan: { total: 100, used: 30 } })} labels={LABELS} />)
    const dialog = screen.getByRole('dialog')
    expect([...dialog.querySelectorAll('[data-slot="credit-details-row"]')].map((r) => r.textContent)).toEqual([
      'Monthly credits70 / 100',
      'Plan · resets 1 Nov70 / 100',
    ])
    expect([...dialog.querySelectorAll('[data-slot="credit-details-legend"] li')].map((l) => l.textContent)).toEqual(['Plan 70'])
  })

  it('the closing words follow what is held: the spend order only with two sources or more', () => {
    const closing = (credits: CreditBalance) => {
      const { unmount } = render(<CreditDetailsDialog open onOpenChange={() => {}} credits={credits} labels={LABELS} />)
      const text = screen.getByRole('dialog').querySelector('p.mt-4')?.textContent ?? null
      unmount()
      return text
    }
    expect(closing(balance({ plan: { total: 100, used: 0 }, monthlyTopup: { total: 20, used: 0 }, bought: { total: 50, used: 0 } }))).toBe(
      'Order: plan, bonus, bought. Bought credits last 12 months.',
    )
    // Plan only: no order to tell, and no bought credits to explain.
    expect(closing(balance({ plan: { total: 100, used: 0 } }))).toBeNull()
    // Bought only: how long they last, no order.
    expect(closing(balance({ bought: { total: 50, used: 0 } }))).toBe('Bought credits last 12 months.')
    expect(heldSources(creditTotals(balance({ plan: { total: 100, used: 0 }, monthlyTopup: { total: 20, used: 20 }, bought: { total: 50, used: 50 } })))).toEqual(['plan'])
  })

  it('bought credits all spent: their row stays, but no legend entry, spend order or 12-month line', () => {
    render(<CreditDetailsDialog open onOpenChange={() => {}} credits={balance({ plan: { total: 100, used: 20 }, bought: { total: 500, used: 500 } })} labels={LABELS} />)
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Bought credits')).toBeTruthy()
    expect([...dialog.querySelectorAll('[data-slot="credit-details-legend"] li')].map((l) => l.textContent)).toEqual(['Plan 80'])
    expect(dialog.querySelector('p.mt-4')).toBeNull()
  })

  it('spending the last bonus credit never makes the bar fuller', () => {
    const before = creditSegments(balance({ plan: { total: 100, used: 100 }, monthlyTopup: { total: 40, used: 39 }, bought: { total: 100, used: 0 } }))
    const after = creditSegments(balance({ plan: { total: 100, used: 100 }, monthlyTopup: { total: 40, used: 40 }, bought: { total: 100, used: 0 } }))
    expect(after[2]).toBeCloseTo(before[2])
  })

  it('nothing left: the bar is still named, and the details show no empty legend', () => {
    const spent = balance({ plan: { total: 100, used: 100 }, bought: { total: 50, used: 50 } })
    const card = render(<CreditUsageCard credits={spent} labels={LABELS} />)
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('0 left of 150')
    card.unmount()
    render(<CreditDetailsDialog open onOpenChange={() => {}} credits={spent} labels={LABELS} />)
    expect(screen.getByRole('dialog').querySelector('[data-slot="credit-details-legend"]')).toBeNull()
  })

  it('the card tells a screen reader what is used too', () => {
    const { container } = render(<CreditUsageCard credits={FULL} labels={LABELS} />)
    expect(container.querySelector('.sr-only')?.textContent).toBe(', 296 used of 990')
  })

  it('without its line it has no description', () => {
    render(<CreditDetailsDialog open onOpenChange={() => {}} credits={FULL} labels={{ ...LABELS, detailsIntro: undefined }} />)
    expect(screen.getByRole('dialog').getAttribute('aria-describedby')).toBeNull()
  })

  it('credits that stop being readable close it for good', () => {
    const onOpenChange = vi.fn()
    render(<CreditDetailsDialog open onOpenChange={onOpenChange} credits={{ schema: 1 } as CreditBalance} labels={LABELS} />)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('never opens on a payload it cannot read', () => {
    render(<CreditDetailsDialog open onOpenChange={() => {}} credits={{ schema: 1 } as CreditBalance} labels={LABELS} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('unknown shape', () => {
  const stale = [
    ['an older server (a balance per kind, schema 1)', { schema: 1, text: { planMonthly: 100, planUsed: 4 } }],
    ['a payload with no schema', { text: { planMonthly: 100 } }],
    ['a newer schema', { schema: 3, plan: { total: 100, used: 0 }, bought: { total: 10, used: 0 } }],
    ['schema 2 without bought', { schema: 2, plan: { total: 100, used: 0 } }],
  ] as const

  it.each(stale)('%s: the reload line, never 0 credits, no ⓘ', (_, credits) => {
    expect(isCurrentCredits(credits as CreditBalance)).toBe(false)
    const { container } = render(<CreditUsageCard credits={credits as CreditBalance} labels={LABELS} title="AI credits" />)
    expect(screen.getByRole('status').textContent).toBe('Reload to see your credits')
    expect(container.querySelector('[data-slot="credit-usage-bar"]')).toBeNull()
    expect(container.textContent).not.toMatch(/\d/)
    expect(screen.queryByRole('button', { name: 'About your AI credits' })).toBeNull()
  })
})

describe('CreditPrice', () => {
  const words = { credits: (n: number) => `${n} credits`, upTo: (n: number) => `up to ${n}` }

  it('a price that holds more than it usually comes to reads typical and up to', () => {
    expect(creditPriceText({ typical: 13, hold: 41 }, words)).toBe('~13 credits · up to 41')
    const { container } = render(<CreditPrice price={{ typical: 13, hold: 41 }} words={words} />)
    expect(container.textContent).toBe('~13 credits · up to 41')
  })

  it('a fixed price reads one number; no price reads nothing; nothing is rounded', () => {
    expect(creditPriceText({ typical: 8, hold: 8 }, words)).toBe('8 credits')
    expect(creditPriceText(null, words)).toBe('')
    const { container } = render(<CreditPrice price={null} words={words} />)
    expect(container.textContent).toBe('')
    expect(creditPriceText({ typical: 3, hold: 7 }, { ...words, about: 'about ' })).toBe('about 3 credits · up to 7')
  })
})

describe('ModelPicker', () => {
  const OPTIONS = [
    { sku: 'p:small', label: 'Sunlight', price: { typical: 1, hold: 1 } },
    { sku: 'p:large', label: 'Midnight', price: { typical: 20, hold: 20 } },
  ]
  const priceWords = { credits: (n: number) => `${n} credits`, upTo: (n: number) => `up to ${n}` }

  it('names the chosen model and its price in the consumer\'s words', () => {
    render(<ModelPicker options={OPTIONS} value="p:large" onValueChange={() => {}} priceWords={priceWords} />)
    const trigger = screen.getByRole('combobox')
    expect(trigger.textContent).toContain('Midnight')
    expect(trigger.textContent).toContain('20 credits')
    expect(trigger.getAttribute('aria-label')).toBe('Model: Midnight, 20 credits')
  })

  it('a sku the catalog no longer lists shows as nothing chosen, not as the raw sku', () => {
    render(<ModelPicker options={OPTIONS} value="p:gone" onValueChange={() => {}} priceWords={priceWords} placeholder="Choose a model" />)
    const trigger = screen.getByRole('combobox')
    expect(trigger.textContent).toContain('Choose a model')
    expect(trigger.textContent).not.toContain('p:gone')
  })

  it('the current model is read out as current; nothing chosen names only the label', () => {
    const { unmount } = render(<ModelPicker options={OPTIONS} value="" onValueChange={() => {}} />)
    expect(screen.getByRole('combobox').getAttribute('aria-label')).toBe('Model')
    unmount()
    render(<ModelPicker options={OPTIONS} value="p:large" onValueChange={() => {}} />)
    fireEvent.click(screen.getByRole('combobox'))
    expect(screen.getByText(', current')).toBeTruthy()
  })

  it('a disabled model cannot be picked', () => {
    const onValueChange = vi.fn()
    render(<ModelPicker options={[...OPTIONS, { sku: 'p:off', label: 'Dusk', price: { typical: 5, hold: 5 }, disabled: true }]} value="p:large" onValueChange={onValueChange} />)
    fireEvent.click(screen.getByRole('combobox'))
    fireEvent.click(screen.getByText('Dusk'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('lists every model with its price and hands back the sku picked', () => {
    const onValueChange = vi.fn()
    render(<ModelPicker options={OPTIONS} value="p:large" onValueChange={onValueChange} priceWords={priceWords} />)
    fireEvent.click(screen.getByRole('combobox'))
    expect(screen.getByText('1 credits')).toBeTruthy()
    fireEvent.click(screen.getByText('Sunlight'))
    expect(onValueChange).toHaveBeenCalledWith('p:small')
  })

  it('a varying price shows what it usually comes to and what it holds, with the unit as a quieter word', () => {
    const varying = [
      { sku: 'p:small', label: 'Sunlight', price: { typical: 2, hold: 5 } },
      { sku: 'p:large', label: 'Midnight', price: { typical: 44, hold: 158 } },
    ]
    render(<ModelPicker options={varying} value="p:small" onValueChange={() => {}} priceWords={priceWords} costNote="per request" />)
    const trigger = screen.getByRole('combobox')
    expect(trigger.textContent).toContain('~2 credits')
    expect(trigger.textContent).toContain('up to 5')
    expect(trigger.getAttribute('aria-label')).toBe('Model: Sunlight, ~2 credits · up to 5')
    expect(trigger.textContent).not.toContain('per request')
    fireEvent.click(trigger)
    expect(screen.getAllByText(/up to 158/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/per request/).length).toBe(2)
  })

  it('shows no price without priceWords', () => {
    render(<ModelPicker options={OPTIONS} value="p:small" onValueChange={() => {}} />)
    expect(screen.getByRole('combobox').textContent).not.toContain('credit')
  })
})

describe('CreditUsageMenu', () => {
  const left = (n: number) => `${n} credits left`

  it('a ring in the three tones, named with what is left', () => {
    render(<CreditUsageMenu credits={FULL} labels={LABELS} title="AI credits" remainingLabel={left} />)
    const trigger = screen.getByRole('button', { name: 'AI credits: 694 credits left' })
    expect(trigger.getAttribute('title')).toBe('694 credits left')
    const arcs = [...trigger.querySelectorAll('[data-slot="credit-ring-arc"]')]
    expect(arcs.map((a) => a.getAttribute('data-tone'))).toEqual(['0', '2'])
    const [used, length] = (arcs[1].getAttribute('stroke-dasharray') ?? '').split(' ').map(Number)
    expect(used / length).toBeCloseTo(630 / 990)
    // The bought arc starts where the plan's ends.
    expect(-Number(arcs[1].getAttribute('stroke-dashoffset')) / length).toBeCloseTo(64 / 990)
  })

  it('the drop-up is the card with one link; its ⓘ closes it and opens the details', () => {
    render(<CreditUsageMenu credits={FULL} labels={LABELS} title="AI credits" remainingLabel={left} buyHref="/buy" buyLabel="Get credits" />)
    fireEvent.click(screen.getByRole('button', { name: /AI credits/ }))
    expect(screen.getByText('694')).toBeTruthy()
    expect(screen.getByText('left of 990')).toBeTruthy()
    expect(screen.queryByText('Monthly credits')).toBeNull()
    expect(screen.getByRole('link', { name: 'Get credits' }).getAttribute('href')).toBe('/buy')
    expect(screen.getAllByRole('link').length).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'About your AI credits' }))
    expect(screen.queryByRole('link', { name: 'Get credits' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Your AI credits' })).toBeTruthy()
    expect(screen.getByText('Monthly credits')).toBeTruthy()
  })

  it('the drop-up keeps the library\'s own popover-content slot; its name sits inside', () => {
    render(<CreditUsageMenu credits={FULL} labels={LABELS} title="AI credits" remainingLabel={left} />)
    fireEvent.click(screen.getByRole('button', { name: /AI credits/ }))
    const inner = document.querySelector('[data-slot="credit-usage-menu-content"]')!
    expect(inner.closest('[data-slot="popover-content"]')).toBeTruthy()
  })

  it('an unknown shape: an empty ring named with the reload line, and the drop-up says to reload', () => {
    const remaining = vi.fn(left)
    render(<CreditUsageMenu credits={{ schema: 1 } as CreditBalance} labels={LABELS} title="AI credits" remainingLabel={remaining} />)
    const trigger = screen.getByRole('button', { name: 'AI credits: Reload to see your credits' })
    expect(remaining).not.toHaveBeenCalled()
    expect(trigger.querySelector('[data-slot="credit-ring-arc"]')).toBeNull()
    fireEvent.click(trigger)
    expect(screen.getByRole('status').textContent).toBe('Reload to see your credits')
  })

  it('renders nothing before the credits arrive; an empty ring draws only its track', () => {
    const { container } = render(<CreditUsageMenu credits={null} labels={LABELS} title="T" remainingLabel={left} />)
    expect(container.innerHTML).toBe('')
    const ring = render(<CreditRing segments={[0, 0, 0]} />)
    expect(ring.container.querySelector('[data-slot="credit-ring-arc"]')).toBeNull()
  })
})

describe('source lines and numbers', () => {
  const BIG = balance({
    plan: { total: 2000, used: 0, remaining: 2000 },
    bought: { total: 19000, used: 2817.75, remaining: 16182.25, lots: [{ id: 'x', remaining: 16182.25, expiresAt: '2027-10-29T20:03:31.249Z' }] },
  })
  const PAGE = {
    ...LABELS,
    number: (n: number) => n.toLocaleString('en-US'),
    left: () => 'credits left',
    planLine: (n: number) => `${n.toLocaleString('en-US')} from your plan`,
    boughtLine: (n: number, first: Date | null) => `${n.toLocaleString('en-US')} bought · first ${first ? day(first) : '-'}`,
    spendNote: 'Plan credits are used first.',
  }

  it('numbers go through the consumer grouping, everywhere', () => {
    render(<CreditUsageCard credits={BIG} labels={PAGE} />)
    expect(screen.getByText('18,182')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'About your AI credits' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('18,182')).toBeTruthy()
    expect(within(dialog).getByText('16,182 / 19,000')).toBeTruthy()
  })

  it('one line per source held, then the spend order, in place of the summary line', () => {
    render(<CreditUsageCard credits={BIG} labels={PAGE} />)
    expect(screen.getByText('2,000 from your plan')).toBeTruthy()
    expect(screen.getByText('16,182 bought · first 2027-10-29')).toBeTruthy()
    expect(screen.getByText('Plan credits are used first.')).toBeTruthy()
    expect(screen.queryByText(/Monthly resets/)).toBeNull()
  })

  it('no spend note with one source; a spent plan keeps its line', () => {
    const onlyPlan = balance({ plan: { total: 2000, used: 2000, remaining: 0 } })
    render(<CreditUsageCard credits={onlyPlan} labels={PAGE} />)
    expect(screen.getByText('0 from your plan')).toBeTruthy()
    expect(screen.queryByText('Plan credits are used first.')).toBeNull()
  })
})

describe('CreditUsageMenu in place', () => {
  const left = (n: number) => `${n} credits left`
  it('onBuy closes the drop-up and runs; the manage link opens in the same tab', () => {
    const onBuy = vi.fn()
    render(
      <CreditUsageMenu credits={FULL} labels={LABELS} title="AI credits" remainingLabel={left} buyLabel="Get credits" onBuy={onBuy} manageHref="/settings?tab=plan" manageLabel="Plan & credits" />,
    )
    fireEvent.click(screen.getByRole('button', { name: /AI credits/ }))
    const manage = screen.getByRole('link', { name: 'Plan & credits' })
    expect(manage.getAttribute('href')).toBe('/settings?tab=plan')
    expect(manage.getAttribute('target')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Get credits' }))
    expect(onBuy).toHaveBeenCalledOnce()
    expect(screen.queryByRole('link', { name: 'Plan & credits' })).toBeNull()
  })

  it('a buy link opens in the same tab', () => {
    render(<CreditUsageMenu credits={FULL} labels={LABELS} title="AI credits" remainingLabel={left} buyHref="/buy" buyLabel="Get credits" />)
    fireEvent.click(screen.getByRole('button', { name: /AI credits/ }))
    expect(screen.getByRole('link', { name: 'Get credits' }).getAttribute('target')).toBeNull()
  })
})
