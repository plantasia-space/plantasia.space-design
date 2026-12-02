/**
 * CreditUsageCard, CreditDetailsDialog and CreditUsageMenu with one balance (`usage.credits`): the
 * card as a site shows it, at phone width too, the ring and its drop-up as Orchidea shows them, and
 * the reload line a payload of an unknown shape shows in place of the numbers. The card's ⓘ (or the
 * button here) opens the details.
 */
import * as React from 'react'
import { Button, CreditDetailsDialog, CreditUsageCard, CreditUsageMenu, type CreditSource } from '../../../src/react'

// A date by UTC day, with the year only when it is not this year's (a lot a year away never reads as due soon).
const shortDate = (date: Date) =>
  date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(date.getUTCFullYear() !== new Date().getUTCFullYear() ? { year: 'numeric' as const } : {}),
    timeZone: 'UTC',
  })
// The sources as the spend-order sentence names them.
const SOURCE_WORDS: Record<CreditSource, string> = { plan: 'plan', bonus: 'bonus', bought: 'bought' }

// The shape of `usage.credits` from the usage endpoint.
export const CREDITS = {
  schema: 2,
  plan: { total: 200, used: 136, remaining: 64 },
  monthlyTopup: { total: 40, used: 40, remaining: 0 },
  bought: {
    total: 750,
    used: 120,
    remaining: 630,
    lots: [
      { id: 'pack-1', origin: 'pack', remaining: 130, expiresAt: '2026-11-18T09:12:00.000Z' },
      { id: 'grant-1', origin: 'grant', remaining: 50, expiresAt: '2026-11-18T17:40:00.000Z' },
      { id: 'grant-2', origin: 'grant', remaining: 200, expiresAt: '2027-03-03T10:00:00.000Z' },
      { id: 'pack-2', origin: 'pack', remaining: 250, expiresAt: '2027-09-14T10:00:00.000Z' },
    ],
    expiringSoon: 180,
    nextExpiry: { at: '2026-11-18T09:12:00.000Z', credits: 130 },
  },
  lifetimeUsed: 1840,
}
// A balance with a bonus still left: the details name all three sources in their spend order.
const WITH_BONUS = { ...CREDITS, monthlyTopup: { total: 40, used: 10, remaining: 30 } }
// What an app built for the new shape receives from an older server (a balance per kind of work).
const OLD_SHAPE = { schema: 1, text: { planMonthly: 100, planUsed: 4 } }

export const CREDIT_LABELS = {
  used: (used: number, total: number) => `${used} used of ${total}`,
  resets: 'Monthly resets 1 Nov',
  nextExpiry: (n: number, date: Date) => `${n} bought ${n === 1 ? 'expires' : 'expire'} ${shortDate(date)}`,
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
  expiresOn: (n: number, date: Date) => `${n} ${n === 1 ? 'expires' : 'expire'} ${shortDate(date)}`,
  spendOrder: (sources: CreditSource[]) =>
    `Spent in this order: ${sources.map((s) => SOURCE_WORDS[s]).join(', then ')}${sources.includes('bought') ? ' (soonest expiry first)' : ''}.`,
  boughtLasts: 'Bought credits last 12 months from the day you get them.',
  close: 'Close',
}
const left = (n: number) => `${n} credits left`

function Column({ title, width = 340, children }: { title: string; width?: number; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width }}>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>{title}</div>
      {children}
    </div>
  )
}

export function CreditsDemo() {
  const [details, setDetails] = React.useState(false)
  return (
    <div data-testid="credits-demo" style={{ display: 'flex', gap: 32, flexWrap: 'wrap', alignItems: 'flex-start', color: 'var(--color-foreground)' }}>
      <Column title="card (site)">
        <CreditUsageCard credits={CREDITS} labels={CREDIT_LABELS} title="AI credits" />
        <Button size="sm" variant="outline" onClick={() => setDetails(true)}>
          open the details (ⓘ)
        </Button>
        <CreditDetailsDialog open={details} onOpenChange={setDetails} credits={CREDITS} labels={CREDIT_LABELS} />
      </Column>
      <Column title="card · bonus left">
        <CreditUsageCard credits={WITH_BONUS} labels={CREDIT_LABELS} title="AI credits" />
      </Column>
      <Column title="card · 375 px phone" width={343}>
        <CreditUsageCard credits={CREDITS} labels={CREDIT_LABELS} title="AI credits" />
      </Column>
      <Column title="ring · drop-up (Orchidea)">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <CreditUsageMenu credits={CREDITS} labels={CREDIT_LABELS} title="AI credits" remainingLabel={left} buyHref="#" buyLabel="Get credits" side="bottom" />
          <span style={{ fontSize: '0.75rem' }}>press the ring</span>
        </div>
      </Column>
      <Column title="unknown shape">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <CreditUsageMenu credits={OLD_SHAPE} labels={CREDIT_LABELS} title="AI credits" remainingLabel={left} side="bottom" />
          <span style={{ fontSize: '0.75rem' }}>empty ring</span>
        </div>
        <CreditUsageCard credits={OLD_SHAPE} labels={CREDIT_LABELS} title="AI credits" />
      </Column>
    </div>
  )
}
