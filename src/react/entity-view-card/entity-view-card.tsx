'use client'

import { Calendar } from 'lucide-react'
import * as React from 'react'

import { Collapsible, CollapsibleContent } from '../collapsible'
import FourCornerCard, { type FrameEntity } from '../four-corner-card'
import { WORLD_COVER_POSITION, entityFrameClass } from '../entity-frames'
import { Icon } from '../icons/Icon'
import { LoadFlask, type LoadFlaskStep } from '../load-flask'
import { OfficialMark } from '../official-mark'
import { cn } from '../utils'
import { CardExpandFooter, EntityBadgeRow, EntityCardHeader } from './entity-card-parts'
import {
  OrbiterArchitectureDetails,
  OrbiterPlaysBadge,
  type OrbiterArchitecture,
  type OrbiterArchitectureLabels,
} from './orbiter-architecture'

/**
 * The released entity's card — an Orbiter, an audio, a World — as one component for every app.
 * The site renders it in its feeds and pages; the Orbiter app renders the very same card as a drawer
 * card's details. Its details fold under a chevron; the load flask ends the label row.
 *
 * The card holds no data logic. Whatever only an app can do (links, the realm, menus, hearts and
 * stars, delete dialogs) comes in through slots, already translated.
 */

/** A load meter reading as the card shows it: the flask with its word and its hint. */
export type EntityCardLoad = { total: number; step: LoadFlaskStep; label: string; hint: React.ReactNode }

export interface EntityCardFold {
  expanded: boolean
  onExpandedChange: (expanded: boolean) => void
  /** Translate at the call site. */
  expandLabel: string
  collapseLabel: string
}

interface EntityCardTitleProps {
  /** The entity's name. */
  name: string
  /** The official mark's label, when the release is official. */
  official?: string | null
  /** Wraps the title (official mark + name), e.g. in the app's link to the entity's page. */
  renderTitle?: (title: React.ReactNode) => React.ReactNode
  leftActions?: React.ReactNode
  rightActions?: React.ReactNode
}

interface EntityCardBaseProps extends EntityCardTitleProps {
  /** The details' fold (a chevron at the foot). Without one the details are always open. */
  fold?: EntityCardFold
  className?: string
  /** Rendered last, inside the card (an app's dialogs). */
  after?: React.ReactNode
}

function EntityCardTitle({ name, official, renderTitle }: EntityCardTitleProps) {
  const inner = (
    <>
      {official ? <OfficialMark label={official} /> : null}
      <span>{name}</span>
    </>
  )
  return renderTitle ? <>{renderTitle(inner)}</> : <span className="inline-flex items-center justify-center flex-wrap gap-x-2">{inner}</span>
}

function EntityCardFrame({
  entity,
  fold,
  className,
  title,
  children,
}: {
  entity: FrameEntity
  fold?: EntityCardFold
  className?: string
  title: EntityCardTitleProps
  children: React.ReactNode
}) {
  return (
    <FourCornerCard
      entity={entity}
      className={className}
      header={<EntityCardHeader title={<EntityCardTitle {...title} />} leftActions={title.leftActions} rightActions={title.rightActions} />}
      footer={
        fold ? (
          <CardExpandFooter
            expanded={fold.expanded}
            onToggle={() => fold.onExpandedChange(!fold.expanded)}
            expandLabel={fold.expandLabel}
            collapseLabel={fold.collapseLabel}
          />
        ) : undefined
      }
    >
      {/* One fold around the whole body: the details open in place. */}
      {/* Without a fold the card has no chevron, so its details are simply open. */}
      <Collapsible data-slot="entity-view-card" open={fold ? fold.expanded : true} onOpenChange={fold?.onExpandedChange}>
        {children}
      </Collapsible>
    </FourCornerCard>
  )
}

/** The load flask at the end of the label row, in its step's own colour. */
export function EntityCardLoadFlask({ load }: { load: EntityCardLoad }) {
  return <LoadFlask total={load.total} step={load.step} size={14} label={load.label} hint={load.hint} />
}

export interface EntityCoverProps {
  image?: string | null
  alt: string
  /** Which entity the cover is: it is drawn in that entity's frame. */
  entity: FrameEntity
  /** The glyph shown when there is no image. */
  fallbackIcon: string
  /** Pressing the cover (the site turns the Orbiter on and off with it). */
  onPress?: () => void
  pressLabel?: string
  pressed?: boolean
  className?: string
}

/** A released entity's cover, in its entity's frame. Pressable when `onPress` is given. */
export function EntityCover({ image, alt, entity, fallbackIcon, onPress, pressLabel, pressed, className }: EntityCoverProps) {
  // An imageless World keeps the plain tile: the circle frame forces a transparent background,
  // which would erase the glyph standing in for the picture.
  const frame = entity === 'world' && !image ? null : entityFrameClass(entity)
  const picture = (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden bg-background text-[10px] text-muted-foreground',
        'aspect-square w-[calc(100%+1rem)] max-w-none -mx-2 sm:mx-0 sm:w-full sm:max-w-sm',
        // A frame owns its shape; only a cover without one gets the rounded tile.
        frame ?? 'rounded-xl sm:rounded-2xl',
        className
      )}
    >
      {image ? (
        <img
          src={image}
          alt={alt}
          className="h-full w-full object-cover"
          loading="lazy"
          // World posters are portrait and their subject sits high: the square crop keeps it.
          style={entity === 'world' ? { objectPosition: WORLD_COVER_POSITION } : undefined}
        />
      ) : (
        <Icon name={fallbackIcon} className="h-16 w-16 text-muted-foreground" aria-hidden />
      )}
    </div>
  )
  if (!onPress) return <div className="flex w-full justify-center">{picture}</div>
  // A box of its own (the cover's full width), so the keyboard's focus has something to show on.
  return (
    <div
      className="flex w-full cursor-pointer justify-center"
      role="button"
      tabIndex={0}
      aria-label={pressLabel}
      aria-pressed={pressed}
      onClick={onPress}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onPress()
        }
      }}
    >
      {picture}
    </div>
  )
}

/** A person on a card: their avatar and name, the name already linked by the app if it links. */
export type EntityCardPerson = { key: string; avatar: React.ReactNode; name: React.ReactNode }

/* ─────────────────────────────── Orbiter ─────────────────────────────── */

export interface OrbiterEntityCardProps extends EntityCardBaseProps {
  /** The Orbiter playing in the card (the site's realm), above everything. */
  realm?: React.ReactNode
  cover: React.ReactNode
  stats?: React.ReactNode
  owner?: { avatar: React.ReactNode; name: React.ReactNode; lines?: (string | null | undefined)[] }
  description?: string | null
  architecture?: { value: OrbiterArchitecture; labels: OrbiterArchitectureLabels; key?: string } | null
  /** What it plays (World I's instrument), with its translated word. */
  plays?: { value: 'notes' | 'audio'; label: string } | null
  load?: EntityCardLoad | null
  /** The site's own labels (archived, audience, role), between what it plays and the flask. */
  badges?: React.ReactNode
  /** Under the labels (the site's collection extras). */
  children?: React.ReactNode
  error?: string | null
}

export function OrbiterEntityCard({
  fold,
  className,
  after,
  realm,
  cover,
  stats,
  owner,
  description,
  architecture,
  plays,
  load,
  badges,
  children,
  error,
  ...title
}: OrbiterEntityCardProps) {
  const badgeRow =
    plays || badges || load ? (
      <EntityBadgeRow>
        {plays ? <OrbiterPlaysBadge plays={plays.value} label={plays.label} /> : null}
        {badges}
        {load ? <EntityCardLoadFlask load={load} /> : null}
      </EntityBadgeRow>
    ) : null
  const ownerRow = owner ? (
    // Creator sits beside the name, as on every other entity card — not above it.
    <div className="flex items-center justify-center gap-3">
      {owner.avatar}
      <div className="space-y-1 text-left">
        <p className="text-sm font-medium text-foreground">{owner.name}</p>
        {(owner.lines ?? []).filter(Boolean).map((line) => (
          <p key={line} className="text-xs text-muted-foreground">
            {line}
          </p>
        ))}
      </div>
    </div>
  ) : null
  const descriptionBlock =
    typeof description === 'string' && description ? (
      <p className="w-full max-w-[300px] whitespace-pre-wrap text-pretty text-[13px] text-foreground/80 leading-relaxed [overflow-wrap:anywhere]">
        {/* A run of empty lines reads as one: the text is the author's, the card's height is not. */}
        {description.replace(/(\r?\n[ \t]*){2,}\r?\n/g, '\n\n')}
      </p>
    ) : null
  // Keyed by the release it draws: a pick made on one Orbiter does not carry to the next.
  const architectureBlock = architecture ? (
    <OrbiterArchitectureDetails key={architecture.key} architecture={architecture.value} labels={architecture.labels} />
  ) : null
  const errorLine = error ? (
    <p className="text-[11px] text-destructive text-center border border-destructive/30 bg-destructive/5 rounded-md px-2 py-1 w-full">
      {error}
    </p>
  ) : null

  return (
    <EntityCardFrame
      entity="orbiter"
      fold={fold}
      title={title}
      className={cn('mb-6 w-full max-w-full min-w-0 px-2 py-3 sm:mb-8 sm:px-4 sm:py-4 md:px-6 md:py-6', className)}
    >
      {realm}
      <div className="space-y-5">
        <div className="flex flex-col items-center text-center gap-4 sm:gap-5">
          {cover}
          {stats ? <div className="w-full max-w-none sm:max-w-sm">{stats}</div> : null}
          {ownerRow}
        </div>
        <CollapsibleContent>
          <div className="flex flex-col items-center text-center gap-6">
            {descriptionBlock}
            {architectureBlock}
          </div>
        </CollapsibleContent>
        {badgeRow}
        {children ? <div className="w-full">{children}</div> : null}
        {errorLine}
      </div>
      {after}
    </EntityCardFrame>
  )
}

/* ─────────────────────────────── Audio ─────────────────────────────── */

/** One "label value" line of an audio's details (Description, Credits, Created on). */
function DetailLine({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="text-sm text-center">
      <span className="font-semibold">{label} </span>
      <span className="text-muted-foreground">{children}</span>
    </div>
  )
}

export interface TrackEntityCardProps extends EntityCardBaseProps {
  /** The Orbiter playing the audio in the card (the site's realm), above the cover. */
  realm?: React.ReactNode
  /** The cover block, its own spacing included (`EntityCover` where the app has no framing of its own). */
  cover: React.ReactNode
  stats?: React.ReactNode
  /** Who made it: the heading ("Artist", "Artists") and each artist. */
  artists: { label: string; people: EntityCardPerson[] }
  /** The version browser, when the audio has more than one: under the artists while folded, under the date in the details. */
  versions?: React.ReactNode
  owner?: { label: string; avatar: React.ReactNode; name: React.ReactNode; handle?: string | null } | null
  description?: { label: string; content: React.ReactNode } | null
  credits?: { label: string; text: string } | null
  createdOn?: { label: string; value: React.ReactNode } | null
  /** Its World and Orbiter: their mini cards, laid out side by side on a wide screen. */
  related?: React.ReactNode
  /** The site's own labels (kind, audience, licence), before the flask. */
  badges?: React.ReactNode
  load?: EntityCardLoad | null
  /** Rows under the labels (archived, scheduled). */
  children?: React.ReactNode
}

export function TrackEntityCard({
  fold,
  className,
  after,
  realm,
  cover,
  stats,
  artists,
  versions,
  owner,
  description,
  credits,
  createdOn,
  related,
  badges,
  load,
  children,
  ...title
}: TrackEntityCardProps) {
  const expanded = fold?.expanded ?? false
  const artistsBlock = (
    <div className="mt-5 space-y-4">
      <div className="text-sm text-center font-semibold">{artists.label}</div>
      {artists.people.length > 0 ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {artists.people.map((person) => (
            <div key={person.key} className="flex items-center gap-2 rounded-full bg-muted/40 px-2.5 py-1">
              {person.avatar}
              {person.name}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground text-center">—</p>
      )}
    </div>
  )
  const badgeRow =
    badges || load ? (
      <div className="mt-5">
        <EntityBadgeRow>
          {badges}
          {load ? <EntityCardLoadFlask load={load} /> : null}
        </EntityBadgeRow>
      </div>
    ) : null

  return (
    <EntityCardFrame
      entity="track"
      fold={fold}
      title={title}
      className={cn('mb-8 relative px-4 md:px-6 py-4 md:py-6 w-full max-w-full min-w-0 overflow-hidden', className)}
    >
      {realm}
      {cover}
      {stats ? <div className="mt-5 px-2">{stats}</div> : null}
      {artistsBlock}
      {/* Folded, the version browser sits under the artists; opened, under the date. */}
      {!expanded && versions ? <div className="mt-4 flex justify-center">{versions}</div> : null}
      <CollapsibleContent>
        <div className="mt-5 space-y-4">
          {owner ? (
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-2 justify-center">
                <span className="text-sm font-semibold">{owner.label}</span>
                {owner.avatar}
                {owner.name}
              </div>
              {owner.handle ? <div className="text-xs text-muted-foreground">@{owner.handle}</div> : null}
            </div>
          ) : null}
          {description ? <DetailLine label={description.label}>{description.content}</DetailLine> : null}
          {credits && credits.text.trim() ? <DetailLine label={credits.label}>{credits.text}</DetailLine> : null}
          {createdOn ? <DetailLine label={createdOn.label}>{createdOn.value}</DetailLine> : null}
          {expanded && versions ? <div className="flex justify-center">{versions}</div> : null}
          {related ? (
            <div className="pt-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{related}</div>
            </div>
          ) : null}
        </div>
      </CollapsibleContent>
      {badgeRow}
      {children}
      {after}
    </EntityCardFrame>
  )
}

/* ─────────────────────────────── World ─────────────────────────────── */

export interface WorldEntityCardProps extends EntityCardBaseProps {
  /** The World itself (the site's realm, or its cover), its own spacing included. */
  stage: React.ReactNode
  stats?: React.ReactNode
  owner?: { avatar: React.ReactNode; name?: React.ReactNode } | null
  scientificName?: { label: string; value: string } | null
  createdOn?: { label: string; value: string } | null
  introduction?: { heading: string; text: string } | null
  /** More details (the site's World media and its elemental balance). */
  details?: React.ReactNode
  /** The details' own open and close timing. */
  detailsStyle?: React.CSSProperties
  /** The site's own labels (audience, archived, role), their own spacing included. */
  badges?: React.ReactNode
  /** Between the owner and the details (the site's hidden image preloads). */
  children?: React.ReactNode
}

export function WorldEntityCard({
  fold,
  className,
  after,
  stage,
  stats,
  owner,
  scientificName,
  createdOn,
  introduction,
  details,
  detailsStyle,
  badges,
  children,
  ...title
}: WorldEntityCardProps) {
  const statsRow = stats ? <div className="mt-3 px-4 sm:px-6">{stats}</div> : null
  return (
    <EntityCardFrame
      entity="world"
      fold={fold}
      title={title}
      className={cn('mb-8 relative px-4 md:px-6 py-4 md:py-6 w-full min-w-0', className)}
    >
      {stage}
      {statsRow}
      {owner ? (
        <div className="mt-3 flex items-center justify-center gap-2 text-sm">
          {owner.avatar}
          {owner.name}
        </div>
      ) : null}
      {children}
      <CollapsibleContent style={detailsStyle}>
        <div className="p-4 sm:p-6 space-y-4">
          {scientificName ? (
            <div className="text-sm text-center">
              <span className="font-medium">{scientificName.label} </span>
              <span className="text-muted-foreground">{scientificName.value}</span>
            </div>
          ) : null}
          {createdOn ? (
            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Calendar className="w-4 h-4" />
              <span>
                {createdOn.label} {createdOn.value}
              </span>
            </div>
          ) : null}
          {introduction ? (
            <div className="text-sm text-center max-w-2xl mx-auto">
              <h3 className="font-serif text-base mb-2">{introduction.heading}</h3>
              <p className="text-muted-foreground leading-relaxed">{introduction.text}</p>
            </div>
          ) : null}
          {details}
        </div>
      </CollapsibleContent>
      {after}
      {badges}
    </EntityCardFrame>
  )
}
