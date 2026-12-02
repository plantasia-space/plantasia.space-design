'use client'

import { ChevronDown, Eye, Globe2, GlobeLock } from 'lucide-react'
import * as React from 'react'

import { Badge } from '../badge'
import { Button } from '../button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '../dropdown-menu'
import { Icon } from '../icons/Icon'
import type { IconName } from '../icons/manifest.generated'
import { cn } from '../utils'

/** The size every label in an entity card's label row shares. */
const LABEL_SIZE = 'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs leading-none'

/** A label of an entity card's label row: a quiet neutral pill, an optional glyph before its words. */
export function EntityLabel({ icon, children, className }: { icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <Badge tone="neutral" className={cn(LABEL_SIZE, className)} data-slot="entity-label">
      {icon}
      {children}
    </Badge>
  )
}

/** Who can see it: a globe, locked when private. `label` is the translated word. */
export function AudienceBadge({ audience, label, className }: { audience?: string | null; label?: React.ReactNode; className?: string }) {
  const normalized = typeof audience === 'string' && audience.trim() ? audience.trim().toLowerCase() : undefined
  const Glyph = normalized === 'private' ? GlobeLock : Globe2
  return (
    <EntityLabel icon={<Glyph className="h-3.5 w-3.5" aria-hidden />} className="capitalize" >
      <span className="leading-none">
        {label ?? (normalized ? normalized.charAt(0).toUpperCase() + normalized.slice(1) : 'Public')}
      </span>
    </EntityLabel>
  )
}

/** An audio's kinds, as the release names them, and each one's glyph (a crossed one for an unknown kind). */
const TRACK_TYPE_ICON: Record<string, IconName> = {
  Music: 'track-music',
  'Spoken Word': 'track-voice',
  Soundscape: 'track-soundscape',
  Other: 'track-other',
}

/** The audio's own kind as the release names it ("Music" when it names none), matched without case. */
export function trackTypeKey(type: string | null | undefined): string {
  const raw = typeof type === 'string' && type.trim() ? type : 'Music'
  return Object.keys(TRACK_TYPE_ICON).find((key) => key.toLowerCase() === raw.toLowerCase()) ?? raw
}

/** What kind of audio it is (Music, Spoken word, Soundscape, Other). `label` is the translated word. */
export function TrackTypeBadge({ type, label, className }: { type?: string | null; label?: string | null; className?: string }) {
  const key = trackTypeKey(type)
  const lower = key.toLowerCase()
  const icon: IconName =
    TRACK_TYPE_ICON[key] ??
    (lower.includes('spoken') ? 'track-voice-off' : lower.includes('sound') ? 'track-soundscape-off' : lower.includes('other') ? 'track-other' : 'track-music-off')
  return (
    <EntityLabel icon={<Icon name={icon} className="h-3.5 w-3.5" aria-hidden />} className={cn('capitalize', className)}>
      <span>{label ?? key}</span>
    </EntityLabel>
  )
}

/** A release's licence terms, as its metadata keeps them. */
export type EntityLicenseDetails = {
  type?: 'creative-commons' | 'all-rights-reserved'
  ccAttribution?: boolean
  ccNoncommercial?: boolean
  ccNoDerivativeWorks?: boolean
  ccShareAlike?: boolean
}

/** Licence terms from whatever a payload holds, or undefined. */
export function normalizeLicenseDetails(raw: unknown): EntityLicenseDetails | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const value = raw as Record<string, unknown>
  return {
    type: value.type === 'creative-commons' ? 'creative-commons' : value.type === 'all-rights-reserved' ? 'all-rights-reserved' : undefined,
    ccAttribution: Boolean(value.ccAttribution),
    ccNoncommercial: Boolean(value.ccNoncommercial),
    ccNoDerivativeWorks: Boolean(value.ccNoDerivativeWorks),
    ccShareAlike: Boolean(value.ccShareAlike),
  }
}

/** The licence's short code: a Creative Commons code (CC-BY-NC-4.0), or ALL-RIGHTS-RESERVED. */
export function buildLicenseCode(licence?: string | null, details?: EntityLicenseDetails): string {
  if (licence && /^CC-/i.test(licence)) return licence
  if (details?.type === 'creative-commons') {
    let code = 'CC-BY'
    if (details.ccNoncommercial) code += '-NC'
    if (details.ccNoDerivativeWorks) code += '-ND'
    else if (details.ccShareAlike) code += '-SA'
    return `${code}-4.0`
  }
  if (licence === 'ALL-RIGHTS-RESERVED' || details?.type === 'all-rights-reserved') return 'ALL-RIGHTS-RESERVED'
  return licence && licence.length > 0 ? licence : 'ALL-RIGHTS-RESERVED'
}

/**
 * The licence label: its short code. Every kind of work wears it (audio, Orbiter, Entangled World,
 * collection, clip). `code` is the code the server already worked out (a release's licence block);
 * `whenNone` says what a work with no licence chosen shows: all-rights-reserved (audio's legacy
 * reading, the default) or nothing.
 */
export function LicenseBadge({
  licence,
  licenseDetails,
  code,
  whenNone = 'all-rights-reserved',
  className,
}: {
  licence?: string | null
  licenseDetails?: EntityLicenseDetails
  code?: string | null
  whenNone?: 'all-rights-reserved' | 'hide'
  className?: string
}) {
  const known = code || (licenseDetails?.type || licence ? buildLicenseCode(licence, licenseDetails) : null)
  if (!known && whenNone === 'hide') return null
  return (
    <EntityLabel className={className}>
      <span data-slot="licence-code">{known || buildLicenseCode()}</span>
    </EntityLabel>
  )
}

export interface TrackVersionRow {
  version: number
  snapshotAt?: string | null
  status?: string | null
  isActive?: boolean
}

export interface TrackVersionSelectorLabels {
  history: string
  viewHelp: string
  latest: string
  viewing: string
  none: string
}

const VERSION_TAG_CLASS = 'max-w-xs truncate text-center min-w-0'

/**
 * A card's own, read-only version browser: choosing a version re-feeds only the card that owns
 * it — no rollback, the latest release is always the default.
 */
export function TrackVersionSelector({
  versions,
  latestVersion,
  shownVersion,
  onSelect,
  disabled,
  labels,
}: {
  versions: TrackVersionRow[]
  /** The live/default version — always the latest release. */
  latestVersion: number | null
  /** Which version's snapshot the card is showing. */
  shownVersion: number | null
  onSelect: (version: number) => void
  disabled?: boolean
  labels: TrackVersionSelectorLabels
}) {
  const shown = shownVersion ?? latestVersion
  const viewingOlder = shown != null && latestVersion != null && shown !== latestVersion
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="sm" disabled={disabled} className="gap-2" aria-label={labels.history}>
          <span className={`inline-block h-2 w-2 rounded-full ${viewingOlder ? 'bg-secondary' : 'bg-primary'}`} />
          <span>{shown != null ? `v${shown}` : '—'}</span>
          {viewingOlder ? (
            <Badge tone="neutral" className={VERSION_TAG_CLASS}>
              {labels.viewing}
            </Badge>
          ) : latestVersion != null ? (
            <Badge tone="neutral" className={VERSION_TAG_CLASS}>
              {labels.latest}
            </Badge>
          ) : null}
          <ChevronDown className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center" className="w-80">
        <DropdownMenuLabel className="flex flex-col gap-1">
          <span>{labels.history}</span>
          <span className="text-xs font-normal text-muted-foreground">{labels.viewHelp}</span>
        </DropdownMenuLabel>
        {versions.length === 0 ? (
          <div className="px-2 py-3 text-sm text-muted-foreground">{labels.none}</div>
        ) : (
          versions.map((v) => {
            const isLatest = v.version === latestVersion
            const isShown = v.version === shown && viewingOlder
            return (
              <DropdownMenuItem
                key={v.version}
                onSelect={(e) => {
                  e.preventDefault()
                  onSelect(v.version)
                }}
                className={isShown ? 'bg-secondary/10' : isLatest ? 'bg-primary/5' : undefined}
              >
                <span className="flex w-full items-center gap-2">
                  <span className="text-sm">v{v.version}</span>
                  {isLatest ? (
                    <Badge tone="neutral" className={VERSION_TAG_CLASS}>
                      {labels.latest}
                    </Badge>
                  ) : null}
                  {isShown ? (
                    <Badge tone="neutral" className={VERSION_TAG_CLASS}>
                      {labels.viewing}
                    </Badge>
                  ) : null}
                  {v.snapshotAt ? (
                    <span className="ml-auto text-xs text-muted-foreground">{new Date(v.snapshotAt).toLocaleDateString()}</span>
                  ) : (
                    <span className="ml-auto" />
                  )}
                  <Eye className="h-3.5 w-3.5 shrink-0 opacity-60" />
                </span>
              </DropdownMenuItem>
            )
          })
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
