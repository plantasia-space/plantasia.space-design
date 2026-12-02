/**
 * CreditUsageCard — the person's AI credits, the platform's one way to show them: how many are left
 * of the total, one bar split by where they come from (plan, bonus, bought, each its own tone), and
 * one line saying when the monthly credits reset and when the soonest bought credits expire. The ⓘ
 * opens CreditDetailsDialog: a ring in the same tones, then the monthly and bought credits row by
 * row, the bought ones by the day they expire.
 *
 * Presentation only: `credits` is `usage.credits` from the usage endpoint, passed as is; the words
 * (and the dates in them) come from the consumer. Nothing here fetches or computes a balance. A
 * payload in a shape these components do not know (another `schema`, or no `bought`: an app older or
 * newer than its server) shows the consumer's reload line in place of the numbers, never 0 credits.
 */
import * as React from 'react'
import { Info, X } from 'lucide-react'

import { Button } from './button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from './dialog'
import FourCornerCard from './four-corner-card'
import { cn } from './utils'

/** The shape of `usage.credits` these components read. */
export const CREDITS_SCHEMA = 2

/** Some of a part's credits, by where they came from. */
export interface CreditSlice {
  used?: number
  total?: number
  remaining?: number | null
}

/** A part of the balance that has its own total (the plan, the monthly top-up, the bought credits). */
export interface CreditPart {
  used?: number
  total?: number
  /** What is left, as the endpoint gives it; worked out from used and total when absent. */
  remaining?: number | null
  /** The part's credits the person bought, when the endpoint splits them. */
  purchased?: CreditSlice
  /** The part's credits given to the person, when the endpoint splits them. */
  granted?: CreditSlice
}

/** One lot of bought credits: it lasts until its own date. */
export interface CreditLot {
  id?: string
  remaining?: number
  /** ISO date; a lot without one (credits from before lots expired) never expires. */
  expiresAt?: string | Date | null
}

export interface CreditBoughtPart extends CreditPart {
  /** The lots still holding credits, soonest expiry first. */
  lots?: CreditLot[]
}

/** The person's credits, as the usage endpoint returns them (`usage.credits`). */
export interface CreditBalance {
  /** The payload's shape; only `CREDITS_SCHEMA` is read. */
  schema?: number
  plan?: CreditPart
  monthlyTopup?: CreditPart
  bought?: CreditBoughtPart
  lifetimeUsed?: number
}

/** Where credits come from, in the order they are spent. */
export type CreditSource = 'plan' | 'bonus' | 'bought'

export interface CreditUsageCardLabels {
  /** How many are used, said in full ("256 used of 950"): on the card's number when hovered, and under the details' legend. */
  used: (used: number, total: number) => string
  /** The card's line, first: when the monthly credits reset ("Monthly resets 1 Nov"). */
  resets?: string
  /** The card's line, then: the soonest bought credits to expire ("180 bought expire 18 Nov"). */
  nextExpiry: (credits: number, date: Date) => string
  /** The ⓘ button's name ("About your AI credits"). */
  info: string
  /** The three sources, in the bar, the ring's legend and the rows ("Plan", "Bonus", "Bought"). */
  plan: string
  bonus: string
  bought: string
  /** In place of the numbers when the payload's shape is unknown ("Reload to see your credits"). */
  reload: string
  /** The details' title ("Your AI credits"). */
  detailsTitle: string
  /** Under it, one line ("One balance for every AI action."). */
  detailsIntro?: string
  /** Inside the ring, under what is left: the total ("left of 990"). */
  left: (total: number) => string
  /** Row: the credits that end when the month resets ("Monthly credits"). */
  monthlyCredits: string
  /** After Plan in its row: when it resets ("resets 1 Nov"). */
  planNote?: string
  /** Row: the bought credits ("Bought credits"). */
  boughtCredits: string
  /** Under the bought credits, one row per day they expire ("180 expire 18 Nov"). */
  expiresOn: (credits: number, date: Date) => string
  /**
   * The details' closing sentence on spend order, worded from the sources the person holds, in the
   * order they are spent (`['plan', 'bought']` → "Spent in this order: plan, then bought (soonest
   * expiry first)."). Asked only when two or more are held.
   */
  spendOrder?: (sources: CreditSource[]) => string
  /** How long bought credits last ("Bought credits last 12 months…"): only when some are held. */
  boughtLasts?: string
  /** The details' close button ("Close"). */
  close: string
  /**
   * How a count of credits is written ("16,182"): the consumer's locale grouping. Every number the
   * card, its bar line and the details show goes through it. Without it: grouped in the browser's locale.
   */
  number?: (n: number) => string
  /**
   * The card's source lines, in place of its one summary line (a page that has room). The plan's
   * credits left and, when known, when the next ones come ("2,000 from your plan · next 2,000 on Dec 9").
   * Asked only while the plan has a total.
   */
  planLine?: (left: number) => string
  /** The bought credits left and the day the soonest expire ("16,182 bought · first ones expire Oct 29, 2027"). Asked only while some are left. */
  boughtLine?: (left: number, firstExpiry: Date | null) => string
  /** Under the source lines, once, when two sources are held ("Plan credits are used first."). */
  spendNote?: string
}

export interface CreditUsageCardProps {
  /** `usage.credits` as the endpoint gives it. Nothing renders without it (still loading). */
  credits: CreditBalance | null | undefined
  labels: CreditUsageCardLabels
  /** "AI credits". */
  title?: React.ReactNode
  /**
   * `card` stands alone; `plain` sits inside another surface (a menu's drop-up), with no frame;
   * `bar` is the quiet one under a form's action: the bar and one small line, no title.
   */
  variant?: 'card' | 'plain' | 'bar'
  /** Beside the ⓘ, quiet: the host's one action ("Get credits"). */
  action?: React.ReactNode
  /** The ⓘ hands over to the host (one that keeps the details outside a closing menu). Without it the card opens them itself. */
  onInfo?: () => void
  /** Where the details portal to (a host's themed container). */
  container?: HTMLElement | null
  className?: string
}

/**
 * Whether the payload is in the shape these components read. Anything else (an older server's
 * balances by kind, a newer schema) must not be read as numbers: a missing part would show as 0.
 */
export function isCurrentCredits(credits: CreditBalance | null | undefined): credits is CreditBalance {
  return Boolean(
    credits && credits.schema === CREDITS_SCHEMA && credits.bought && typeof credits.bought === 'object',
  )
}

/**
 * Credits as people see them: whole credits, rounded down (a balance can hold a part of a credit,
 * never shown, and nobody is shown more than they have).
 */
function whole(n: number) {
  return Math.floor(n + 1e-9)
}

/** A count as the consumer writes it, else grouped in the browser's locale. */
function writeNumber(labels: Pick<CreditUsageCardLabels, 'number'>, n: number) {
  return labels.number ? labels.number(n) : n.toLocaleString()
}

/** The sources in the order they are spent, which is also the order of their tones. */
const SOURCES: readonly CreditSource[] = ['plan', 'bonus', 'bought']

/**
 * What is left of a part and its total: left as the endpoint says, else total less used, never below
 * 0 nor above the total (a part sent without a total takes used + left).
 */
function partOf(part: CreditPart | undefined) {
  const used = part?.used ?? 0
  const left = Math.max(0, part?.remaining ?? (part?.total ?? 0) - used)
  const total = part?.total ?? used + left
  return { left: whole(Math.min(left, total)), total: whole(total) }
}

/**
 * What is left and the total of each source and of the whole balance, and what is used. A spent
 * bonus still counts here (what was used stays true, and the bar never grows by spending); whether
 * it shows is `shownSources`.
 */
export function creditTotals(credits: CreditBalance) {
  const plan = partOf(credits.plan)
  const bonus = partOf(credits.monthlyTopup)
  const bought = partOf(credits.bought)
  const left = whole(plan.left + bonus.left + bought.left)
  const total = whole(plan.total + bonus.total + bought.total)
  return { plan, bonus, bought, left, total, used: whole(total - left) }
}

export type CreditTotals = ReturnType<typeof creditTotals>

/**
 * The sources the details give a row, in spend order: the plan and bought credits whenever they have
 * a total, the bonus only while some is left (a gift shows only while the person has it). The bar's
 * name, the legend and the closing words follow `heldSources` instead: only what has credits left.
 */
export function shownSources(totals: CreditTotals): { source: CreditSource; left: number; total: number }[] {
  return SOURCES.map((source) => ({ source, ...totals[source] }))
    .filter((s) => (s.source === 'bonus' ? s.left > 0 : s.total > 0))
}

/** The sources the person still holds credits in, in the order they are spent. */
export function heldSources(totals: CreditTotals): CreditSource[] {
  return SOURCES.filter((source) => totals[source].left > 0)
}

/** What is left of the balance, never below 0. */
export function creditsRemaining(credits: CreditBalance) {
  return creditTotals(credits).left
}

/** The share of the total each source has left (plan, bonus, bought), for the bar and the ring. */
export function creditSegments(credits: CreditBalance): [number, number, number] {
  return segmentsOf(creditTotals(credits))
}

function segmentsOf(t: CreditTotals): [number, number, number] {
  if (!(t.total > 0)) return [0, 0, 0]
  return [t.plan.left / t.total, t.bonus.left / t.total, t.bought.left / t.total]
}

/** The day a lot expires (UTC), the key its credits are grouped by. */
const dayOf = (at: Date) => at.toISOString().slice(0, 10)

/**
 * The bought credits that expire, summed per day, soonest first. Lots with nothing left or no date
 * (they never expire) are left out; the date given is the day's first expiry.
 */
export function creditExpiryGroups(lots: CreditLot[] | undefined) {
  const byDay = new Map<string, { credits: number; date: Date }>()
  for (const lot of lots ?? []) {
    const remaining = lot.remaining ?? 0
    if (!(remaining > 0) || !lot.expiresAt) continue
    const date = new Date(lot.expiresAt)
    if (Number.isNaN(date.getTime())) continue
    const day = dayOf(date)
    const group = byDay.get(day)
    if (group) {
      group.credits += remaining
      if (date < group.date) group.date = date
    } else byDay.set(day, { credits: remaining, date })
  }
  return [...byDay.values()]
    .map((g) => ({ credits: whole(g.credits), date: g.date }))
    .filter((g) => g.credits > 0)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
}

/** The three sources, in order (plan, bonus, bought), in the theme's first three chart colours. */
const TONES = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3'] as const
const TONE_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)'] as const

/** One bar: what each source has left, side by side, over a faint track of what is used. */
function SegmentBar({ segments, label }: { segments: [number, number, number]; label: string }) {
  return (
    <div role="img" aria-label={label} data-slot="credit-usage-bar" className="flex h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
      {segments.map((share, i) =>
        share > 0 ? (
          <div key={i} data-tone={i} className={cn('h-full', TONES[i])} style={{ width: `${Math.min(share, 1) * 100}%` }} />
        ) : null,
      )}
    </div>
  )
}

/** The card's line: when the monthly credits reset, then the soonest bought credits to expire. */
function summaryLine(credits: CreditBalance, labels: CreditUsageCardLabels) {
  const next = creditExpiryGroups(credits.bought?.lots)[0]
  return [labels.resets, next ? labels.nextExpiry(next.credits, next.date) : null].filter(Boolean).join(' · ')
}

function CreditUsageCard({
  credits,
  labels,
  title,
  variant = 'card',
  action,
  onInfo,
  container,
  className,
}: CreditUsageCardProps) {
  const [details, setDetails] = React.useState(false)
  if (!credits) return null
  const current = isCurrentCredits(credits)
  const totals = current ? creditTotals(credits) : null
  const line = current ? summaryLine(credits, labels) : ''
  // With the consumer's source lines, one line per source the person has, then the spend order.
  const sourceLines: string[] = []
  if (current && totals && (labels.planLine || labels.boughtLine)) {
    if (labels.planLine && totals.plan.total > 0) sourceLines.push(labels.planLine(totals.plan.left))
    if (labels.boughtLine && totals.bought.left > 0)
      sourceLines.push(labels.boughtLine(totals.bought.left, creditExpiryGroups(credits.bought?.lots)[0]?.date ?? null))
    if (labels.spendNote && heldSources(totals).length > 1) sourceLines.push(labels.spendNote)
  }
  // Named by the sources it draws (those with credits left); with none, by what is left of the total.
  const barLabel = totals
    ? heldSources(totals)
        .map((source) => `${labels[source]} ${writeNumber(labels, totals[source].left)}`)
        .join(' · ') || `${totals.left} ${labels.left(totals.total)}`
    : ''
  const info = current ? (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={labels.info}
      title={labels.info}
      className={cn('text-foreground/70', variant === 'bar' ? '-mr-1 size-6' : '-mr-1.5 size-7')}
      onClick={() => (onInfo ? onInfo() : setDetails(true))}
    >
      <Info className={variant === 'bar' ? 'size-3.5' : 'size-4'} />
    </Button>
  ) : null
  const dialog =
    current && !onInfo ? (
      <CreditDetailsDialog open={details} onOpenChange={setDetails} credits={credits} labels={labels} container={container} />
    ) : null

  if (variant === 'bar')
    return (
      <>
        <div data-slot="credit-usage-card" data-variant="bar" className={cn('space-y-1.5', className)}>
          {totals ? (
            <>
              <SegmentBar segments={segmentsOf(totals)} label={barLabel} />
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <p title={labels.used(totals.used, totals.total)}>
                  <span className="font-medium tabular-nums text-foreground">{writeNumber(labels, totals.left)}</span> {labels.left(totals.total)}
                  <span className="sr-only">, {labels.used(totals.used, totals.total)}</span>
                </p>
                <div className="flex items-center gap-1">
                  {action ? <div data-slot="credit-usage-action">{action}</div> : null}
                  {info}
                </div>
              </div>
            </>
          ) : (
            <p role="status" className="text-xs text-muted-foreground">
              {labels.reload}
            </p>
          )}
        </div>
        {dialog}
      </>
    )

  const content = (
    <div data-slot="credit-usage-card" data-variant={variant} className={cn('space-y-3', variant === 'plain' && className)}>
      <div className="flex items-center justify-between gap-3">
        {title ? <h3 className="text-sm font-semibold">{title}</h3> : <div />}
        <div className="flex items-center gap-2">
          {action ? <div data-slot="credit-usage-action" className="text-xs text-muted-foreground">{action}</div> : null}
          {info}
        </div>
      </div>
      {totals ? (
        <>
          {/* What is left, said as left; what is used comes on hover, to a screen reader, and in the details. */}
          <p className="flex items-baseline gap-1.5" title={labels.used(totals.used, totals.total)}>
            <span className="text-xl font-semibold leading-none tabular-nums">{writeNumber(labels, totals.left)}</span>
            <span className="text-sm text-muted-foreground">{labels.left(totals.total)}</span>
            <span className="sr-only">, {labels.used(totals.used, totals.total)}</span>
          </p>
          <SegmentBar segments={segmentsOf(totals)} label={barLabel} />
          {sourceLines.length ? (
            <div data-slot="credit-usage-sources" className="space-y-0.5 text-xs text-muted-foreground">
              {sourceLines.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </div>
          ) : line ? (
            <p className="text-xs text-muted-foreground">{line}</p>
          ) : null}
        </>
      ) : (
        <p role="status" className="text-xs text-muted-foreground">
          {labels.reload}
        </p>
      )}
    </div>
  )

  if (variant === 'plain')
    return (
      <>
        {content}
        {dialog}
      </>
    )

  return (
    <>
      <FourCornerCard cornerColors={['var(--color-border-2)']} className={cn('bg-background p-4', className)}>
        {content}
      </FourCornerCard>
      {dialog}
    </>
  )
}

export interface CreditRingProps extends Omit<React.ComponentProps<'svg'>, 'children'> {
  /** The share of the ring each tone fills, in order (plan, bonus, bought), 0 to 1 each. */
  segments: readonly number[]
  /** Width and height in px. */
  size?: number
  /** The ring's stroke in px. */
  thickness?: number
}

/** A circle filled clockwise from the top, one arc per tone, over a faint track of the rest. */
function CreditRing({ segments, size = 18, thickness = 2.5, className, ...props }: CreditRingProps) {
  const r = (size - thickness) / 2
  const length = 2 * Math.PI * r
  let start = 0
  const arcs = segments.map((value, i) => {
    const share = Math.min(1 - start, Math.max(0, Number.isFinite(value) ? value : 0))
    const arc = { i, share, start }
    start += share
    return arc
  })
  return (
    <svg
      data-slot="credit-ring"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden
      className={cn('shrink-0 -rotate-90', className)}
      {...props}
    >
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.12} strokeWidth={thickness} />
      {arcs.map(({ i, share, start: from }) =>
        share > 0 ? (
          <circle
            key={i}
            data-slot="credit-ring-arc"
            data-tone={i}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={TONE_COLORS[i] ?? 'currentColor'}
            strokeWidth={thickness}
            strokeDasharray={`${share * length} ${length}`}
            strokeDashoffset={-from * length}
          />
        ) : null,
      )}
    </svg>
  )
}

export interface CreditDetailsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** `usage.credits` as the endpoint gives it; only a current shape opens. */
  credits: CreditBalance | null | undefined
  labels: CreditUsageCardLabels
  /** Where the dialog portals to (a host's themed container). */
  container?: HTMLElement | null
  /** Classes for the portalled dialog, so a host can theme its portal. */
  className?: string
  /** Where focus goes once it closes (a host whose opener is gone puts it back on its own trigger). */
  onCloseAutoFocus?: (event: Event) => void
}

/** A row of the details: a label and what is left of its total. Rows are spaced, never ruled. */
function DetailRow({ label, left, total, sub }: { label: string; left?: string; total?: string; sub?: boolean }) {
  return (
    <div
      data-slot="credit-details-row"
      className={cn('flex justify-between gap-3 py-1.5 text-sm', sub && 'pl-4 text-muted-foreground')}
    >
      <span>{label}</span>
      {total != null ? (
        <span className="tabular-nums">
          {left} / {total}
        </span>
      ) : null}
    </div>
  )
}

/**
 * CreditDetailsDialog — everything behind the card's ⓘ: a ring in the card's tones with what is left
 * inside, its legend, the monthly credits (plan, bonus) and the bought credits by the day they
 * expire, then the order they are spent in. No lines anywhere: rows are spaced, the dialog has no border.
 */
function CreditDetailsDialog({ open, onOpenChange, credits, labels, container, className, onCloseAutoFocus }: CreditDetailsDialogProps) {
  const current = isCurrentCredits(credits)
  const totals = current ? creditTotals(credits) : null
  // Credits that can no longer be read close the details for good: they never reopen on their own.
  React.useEffect(() => {
    if (open && !current) onOpenChange(false)
  }, [open, current, onOpenChange])
  const shown = totals ? shownSources(totals) : []
  const has = (source: CreditSource) => shown.some((s) => s.source === source)
  // The legend and the closing words follow what the person still holds: the spend order only with
  // two sources or more, how long bought credits last only with some left.
  const held = totals ? heldSources(totals) : []
  const closing = [held.length > 1 ? labels.spendOrder?.(held) : null, held.includes('bought') ? labels.boughtLasts : null]
    .filter(Boolean)
    .join(' ')
  // The monthly row sums the monthly rows it shows (a spent bonus is not among them).
  const monthly = shown.filter((s) => s.source !== 'bought')
  return (
    <Dialog open={open && current} onOpenChange={onOpenChange}>
      <DialogContent
        container={container}
        showCloseButton={false}
        onCloseAutoFocus={onCloseAutoFocus}
        // Without its line the dialog has no description, and says so.
        {...(labels.detailsIntro ? {} : { 'aria-describedby': undefined })}
        className={cn('max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md gap-0 overflow-y-auto rounded-lg p-5 sm:p-6', className)}
      >
        {/* The credit name sits inside: the content keeps the library's own dialog-content slot, which hosts style and stack. */}
        <div data-slot="credit-details">
          <div className="flex items-start justify-between gap-3">
            <DialogTitle className="text-base">{labels.detailsTitle}</DialogTitle>
            <DialogClose asChild>
              <Button type="button" variant="ghost" size="icon" aria-label={labels.close} className="-mr-2 -mt-1.5 size-7 text-foreground/70">
                <X className="size-4" />
              </Button>
            </DialogClose>
          </div>
          {labels.detailsIntro ? <DialogDescription className="mt-1.5">{labels.detailsIntro}</DialogDescription> : null}
          {current && totals ? (
            <>
              <div className="relative mx-auto my-5 size-40">
                <CreditRing segments={segmentsOf(totals)} size={160} thickness={22} className="size-40" />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-semibold leading-none tabular-nums">{writeNumber(labels, totals.left)}</span>
                  <span className="mt-1 text-xs text-muted-foreground">{labels.left(totals.total)}</span>
                </div>
              </div>
              {held.length ? (
                <ul data-slot="credit-details-legend" className="mb-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {held.map((source) => {
                    const tone = SOURCES.indexOf(source)
                    return (
                      <li key={source} className="flex items-center gap-1.5">
                        <span aria-hidden className={cn('size-2 rounded-sm', TONES[tone])} />
                        {labels[source]} {writeNumber(labels, totals[source].left)}
                      </li>
                    )
                  })}
                </ul>
              ) : null}
              <p data-slot="credit-details-used" className="mb-3 text-xs text-muted-foreground">
                {labels.used(totals.used, totals.total)}
              </p>
              <div>
                {monthly.length ? (
                  <>
                    <DetailRow
                      label={labels.monthlyCredits}
                      left={writeNumber(labels, whole(monthly.reduce((sum, s) => sum + s.left, 0)))}
                      total={writeNumber(labels, whole(monthly.reduce((sum, s) => sum + s.total, 0)))}
                    />
                    {has('plan') ? (
                      <DetailRow
                        sub
                        label={labels.planNote ? `${labels.plan} · ${labels.planNote}` : labels.plan}
                        left={writeNumber(labels, totals.plan.left)}
                        total={writeNumber(labels, totals.plan.total)}
                      />
                    ) : null}
                    {has('bonus') ? <DetailRow sub label={labels.bonus} left={writeNumber(labels, totals.bonus.left)} total={writeNumber(labels, totals.bonus.total)} /> : null}
                  </>
                ) : null}
                {has('bought') ? (
                  <>
                    <DetailRow label={labels.boughtCredits} left={writeNumber(labels, totals.bought.left)} total={writeNumber(labels, totals.bought.total)} />
                    {creditExpiryGroups(credits.bought?.lots).map((group) => (
                      <DetailRow key={dayOf(group.date)} sub label={labels.expiresOn(group.credits, group.date)} />
                    ))}
                  </>
                ) : null}
              </div>
              {closing ? <p className="mt-4 text-xs text-muted-foreground">{closing}</p> : null}
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export { CreditDetailsDialog, CreditRing, CreditUsageCard }
