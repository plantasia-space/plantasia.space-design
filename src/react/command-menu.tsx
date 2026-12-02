"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"

import { Button } from "./button"
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "./command"
import { EntityThumb, type EntityImageShape } from "./entity-preview-row"
import type { FrameEntity } from "./four-corner-card"
import { ShortcutKeys } from "./shortcut-keys"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip"
import { cn } from "./utils"

/** One command: what it does, the parts of its key (if it has one), and what picking it does. */
export interface CommandMenuItem {
  id: string
  label: string
  /** The parts of its first key, as `ShortcutKeys` shows them: `["⌘", "Z"]`. */
  keys?: string[]
  /** More words it is found by (beside its name and its group's). */
  keywords?: string[]
  onSelect: () => void
}

export interface CommandMenuGroup {
  id: string
  label: string
  items: CommandMenuItem[]
}

/** One thing a scope's search found: a row with its cover, its name and a second line. */
export interface CommandMenuResult {
  id: string
  title: string
  subtitle?: React.ReactNode
  imageUrl?: string | null
  /** The entity it is: its cover takes that entity's frame. */
  entity?: FrameEntity
  /** For non-entity covers (people): circle or rounded square. */
  shape?: EntityImageShape
  /** Shown in the frame when there is no cover. */
  icon?: React.ReactNode
  onSelect: () => void
}

export interface CommandMenuResultGroup {
  id: string
  label: string
  items: CommandMenuResult[]
}

/**
 * One place the menu searches. A scope without `search` is the menu's own commands (`groups`); a
 * scope with one asks it as you type and shows what it returns, as it returns it.
 */
export interface CommandMenuScope {
  id: string
  label: string
  icon: React.ReactNode
  placeholder: string
  search?: (query: string, signal: AbortSignal) => Promise<CommandMenuResultGroup[]>
  /** A last row under the results, for everything the menu does not show ("See all in Search"). */
  more?: { label: string; onSelect: (query: string) => void }
}

export interface CommandMenuProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Its name for screen readers. */
  title: string
  placeholder: string
  /** Shown when nothing matches. */
  emptyLabel: React.ReactNode
  groups: CommandMenuGroup[]
  /**
   * Where it searches, first one by default, picked beside the field or with Tab. With scopes the
   * menu opens as a bare field and shows rows once something is typed.
   */
  scopes?: CommandMenuScope[]
  /** Shown while a scope's search is on its way. */
  loadingLabel?: React.ReactNode
  /** The key named in a scope button's hint. */
  switchHint?: string
  /** Where it is portalled (a fullscreen element, a themed scope). */
  container?: HTMLElement | null
  className?: string
}

/** Every word typed is in the command's name or its group's (no letters scattered across words). */
function matchWords(value: string, search: string, keywords?: string[]): number {
  const text = `${value} ${(keywords ?? []).join(" ")}`.toLowerCase()
  return search
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => text.includes(word))
    ? 1
    : 0
}

/** How long typing rests before a scope is asked. */
const SEARCH_DELAY_MS = 200

type SearchState = { query: string; groups: CommandMenuResultGroup[]; loading: boolean }

/** A scope's search for the query, the last one asked winning; nothing asked for an empty query. */
function useScopeSearch(scope: CommandMenuScope | undefined, query: string): SearchState {
  const [state, setState] = React.useState<SearchState>({ query: "", groups: [], loading: false })
  // Held by reference, so a caller that builds its scopes inline does not re-ask on every render.
  const searchRef = React.useRef(scope?.search)
  searchRef.current = scope?.search
  const hasSearch = !!scope?.search
  const scopeId = scope?.id
  const trimmed = query.trim()
  React.useEffect(() => {
    const search = searchRef.current
    if (!search || !trimmed) {
      setState({ query: "", groups: [], loading: false })
      return
    }
    // The last query's rows go at once: none of them may be picked for this one.
    setState({ query: "", groups: [], loading: true })
    const controller = new AbortController()
    const timer = setTimeout(() => {
      search(trimmed, controller.signal).then(
        (groups) => {
          if (!controller.signal.aborted) setState({ query: trimmed, groups, loading: false })
        },
        () => {
          if (!controller.signal.aborted) setState({ query: trimmed, groups: [], loading: false })
        }
      )
    }, SEARCH_DELAY_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [hasSearch, scopeId, trimmed])
  return state
}

/**
 * The ⌘K menu: an app's commands in groups, searchable by their words, each with its key. Picking
 * one closes the menu, then runs it (after the menu lets go of focus, so it lands on the page). Every
 * app hands in its own commands; the menu looks the same everywhere. With `scopes` it also searches
 * elsewhere (the app's content), one scope at a time, switched with Tab.
 */
export function CommandMenu({
  open,
  onOpenChange,
  title,
  placeholder,
  emptyLabel,
  groups,
  scopes,
  loadingLabel = "Searching…",
  switchHint = "Tab",
  container,
  className,
}: CommandMenuProps) {
  const scoped = !!scopes && scopes.length > 1
  const [scopeIndex, setScopeIndex] = React.useState(0)
  const [query, setQuery] = React.useState("")
  // The selected row, kept here so a scope switch or new results can start again from the first.
  const [selected, setSelected] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)
  // Each opening starts clean, in the first scope.
  React.useEffect(() => {
    if (open) {
      setScopeIndex(0)
      setQuery("")
      setSelected("")
    }
  }, [open])

  const scope = scoped ? scopes[scopeIndex] : undefined
  const searching = !!scope?.search
  const results = useScopeSearch(scope, query)
  // New results select their first row (cmdk keeps a stale pick across a swapped list).
  React.useEffect(() => {
    const first = results.groups.find((group) => group.items.length > 0)
    setSelected(first ? `${first.id}:${first.items[0].id}` : "")
  }, [results])
  const typed = query.trim().length > 0
  const showRows = !scoped || typed

  const pick = (run: () => void) => {
    onOpenChange(false)
    requestAnimationFrame(run)
  }
  const switchScope = (next: number) => {
    if (!scopes) return
    setScopeIndex((next + scopes.length) % scopes.length)
    setSelected("")
    inputRef.current?.focus()
  }

  // Two states: at rest the field and the scope buttons are apart, each its own surface; once
  // something is typed the buttons go and the field becomes the head of one full-width panel.
  const resting = scoped && !typed
  const scopeButtons = resting ? (
    <TooltipProvider delayDuration={300}>
      <div className="flex shrink-0 items-center gap-2" role="radiogroup" aria-label={title}>
        {scopes.map((each, index) => (
          <Tooltip key={each.id}>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                role="radio"
                aria-checked={index === scopeIndex}
                aria-pressed={index === scopeIndex}
                aria-label={each.label}
                data-slot="command-menu-scope"
                className="size-12 rounded-lg border bg-popover shadow-md"
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => switchScope(index)}
              >
                {each.icon}
              </Button>
            </TooltipTrigger>
            <TooltipContent container={container} side="bottom" sideOffset={6}>
              {each.label}
              <span className="ml-2 text-muted-foreground">{switchHint}</span>
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  ) : null

  const resultsReady = results.query === query.trim() && !results.loading
  const resultGroups = searching && resultsReady ? results.groups.filter((group) => group.items.length > 0) : []

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      container={container}
      className={cn(
        "w-[min(42rem,calc(100vw-2rem))] max-w-none sm:max-w-none",
        // A bare field grows downward as rows arrive, so it is pinned near the top, not centred.
        scoped && "top-[18vh] translate-y-0 data-[state=closed]:slide-out-to-top-[18vh] data-[state=open]:slide-in-from-top-[18vh]",
        resting && "overflow-visible bg-transparent shadow-none [&_[cmdk-root]]:bg-transparent [&_[cmdk-root]]:overflow-visible",
        className
      )}
      filter={matchWords}
      shouldFilter={!searching}
      value={selected}
      onValueChange={setSelected}
      showCloseButton={!scoped}
    >
      <CommandInput
        ref={inputRef}
        value={query}
        onValueChange={setQuery}
        placeholder={scope?.placeholder ?? placeholder}
        icon={scope?.icon}
        trailing={scopeButtons}
        wrapperClassName={cn(resting && "gap-3 border-b-0 px-0")}
        fieldClassName={cn(resting && "rounded-lg border bg-popover px-3 shadow-md")}
        onKeyDown={(event) => {
          if (!scoped || event.key !== "Tab" || event.altKey || event.metaKey || event.ctrlKey) return
          event.preventDefault()
          switchScope(scopeIndex + (event.shiftKey ? -1 : 1))
        }}
      />
      {showRows ? (
        <CommandList key={scope?.id}>
          {searching ? (
            <>
              {!resultsReady ? (
                <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground" data-slot="command-menu-loading">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {loadingLabel}
                </div>
              ) : resultGroups.length === 0 ? (
                <div className="py-6 text-center text-sm">{emptyLabel}</div>
              ) : null}
              {resultGroups.map((group) => (
                <CommandGroup key={group.id} heading={group.label}>
                  {group.items.map((item) => (
                    <CommandItem key={item.id} value={`${group.id}:${item.id}`} onSelect={() => pick(item.onSelect)}>
                      <EntityThumb
                        src={item.imageUrl}
                        alt=""
                        entity={item.entity}
                        shape={item.shape}
                        fallback={item.icon}
                        className="size-7"
                      />
                      <span className="min-w-0 flex-1 truncate">{item.title}</span>
                      {item.subtitle ? (
                        <span className="ml-2 max-w-[40%] shrink truncate text-xs text-muted-foreground">{item.subtitle}</span>
                      ) : null}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
              {scope?.more && resultsReady ? (
                <CommandGroup>
                  <CommandItem value="command-menu:more" onSelect={() => pick(() => scope.more!.onSelect(query.trim()))}>
                    {scope.more.label}
                    <CommandShortcut className="tracking-normal">↵</CommandShortcut>
                  </CommandItem>
                </CommandGroup>
              ) : null}
            </>
          ) : (
            <>
              <CommandEmpty>{emptyLabel}</CommandEmpty>
              {open
                ? groups
                    .filter((group) => group.items.length > 0)
                    .map((group) => (
                      <CommandGroup key={group.id} heading={group.label}>
                        {group.items.map((item) => (
                          <CommandItem
                            key={item.id}
                            value={item.label}
                            keywords={[group.label, ...(item.keywords ?? [])]}
                            onSelect={() => pick(item.onSelect)}
                          >
                            {item.label}
                            {item.keys?.length ? (
                              <CommandShortcut className="tracking-normal">
                                <ShortcutKeys parts={item.keys} />
                              </CommandShortcut>
                            ) : null}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    ))
                : null}
            </>
          )}
        </CommandList>
      ) : null}
    </CommandDialog>
  )
}
