'use client';

import * as React from 'react';
import { Loader2, Search } from 'lucide-react';

import { cn } from './utils';
import { Input } from './input';
import { LoadMoreButton } from './load-more-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './dialog';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from './drawer';
import { useViewportBelow } from './use-viewport';

// A visual entity selector: a search bar plus a grid of selectable cards, the
// richer sibling of EntitySearchCombobox. The package owns
// interaction and layout only — debounced querying, suggested-vs-results
// grouping, loading/empty states, a stale-while-revalidate cache, and
// single-selection orchestration. Data and card rendering stay app-side:
// `search` is injected (same adapter philosophy as the combobox) and `renderCard`
// draws each result, so the package never knows about any specific entity.

/**
 * Suggested + searched result groups returned by a {@link VisualEntityPicker}
 * `search` adapter. `suggested` is shown when the query is empty; `results`
 * when the user has typed a query.
 */
export interface VisualEntityGroups<T> {
  suggested: T[];
  results: T[];
}

export interface VisualEntitySelectorLabels {
  searchPlaceholder?: string;
  suggestedHeading?: string;
  resultsHeading?: string;
  loading?: string;
  /** Initial/suggested list came back empty. */
  empty?: string;
  /** A search query returned nothing. */
  noResults?: string;
  /** The search request threw. */
  error?: string;
  /** Reveals the entries beyond `previewCount`. Receives the hidden count. */
  showMore?: (hiddenCount: number) => string;
}

/** Renders a single result card, wired for selection by the picker. */
export type VisualEntityCardRenderer<T> = (
  item: T,
  state: { selected: boolean; onSelect: (item: T) => void }
) => React.ReactNode;

export interface VisualEntityPickerProps<T extends { id: string }> {
  /**
   * Fetches suggested + searched results for a query. Called with an empty
   * string on mount (suggestions) and again, debounced, as the user types.
   */
  search: (query: string) => Promise<VisualEntityGroups<T>>;
  /** Renders each result card; receives selection state + an onSelect handler. */
  renderCard: VisualEntityCardRenderer<T>;
  /** Called with the chosen entity when a card is selected. */
  onSelect: (item: T) => void;
  /** Currently selected entity id, used to mark a card selected. */
  selectedId?: string | null;
  /**
   * How many cards to show before a "show more" appears (e.g. 4 or 8). Defaults
   * to 8. It is a fold, never a limit — everything `search` returns stays
   * reachable, because an entity the user cannot get to may as well not exist.
   */
  previewCount?: number;
  labels?: VisualEntitySelectorLabels;
  className?: string;
  /**
   * When set, results are cached in-memory under this key so reopening the
   * picker shows the previous results instantly (then revalidates in the
   * background) instead of flashing a loading state. The cache is process-wide
   * and shared by all pickers, so this key MUST be unique per consumer/entity
   * type (e.g. prefix it with the entity name and endpoint) to avoid showing
   * one entity's cached results in another's grid.
   */
  cacheKey?: string;
  /** Auto-focus the search input. Defaults to true on desktop, false on mobile. */
  autoFocusSearch?: boolean;
  /**
   * Custom loading indicator shown on a cold load (no cached results yet).
   * Defaults to a small inline spinner.
   */
  loadingIndicator?: React.ReactNode;
}

const SEARCH_DEBOUNCE_MS = 300;
const DEFAULT_PREVIEW_COUNT = 8;
const MOBILE_BREAKPOINT_PX = 768;

// Process-lived stale-while-revalidate cache. Keeps the last successful groups
// per (cacheKey, query) so reopening a selector is instant.
const groupsCache = new Map<string, VisualEntityGroups<unknown>>();

/**
 * Inline visual entity picker: a search bar plus a grid of selectable cards.
 * Embed it directly in a surface that is already a modal/page, or use
 * {@link VisualEntitySelector} to get it wrapped in its own dialog/drawer.
 */
export function VisualEntityPicker<T extends { id: string }>({
  search,
  renderCard,
  onSelect,
  selectedId,
  previewCount = DEFAULT_PREVIEW_COUNT,
  labels,
  className,
  cacheKey,
  autoFocusSearch,
  loadingIndicator,
}: VisualEntityPickerProps<T>) {
  // Resolve autofocus once at mount from the real viewport: `autoFocus` is a
  // mount-only DOM attribute, and the SSR-safe viewport hook reports desktop on
  // first render, which would otherwise pop the keyboard on mobile.
  const [shouldAutoFocus] = React.useState(() => {
    if (autoFocusSearch !== undefined) return autoFocusSearch;
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(`(min-width: ${MOBILE_BREAKPOINT_PX}px)`).matches;
  });
  const [query, setQuery] = React.useState('');
  const [debouncedQuery, setDebouncedQuery] = React.useState('');
  const [groups, setGroups] = React.useState<VisualEntityGroups<T>>({
    suggested: [],
    results: [],
  });
  const [isLoading, setIsLoading] = React.useState(false);
  const [hasError, setHasError] = React.useState(false);
  // Guards against out-of-order responses overwriting newer results.
  const requestIdRef = React.useRef(0);
  // Hold the latest `search` so the fetch effect doesn't depend on its identity
  // (callers commonly pass an inline closure that changes every render).
  const searchRef = React.useRef(search);
  searchRef.current = search;

  const resolvedPreviewCount = Math.max(1, previewCount);
  const isSearching = debouncedQuery.trim().length > 0;
  // Collapse again whenever the list underneath changes, so a new query starts
  // folded instead of inheriting the previous one's expansion.
  const [isExpanded, setIsExpanded] = React.useState(false);
  React.useEffect(() => {
    setIsExpanded(false);
  }, [debouncedQuery]);

  // Debounce the typed query.
  React.useEffect(() => {
    const handle = setTimeout(() => setDebouncedQuery(query), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [query]);

  // Fetch on mount and whenever the debounced query changes. Seed from cache
  // first (instant) so the user doesn't wait on a round trip when reopening.
  React.useEffect(() => {
    const key = cacheKey ? `${cacheKey}::${debouncedQuery}` : null;
    const cached = key
      ? (groupsCache.get(key) as VisualEntityGroups<T> | undefined)
      : undefined;
    const requestId = ++requestIdRef.current;
    if (cached) {
      setGroups(cached);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }
    setHasError(false);
    searchRef
      .current(debouncedQuery)
      .then((next) => {
        if (requestId !== requestIdRef.current) return;
        setGroups(next);
        if (key) groupsCache.set(key, next as VisualEntityGroups<unknown>);
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        if (!cached) setGroups({ suggested: [], results: [] });
        setHasError(true);
      })
      .finally(() => {
        if (requestId !== requestIdRef.current) return;
        setIsLoading(false);
      });
  }, [debouncedQuery, cacheKey]);

  const handleSelect = React.useCallback(
    (item: T) => {
      onSelect(item);
    },
    [onSelect]
  );

  // `previewCount` folds the grid, it does not truncate it. Slicing with no
  // affordance for the remainder is how an entity becomes unreachable: the
  // create-clip picker showed 8 of 11 available worlds, and the only way to
  // reach the other 3 was to guess a search term. Both lists fold,
  // and both can be unfolded.
  const source = isSearching ? groups.results : groups.suggested;
  const items = isExpanded ? source : source.slice(0, resolvedPreviewCount);
  const hiddenCount = source.length - items.length;
  const heading = isSearching
    ? labels?.resultsHeading ?? 'Results'
    : labels?.suggestedHeading ?? 'Suggestions';

  const showLoading = isLoading && items.length === 0;
  const showEmpty = !isLoading && items.length === 0;
  const emptyMessage = hasError
    ? labels?.error ?? 'Something went wrong. Try again.'
    : isSearching
      ? labels?.noResults ?? 'No matches found.'
      : labels?.empty ?? 'Nothing to show yet.';

  return (
    <div
      className={cn('flex min-h-0 flex-col gap-4', className)}
      data-slot="visual-entity-picker"
    >
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={labels?.searchPlaceholder ?? 'Search...'}
          className="pl-9"
          // biome-ignore lint/a11y/noAutofocus: search-first selector, desktop only
          autoFocus={shouldAutoFocus}
          data-slot="visual-entity-picker-search"
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-2 text-xs font-medium text-muted-foreground">
          <span>{heading}</span>
        </div>

        {showLoading ? (
          <div className="flex min-h-[10rem] flex-1 items-center justify-center">
            {loadingIndicator ?? (
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {labels?.loading ?? 'Loading...'}
              </span>
            )}
          </div>
        ) : showEmpty ? (
          <div className="flex min-h-[10rem] flex-1 items-center justify-center px-4 py-10 text-center text-sm text-muted-foreground">
            {emptyMessage}
          </div>
        ) : (
          <div
            className={cn(
              'grid grid-cols-2 gap-3 sm:grid-cols-3',
              // While revalidating with stale items shown, dim slightly.
              isLoading && 'opacity-60'
            )}
            data-slot="visual-entity-picker-grid"
          >
            {items.map((item) => (
              <React.Fragment key={item.id}>
                {renderCard(item, {
                  selected: selectedId != null && item.id === selectedId,
                  onSelect: handleSelect,
                })}
              </React.Fragment>
            ))}
          </div>
        )}

        {hiddenCount > 0 && !showLoading && !showEmpty ? (
          // The platform's shared reveal affordance, not a bordered form control.
          <LoadMoreButton
            className="mt-3"
            label={labels?.showMore?.(hiddenCount) ?? `Show ${hiddenCount} more`}
            onClick={() => setIsExpanded(true)}
          />
        ) : null}
      </div>
    </div>
  );
}

export interface VisualEntitySelectorProps<T extends { id: string }>
  extends VisualEntityPickerProps<T> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Title of the modal. */
  title: string;
  /** Optional supporting copy under the title. */
  description?: string;
  /** Close the modal after a selection is made. Defaults to true. */
  closeOnSelect?: boolean;
}

/**
 * Modal wrapper around {@link VisualEntityPicker}. Use this when the parent
 * surface is NOT already a modal and you want a trigger to open the picker in
 * its own dialog/drawer. When the parent is already a modal, embed
 * {@link VisualEntityPicker} inline instead.
 */
export function VisualEntitySelector<T extends { id: string }>({
  open,
  onOpenChange,
  title,
  description,
  closeOnSelect = true,
  onSelect,
  ...pickerProps
}: VisualEntitySelectorProps<T>) {
  const isMobile = useViewportBelow(MOBILE_BREAKPOINT_PX);

  const handleSelect = (item: T) => {
    onSelect(item);
    if (closeOnSelect) onOpenChange(false);
  };

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent
          style={{ height: '92vh', maxHeight: '92vh' }}
          className="flex flex-col data-[vaul-drawer-direction=bottom]:mt-0"
          data-slot="visual-entity-selector"
        >
          <DrawerHeader className="flex-shrink-0 text-left">
            <DrawerTitle>{title}</DrawerTitle>
            {description ? <DrawerDescription>{description}</DrawerDescription> : null}
          </DrawerHeader>
          <div
            className="flex flex-1 flex-col overflow-y-auto px-4 pb-6"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.5rem)' }}
          >
            {/* Render only while open so each open starts fresh (query reset). */}
            {open ? <VisualEntityPicker {...pickerProps} onSelect={handleSelect} /> : null}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        style={{ maxHeight: '90vh' }}
        className="flex max-w-3xl flex-col gap-0 p-0"
        data-slot="visual-entity-selector"
      >
        <DialogHeader className="px-6 pb-4 pt-6">
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <div className="flex flex-1 flex-col overflow-y-auto px-6 pb-6">
          {/* Render only while open so each open starts fresh (query reset). */}
          {open ? <VisualEntityPicker {...pickerProps} onSelect={handleSelect} /> : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
