'use client'

import { Check, Clapperboard } from 'lucide-react'
import * as React from 'react'

import { Badge } from '../badge'
import { entityFrameClass } from '../entity-frames'
import FourCornerCard from '../four-corner-card'
import { Icon } from '../icons/Icon'
import { OfficialMark } from '../official-mark'
import { cn } from '../utils'

/**
 * The small card an entity is shown as in a list — a search result, a collection's items, an audio's
 * World and Orbiter: its name, its cover in its entity's frame, its counts, who made it and what kind
 * it is. The site and the Orbiter app render the same one. Whatever only an app can do (links, the
 * entity menu, hover cards, hearts and stars) comes in through slots, already translated.
 */

export type MiniCardEntity = 'tracks' | 'orbiters' | 'worlds' | 'clips' | 'users' | 'collections'

/** Each kind's glyph, for the kind label and an imageless cover. */
function KindGlyph({ type, className }: { type: MiniCardEntity; className?: string }) {
  if (type === 'clips') return <Clapperboard className={className} aria-hidden />
  const name = { tracks: 'track', orbiters: 'orbiter', worlds: 'entangled-world', users: 'xplorer', collections: 'collection' }[type]
  return <Icon name={name} className={className} aria-hidden />
}

/** The shapes that are cut rather than framed: an Orbiter's hexagon and a collection's diamond. */
const CUT_SHAPE: Partial<Record<MiniCardEntity, string>> = {
  collections: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
  orbiters: 'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)',
}

/** Each kind's tint for its kind label, the same on every list a mini card appears in. */
export const MINI_CARD_ACCENT: Record<MiniCardEntity, string> = {
  tracks: 'bg-purple-100 text-purple-700 dark:bg-purple-400/20 dark:text-purple-200',
  orbiters: 'bg-amber-100 text-amber-700 dark:bg-amber-400/20 dark:text-amber-200',
  worlds: 'bg-blue-100 text-blue-700 dark:bg-blue-400/20 dark:text-blue-200',
  clips: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-400/20 dark:text-cyan-200',
  users: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-200',
  collections: 'bg-rose-100 text-rose-700 dark:bg-rose-400/20 dark:text-rose-200',
}

type CornerColors = string | [string] | [string, string] | [string, string, string] | [string, string, string, string]

export interface EntityMiniCardProps {
  type: MiniCardEntity
  title: string
  image?: string | null
  /** The official mark's label, when the release is official. */
  official?: string | null
  /** The kind label's words ("Orbiters"), and its tint (the kind's own by default). */
  typeLabel: string
  accentClassName?: string
  /** Replaces the kind label (a collection's own category labels, say). */
  badge?: React.ReactNode
  /** Shown in place of the kind label (a collection's own category and subtype labels). */
  extraBadges?: React.ReactNode
  /** The cover's frame for a kind with no frame of its own (a person without a picture, say). */
  frameClassName?: string
  /** The cover shows a person's picture (a circle). */
  usesProfileImage?: boolean
  /** A clip's cover is landscape at this ratio instead of square. */
  aspectRatio?: number
  /** Shown on an imageless cover with no glyph. */
  fallbackInitial?: string
  /** Wraps the title, e.g. in the app's link to the entity's page. */
  renderTitle?: (title: React.ReactNode) => React.ReactNode
  /** Wraps the cover, e.g. in the app's link to the entity's page. */
  renderCover?: (cover: React.ReactNode) => React.ReactNode
  /** The entity's menu, in the top corner. */
  menu?: React.ReactNode
  /** The entity's counts (and the site's reactions). */
  stats?: React.ReactNode
  /** Who made it. */
  subtitle?: React.ReactNode
  /** Under everything (a picker's own action). */
  action?: React.ReactNode
  /** The entity is gone: the card shows only its cover, this line, and its kind. */
  unavailable?: string | null
  /** The whole card is one choice: it calls `onSelect`, and a chosen card says so with its corners and a tick. */
  selection?: { selected: boolean; onSelect: () => void; label: string }
  cornerColors?: string[]
  context?: string
  className?: string
}

const DEFAULT_CORNER_COLORS = ['var(--color-border-2)']

export function EntityMiniCard({
  type,
  title,
  image,
  official,
  typeLabel,
  accentClassName,
  badge,
  extraBadges,
  frameClassName,
  usesProfileImage = false,
  aspectRatio,
  fallbackInitial = typeLabel.charAt(0),
  renderTitle,
  renderCover,
  menu,
  stats,
  subtitle,
  action,
  unavailable,
  selection,
  cornerColors = DEFAULT_CORNER_COLORS,
  context,
  className,
}: EntityMiniCardProps) {
  const isSelected = selection?.selected === true
  const isWorldImage = type === 'worlds' && Boolean(image) && !usesProfileImage
  const cut = CUT_SHAPE[type]
  const frame = usesProfileImage
    ? 'user-square-frame'
    : type === 'tracks'
      ? entityFrameClass('track')
      : type === 'worlds'
        ? image
          ? entityFrameClass('world')
          : 'rounded-xl'
        : frameClassName ?? 'rounded-xl border border-border'

  const mediaBody = image ? (
    <img src={image} alt={title} className="h-full w-full object-cover" style={isWorldImage ? { objectPosition: 'center -10px' } : undefined} />
  ) : type ? (
    <KindGlyph type={type} className="h-8 w-8 text-muted-foreground" />
  ) : (
    <span className="text-base font-semibold text-muted-foreground">{fallbackInitial}</span>
  )
  const media = cut ? (
    <div
      className={cn(
        'relative flex h-24 w-24 items-center justify-center overflow-hidden bg-background text-[10px] text-muted-foreground',
        type === 'orbiters' && 'entity-mini-card-orbiter'
      )}
      style={{ clipPath: cut }}
    >
      {mediaBody}
    </div>
  ) : (
    <div
      className={cn(
        'relative flex h-24 items-center justify-center overflow-hidden',
        !usesProfileImage && type !== 'worlds' && 'bg-muted',
        aspectRatio ? 'rounded-md' : cn('w-24', frame)
      )}
      style={aspectRatio ? { aspectRatio: String(aspectRatio) } : undefined}
    >
      {mediaBody}
    </div>
  )

  const kindLabel = badge ?? (
    <Badge tone="neutral" className={cn('rounded-full border-transparent gap-1.5', accentClassName ?? MINI_CARD_ACCENT[type])}>
      <KindGlyph type={type} className="h-3.5 w-3.5 shrink-0" />
      <span>{typeLabel}</span>
    </Badge>
  )
  const titleInner = <span>{title}</span>

  const card = (
    <FourCornerCard
      className={cn('relative z-0 w-full p-5 transition duration-200 ease-out', selection && 'rounded-xl', className)}
      cornerColors={isSelected ? ['var(--success)'] : cornerColors.length ? (cornerColors.slice(0, 4) as CornerColors) : undefined}
      // Chosen corners are half the "this one" signal (the tick is the other half): they read at rest.
      alwaysShowCorners={isSelected}
      data-context={context}
    >
      {unavailable ? (
        <div data-slot="entity-mini-card" className="flex flex-col items-center gap-3 text-center">
          <div className="flex flex-col items-center gap-1.5">{media}</div>
          <p className="text-xs text-muted-foreground px-2 leading-snug">{unavailable}</p>
          {kindLabel}
        </div>
      ) : (
        <div data-slot="entity-mini-card" className="flex flex-col items-center gap-3 text-center">
          <div className="relative w-full pt-1">
            <div className="px-6">
              <h3 className="text-center title-balance text-base font-semibold leading-snug">
                <span className="inline-flex w-full flex-wrap items-center justify-center gap-2">
                  {official ? <OfficialMark label={official} /> : null}
                  <span className="line-clamp-2 break-words">{renderTitle && !selection ? renderTitle(titleInner) : titleInner}</span>
                </span>
              </h3>
            </div>
            {menu && !selection ? <div className="absolute right-0 top-0 z-50 pointer-events-auto">{menu}</div> : null}
          </div>
          <div className="flex flex-col items-center gap-1.5">
            {renderCover && !selection ? renderCover(media) : media}
            {stats && !selection ? <div className="relative z-40 pointer-events-auto">{stats}</div> : null}
          </div>
          {subtitle ? (
            <div className="space-y-1 w-full text-center">
              <div className="text-sm text-muted-foreground break-words">{subtitle}</div>
            </div>
          ) : null}
          {extraBadges ?? kindLabel}
          {action ? <div className="relative z-40 w-full pointer-events-auto">{action}</div> : null}
        </div>
      )}
    </FourCornerCard>
  )

  if (selection) {
    return (
      <button
        type="button"
        onClick={selection.onSelect}
        aria-pressed={isSelected}
        aria-label={selection.label}
        className="relative w-full group block text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {isSelected ? (
          <span
            className="absolute -right-2 -top-2 z-50 inline-flex h-6 w-6 items-center justify-center rounded-full shadow-md"
            // The page background for the tick: high contrast on the success green in both themes.
            style={{ backgroundColor: 'var(--success)', color: 'var(--background)' }}
            aria-hidden
          >
            <Check className="h-3.5 w-3.5" />
          </span>
        ) : null}
        {card}
      </button>
    )
  }
  return <div className="relative w-full group">{card}</div>
}
