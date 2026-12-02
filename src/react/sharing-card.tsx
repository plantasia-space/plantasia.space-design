'use client'

import * as React from 'react'
import { User, Users, X } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from './avatar'
import { Badge } from './badge'
import {
  EntitySearchCombobox,
  type EntitySearchGroups,
  type EntitySearchResult,
} from './entity-search-combobox'
import FourCornerCard from './four-corner-card'
import { Label } from './label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select'
import { cn } from './utils'

/**
 * What someone may do with a shared entity, least to most: see it, release it, change it. The same
 * three roles apply to worlds, collections and Orbiters.
 */
export type SharingRole = 'viewer' | 'publisher' | 'editor'

export const SHARING_ROLES: readonly SharingRole[] = Object.freeze(['viewer', 'publisher', 'editor'])

/** The people an entity is shared with, by role: user ids, one role each, the owner never listed. */
export interface SharingRoster {
  editors: string[]
  publishers: string[]
  viewers: string[]
}

/**
 * Who else can open the entity. Restricted: only the people on the roster. Otherwise anyone with the
 * link, in `publicRole` (null reads as viewer).
 */
export interface SharingAccess {
  isRestricted: boolean
  publicRole: SharingRole | null
}

/** A person as the card shows them. `handle` is shown as `@handle` when there is no name. */
export interface SharingPerson {
  id: string
  name?: string | null
  handle?: string | null
  imageUrl?: string | null
}

const HIGHEST_FIRST: readonly SharingRole[] = ['editor', 'publisher', 'viewer']

const LIST_OF: Record<SharingRole, keyof SharingRoster> = {
  viewer: 'viewers',
  publisher: 'publishers',
  editor: 'editors',
}

/**
 * The role `id` has on the roster, or null when it is not on it. Someone listed twice holds the
 * higher role, as the platform reads it.
 */
export function sharingRoleOf(roster: SharingRoster, id: string): SharingRole | null {
  return HIGHEST_FIRST.find((role) => roster[LIST_OF[role]].includes(id)) ?? null
}

/**
 * The roster with `id` given `role` (null takes them off it). A person holds one role, so they are
 * taken out of the other lists; the lists come back sorted and de-duplicated, which is how the
 * platform stores them.
 */
export function withSharingRole(roster: SharingRoster, id: string, role: SharingRole | null): SharingRoster {
  const next = {} as SharingRoster
  for (const r of SHARING_ROLES) {
    const list = new Set(roster[LIST_OF[r]].filter((x) => x !== id))
    if (r === role) list.add(id)
    next[LIST_OF[r]] = [...list].sort()
  }
  return next
}

export interface SharingCardLabels {
  title: string
  addPeople: string
  rolesReadOnly: string
  searchPlaceholder: string
  searching: string
  noPeople: string
  suggested: string
  results: string
  headings: Record<SharingRole, string>
  remove: string
  generalAccess: string
  accessOwnerOnly: string
  access: string
  restricted: string
  anyone: string
  role: string
  roles: Record<SharingRole, string>
}

const DEFAULT_LABELS: SharingCardLabels = {
  title: 'Collaboration',
  addPeople: 'Add xPlorers',
  rolesReadOnly: 'Only the owner and editors can change who works on this.',
  searchPlaceholder: 'Search xPlorers...',
  searching: 'Searching...',
  noPeople: 'No xPlorers found',
  suggested: 'Suggested xPlorers',
  results: 'Search Results',
  headings: { viewer: 'Viewers', publisher: 'Publishers', editor: 'Editors' },
  remove: 'Remove collaborator',
  generalAccess: 'General Access',
  accessOwnerOnly: 'Only the owner can change who can reach this.',
  access: 'Access',
  restricted: 'Restricted',
  anyone: 'Anyone with the link',
  role: 'Role',
  roles: { viewer: 'Viewer', publisher: 'Publisher', editor: 'Editor' },
}

/** What a people search answers: a flat list, or results and suggestions apart. */
export type SharingSearchAnswer = SharingPerson[] | { results?: SharingPerson[]; suggested?: SharingPerson[] }

export interface SharingCardProps {
  roster: SharingRoster
  onRosterChange?: (next: SharingRoster) => void
  access: SharingAccess
  onAccessChange?: (next: SharingAccess) => void
  /** Owner and editors may change the roster. Off unless given. */
  canManageRoles?: boolean
  /** Only the owner may open the entity to anyone with the link. Off unless given. */
  canManageGeneralAccess?: boolean
  /** The owner, who is never on the roster: picking them from the search does nothing. */
  ownerId?: string | null
  /**
   * Finds people to add; an empty query asks for suggestions. The app owns the request, the card
   * only shows the answer.
   */
  searchPeople: (query: string) => Promise<SharingSearchAnswer>
  /** What the app knows about the people on the roster; an unknown id is shown as-is. */
  people?: Record<string, SharingPerson>
  /** Called with each person picked from the search, so the app can remember their details. */
  onPersonPicked?: (person: SharingPerson) => void
  /** Icon beside the title. */
  icon?: React.ComponentType<{ size?: number; className?: string }>
  /** Icon of the people search. */
  searchIcon?: React.ComponentType<{ className?: string }>
  /** Extra header content on the right (an info button, a docs link). */
  headerAction?: React.ReactNode
  /** Portal target for the menus. */
  container?: HTMLElement | null
  labels?: Partial<Omit<SharingCardLabels, 'roles' | 'headings'>> & {
    roles?: Partial<Record<SharingRole, string>>
    headings?: Partial<Record<SharingRole, string>>
  }
  className?: string
  /**
   * Drawn in its corner frame (default). Off where the card sits in a panel that frames it already
   * (a Studio's side panel): no frame, no padding of its own.
   */
  framed?: boolean
}

/** The card's corner frame, or none where a panel frames it already. */
function Frame({ framed, className, children }: { framed: boolean; className?: string; children: React.ReactNode }) {
  if (!framed) return <div className={cn('w-full', className)}>{children}</div>
  return (
    <FourCornerCard cornerColors={['var(--color-border-2)']} className={cn('p-4 md:p-5 w-full', className)}>
      {children}
    </FourCornerCard>
  )
}

const displayName = (person: SharingPerson | undefined, id: string) =>
  person?.name || (person?.handle ? `@${person.handle}` : id)

function toResult(person: SharingPerson): EntitySearchResult {
  return {
    id: person.id,
    title: person.name || person.handle || person.id,
    subtitle: person.handle ? `@${person.handle}` : undefined,
    imageUrl: person.imageUrl ?? null,
  }
}

const selectClass = 'w-full h-9 border-[color:var(--color-border)] shadow-xs'

function RoleSelect({
  value,
  onValueChange,
  disabled,
  roles,
  container,
  label,
  id,
}: {
  value: SharingRole
  onValueChange: (role: SharingRole) => void
  disabled?: boolean
  roles: Record<SharingRole, string>
  container?: HTMLElement | null
  label?: string
  id?: string
}) {
  return (
    <Select value={value} onValueChange={(v) => onValueChange(v as SharingRole)} disabled={disabled}>
      <SelectTrigger id={id} className={selectClass} aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent container={container}>
        {SHARING_ROLES.map((role) => (
          <SelectItem key={role} value={role}>
            {roles[role]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * Who an entity is shared with and who else can reach it: add xPlorers from a search in a role, see
 * them listed by role and remove them, and set general access — restricted, or anyone with the link
 * in a role. Controlled and data-free: the roster and access come in as props, every change goes out
 * through `onRosterChange` / `onAccessChange`, and the app runs the search.
 */
export function SharingCard({
  roster,
  onRosterChange,
  access,
  onAccessChange,
  canManageRoles = false,
  canManageGeneralAccess = false,
  ownerId = null,
  searchPeople,
  people = {},
  onPersonPicked,
  icon: TitleIcon = Users,
  searchIcon,
  headerAction,
  container,
  labels: labelsProp,
  className,
  framed = true,
}: SharingCardProps) {
  const labels: SharingCardLabels = {
    ...DEFAULT_LABELS,
    ...labelsProp,
    roles: { ...DEFAULT_LABELS.roles, ...labelsProp?.roles },
    headings: { ...DEFAULT_LABELS.headings, ...labelsProp?.headings },
  }
  const [addRole, setAddRole] = React.useState<SharingRole>('viewer')
  // What the search returned, so a pick can hand back the whole person, not just a row.
  const seen = React.useRef(new Map<string, SharingPerson>())

  // Held in a ref so a new function each render does not start a new search while the list is open.
  const searchRef = React.useRef(searchPeople)
  searchRef.current = searchPeople
  const ownerRef = React.useRef(ownerId)
  ownerRef.current = ownerId
  const accessId = React.useId()
  const linkRoleId = React.useId()
  const search = React.useCallback(async (query: string): Promise<EntitySearchResult[] | EntitySearchGroups> => {
    const answer = await searchRef.current(query)
    // The owner is never on the roster, so they are not offered.
    const rows = (list?: SharingPerson[]) =>
      list
        ?.filter((p) => p.id !== ownerRef.current)
        .map((p) => {
          seen.current.set(p.id, p)
          return toResult(p)
        })
    // A flat list is grouped by the combobox itself (suggestions for an empty query).
    return Array.isArray(answer) ? rows(answer)! : { results: rows(answer.results), suggested: rows(answer.suggested) }
  }, [])

  // Guarded here as well as at the controls: a pick can land after the viewer lost the right.
  const setRole = (id: string, role: SharingRole | null) => {
    if (canManageRoles && id !== ownerId) onRosterChange?.(withSharingRole(roster, id, role))
  }
  const setAccess = (next: SharingAccess) => {
    if (canManageGeneralAccess) onAccessChange?.(next)
  }
  const linkRole: SharingRole = access.publicRole ?? 'viewer'

  return (
    <Frame framed={framed} className={className}>
      {/* Laid out by its own width, not the screen's: it sits in wide forms and in narrow side panels. */}
      <div data-slot="sharing-card" className="@container space-y-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-serif flex items-center gap-2 text-lg font-semibold">
            <TitleIcon size={18} /> {labels.title}
          </h3>
          {headerAction}
        </div>

        <div data-slot="sharing-card-people" className="space-y-3">
          <h3 className="font-serif text-base @md:text-lg">{labels.addPeople}</h3>
          {!canManageRoles && <p className="text-xs text-muted-foreground">{labels.rolesReadOnly}</p>}
          <div className="flex flex-row flex-wrap items-center gap-2">
            <div className="w-full @md:w-[220px] @md:flex-none">
              <RoleSelect
                value={addRole}
                onValueChange={setAddRole}
                disabled={!canManageRoles}
                roles={labels.roles}
                container={container}
                label={labels.role}
              />
            </div>
            <div className="flex-1 basis-full min-w-0 @md:basis-auto @md:min-w-[200px]">
              <EntitySearchCombobox
                className="w-full"
                search={search}
                icon={searchIcon}
                imageShape="circle"
                disabled={!canManageRoles}
                // A picker, not a field: it never holds a selection, each pick adds someone.
                value={null}
                onValueChange={(row) => {
                  if (!row) return
                  const person = seen.current.get(row.id) ?? { id: row.id, name: row.title }
                  onPersonPicked?.(person)
                  setRole(person.id, addRole)
                }}
                showPreview={false}
                popoverContentProps={{ container }}
                labels={{
                  trigger: labels.searchPlaceholder,
                  searchPlaceholder: labels.searchPlaceholder,
                  loading: labels.searching,
                  empty: labels.noPeople,
                  suggestedHeading: labels.suggested,
                  resultsHeading: labels.results,
                }}
              />
            </div>
          </div>

          {SHARING_ROLES.map((role) => {
            // Someone listed twice is shown once, in the higher role they hold.
            const ids = [...new Set(roster[LIST_OF[role]])].filter((id) => sharingRoleOf(roster, id) === role)
            if (ids.length === 0) return null
            return (
              <div key={role} className="mt-2" data-role={role}>
                <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">{labels.headings[role]}</div>
                <div className="flex flex-wrap gap-2">
                  {ids.map((id) => {
                    const person = people[id] ?? seen.current.get(id)
                    const name = displayName(person, id)
                    return (
                      <Badge
                        key={id}
                        data-slot="sharing-card-person"
                        variant="secondary"
                        className="flex items-center gap-1 px-2 py-1.5"
                      >
                        <Avatar size={16}>
                          <AvatarImage src={person?.imageUrl ?? undefined} alt={name} className="object-cover" />
                          <AvatarFallback className="bg-transparent">
                            <User className="w-4 h-4 text-muted-foreground" />
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm truncate max-w-[140px]">{name}</span>
                        {canManageRoles && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              setRole(id, null)
                            }}
                            className="ml-1 rounded-full hover:bg-destructive/10 hover:text-destructive p-0.5"
                            aria-label={`${labels.remove} ${name}`}
                            title={labels.remove}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </Badge>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

        {/* General access stays with the owner even though editors manage the roster above: making
            an entity reachable by anyone with the link is a decision about the owner's work. */}
        <div data-slot="sharing-card-access" className="space-y-2">
          <h3 className="font-serif text-base @md:text-lg">{labels.generalAccess}</h3>
          {!canManageGeneralAccess && <p className="text-xs text-muted-foreground">{labels.accessOwnerOnly}</p>}
          <div className="flex flex-col @md:flex-row gap-2 items-stretch @md:items-end">
            <div className="@md:w-[220px]">
              <Label htmlFor={accessId} className="block text-xs mb-1">
                {labels.access}
              </Label>
              <Select
                value={access.isRestricted ? 'restricted' : 'anyone'}
                onValueChange={(v) =>
                  setAccess(
                    v === 'restricted'
                      ? { isRestricted: true, publicRole: null }
                      : { isRestricted: false, publicRole: linkRole },
                  )
                }
                disabled={!canManageGeneralAccess}
              >
                <SelectTrigger id={accessId} className={selectClass} aria-label={labels.access}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent container={container}>
                  <SelectItem value="restricted">{labels.restricted}</SelectItem>
                  <SelectItem value="anyone">{labels.anyone}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {!access.isRestricted && (
              <div className="@md:w-[220px]">
                <Label htmlFor={linkRoleId} className="block text-xs mb-1">
                  {labels.role}
                </Label>
                <RoleSelect
                  id={linkRoleId}
                  value={linkRole}
                  onValueChange={(role) => setAccess({ isRestricted: false, publicRole: role })}
                  disabled={!canManageGeneralAccess}
                  roles={labels.roles}
                  container={container}
                  label={labels.role}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </Frame>
  )
}
