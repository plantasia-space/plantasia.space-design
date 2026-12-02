'use client'

import { AlarmClockCheck, ChevronDown, Eye, Layers, MapPinned, Play } from 'lucide-react'
import * as React from 'react'

import { Avatar, AvatarFallback, AvatarImage } from '../avatar'
import { Button } from '../button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../tooltip'
import { formatUserCount } from '../user-card'
import { cn } from '../utils'

/**
 * The parts every entity card is made of — released or unreleased, on a page or in a player — so
 * the cards on the site and the cards in the Orbiter app are the same card.
 */

/** A hint on hover and focus; without content the child is shown alone. Brings its own provider. */
export function EntityHint({ content, children }: { content?: React.ReactNode; children: React.ReactElement }) {
  if (!content) return children
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent>{content}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export interface EntityCardHeaderProps {
  title: React.ReactNode
  /** Secondary line under the title (owner name, snapshot, item count…). */
  subtitle?: React.ReactNode
  leftActions?: React.ReactNode
  rightActions?: React.ReactNode
  /** Collection rows render a left-aligned title; every other card centres it. */
  align?: 'center' | 'start'
  className?: string
}

/**
 * The one header every entity card uses.
 *
 * The side slots are equal-width grid tracks, so the title sits on the card's centre line whatever
 * the sides hold — including nothing at all. Below `sm` the title takes its own row and the two
 * action slots share the row beneath it.
 */
export function EntityCardHeader({
  title,
  subtitle,
  leftActions,
  rightActions,
  align = 'center',
  className,
}: EntityCardHeaderProps) {
  const isStart = align === 'start'
  return (
    <div data-slot="entity-card-header" className={cn('w-full', className)}>
      <div
        className={cn(
          'grid w-full items-center gap-x-3 gap-y-2',
          "grid-cols-[1fr_auto] [grid-template-areas:'title_title''left_right']",
          "sm:[grid-template-areas:'left_title_right']",
          // Equal 1fr side tracks put the title on the card's centre line whatever the sides hold.
          // A left-aligned title instead lets the title track take the slack.
          isStart ? 'sm:grid-cols-[auto_1fr_auto]' : 'sm:grid-cols-[1fr_auto_1fr]'
        )}
      >
        <div className="flex items-center gap-1 justify-self-start [grid-area:left]">{leftActions}</div>
        <div className={cn('min-w-0 [grid-area:title]', isStart ? 'text-left' : 'text-center')}>
          <h2 className="title-balance w-full font-semibold text-base sm:text-lg">{title}</h2>
          {subtitle ? <p className="text-muted-foreground text-xs sm:text-sm">{subtitle}</p> : null}
        </div>
        <div className="flex items-center gap-1 justify-self-end [grid-area:right]">{rightActions}</div>
      </div>
    </div>
  )
}

export interface CardExpandFooterProps {
  expanded: boolean
  onToggle: () => void
  /** Translate at the call site. */
  expandLabel: string
  collapseLabel: string
  className?: string
  iconClassName?: string
}

/** The card's own "show details" chevron, across its full width. */
export function CardExpandFooter({
  expanded,
  onToggle,
  expandLabel,
  collapseLabel,
  className,
  iconClassName,
}: CardExpandFooterProps) {
  const label = expanded ? collapseLabel : expandLabel
  return (
    <EntityHint content={label}>
      <Button
        data-slot="card-expand-footer"
        variant="ghost"
        type="button"
        aria-label={label}
        className={cn('group h-11 w-full rounded-lg text-foreground', className)}
        onClick={onToggle}
      >
        <ChevronDown
          strokeWidth={2.6}
          className={cn(
            'size-6 text-current transition-transform transition-colors group-aria-pressed:text-[color:var(--color-background)]',
            expanded ? 'rotate-180' : 'rotate-0',
            iconClassName
          )}
        />
      </Button>
    </EntityHint>
  )
}

/** The card's centred row of labels (kind, audience, licence, the load flask…). */
export function EntityBadgeRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div data-slot="entity-badge-row" className={cn('flex min-w-0 max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-3', className)}>
      {children}
    </div>
  )
}

export interface EntityAvatarProps {
  /**
   * Every image the payload offers for this person, best first. A URL that is present but broken
   * advances to the next one rather than falling back to initials.
   */
  sources: string[]
  /** Accessible name. */
  label: string
  /** Shown when no image loads. */
  initials: string
  /** Rendered pixel size. */
  size?: number
  className?: string
}

/** The one creator avatar every entity card uses. */
export function EntityAvatar({ sources, label, initials, size = 24, className }: EntityAvatarProps) {
  const [index, setIndex] = React.useState(0)
  // Reset on the URLs themselves, not on the array's identity: callers rebuild it every render.
  const key = sources.join('|')
  React.useEffect(() => setIndex(0), [key])
  const src = sources[index]
  return (
    <Avatar size={size} className={className} data-slot="entity-avatar">
      {/* Radix probes the image itself and mounts the <img> only once it loaded, so a plain
          `onError` never fires: `onLoadingStatusChange` reports the failure, `key` remounts the
          probe for the next candidate. */}
      <AvatarImage
        key={src}
        src={src}
        alt={label}
        onLoadingStatusChange={(status) => {
          if (status === 'error') setIndex((current) => current + 1)
        }}
      />
      <AvatarFallback style={{ fontSize: Math.max(9, Math.round(size * 0.4)) }}>{initials}</AvatarFallback>
    </Avatar>
  )
}

/** The Orbiter's power mark: it turns an Orbiter on, and counts the times one was used. */
export function OrbiterPowerIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} {...props}>
      <path d="M12 2v10M8.5 6.5a8 8 0 1 0 7 0" />
    </svg>
  )
}

/** A time counted in seconds, for a glance: "12 min", "3.5 hr". */
export function formatStatTime(seconds: number): string {
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`
  const hours = seconds / 3600
  if (hours < 1000) {
    const rounded = Math.round(hours * 10) / 10
    return `${rounded % 1 === 0 ? String(Math.round(rounded)) : rounded.toFixed(1)} hr`
  }
  return `${formatUserCount(Math.round(hours))} hr`
}

export type EntityStatKind = 'plays' | 'playTime' | 'items' | 'views' | 'uses' | 'useTime' | 'visits' | 'visitTime'

const STAT_ICON: Record<EntityStatKind, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
  plays: Play,
  playTime: AlarmClockCheck,
  items: Layers,
  views: Eye,
  uses: OrbiterPowerIcon,
  useTime: AlarmClockCheck,
  visits: MapPinned,
  visitTime: AlarmClockCheck,
}
const STAT_ORDER: EntityStatKind[] = ['plays', 'playTime', 'items', 'views', 'uses', 'useTime', 'visits', 'visitTime']
const isTime = (kind: EntityStatKind) => kind === 'playTime' || kind === 'useTime' || kind === 'visitTime'

export interface EntityStatsProps {
  /** The counts an entity has; a missing one is not shown, a time under a minute neither. */
  stats: Partial<Record<EntityStatKind, number | null>>
  /** What each count is, for its hint. Translate at the call site. */
  labels: Partial<Record<EntityStatKind, string>>
  density?: 'default' | 'compact'
  /** Shown after the counts, in the same row (the site's heart, star and comment buttons). */
  children?: React.ReactNode
  className?: string
}

/** An entity's counts — plays, uses, visits and the time spent — in one centred row. */
export function EntityStats({ stats, labels, density = 'default', children, className }: EntityStatsProps) {
  const compact = density === 'compact'
  const span = compact
    ? 'inline-flex h-7 items-center gap-1 px-1.5 text-[11px] text-muted-foreground whitespace-nowrap'
    : 'inline-flex h-8 items-center gap-1 px-1.5 text-xs text-muted-foreground whitespace-nowrap'
  const icon = compact ? 'h-3 w-3' : 'h-3.5 w-3.5'
  return (
    <div data-slot="entity-stats" className={cn('w-full', className)}>
      <div className={cn('flex items-center justify-center', compact ? 'gap-0.5' : 'gap-1')}>
        {STAT_ORDER.map((kind) => {
          const value = stats[kind]
          if (typeof value !== 'number' || (isTime(kind) && value < 60)) return null
          const Glyph = STAT_ICON[kind]
          return (
            <EntityHint key={kind} content={labels[kind]}>
              <span className={span}>
                <Glyph className={icon} aria-hidden />
                <span className="font-medium tabular-nums">{isTime(kind) ? formatStatTime(value) : formatUserCount(value)}</span>
              </span>
            </EntityHint>
          )
        })}
        {children}
      </div>
    </div>
  )
}
