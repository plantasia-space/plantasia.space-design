'use client';

import * as React from 'react';
import { Check, ChevronsUpDown, Loader2, Telescope, X } from 'lucide-react';

import { OfficialMark } from './official-mark';
import { WORLD_COVER_POSITION } from './entity-frames';
import { EntityPreviewRow, EntityThumb, type EntityImageShape } from './entity-preview-row';
import type { FrameEntity } from './four-corner-card';

import { cn } from './utils';
import { Badge } from './badge';
import { Button } from './button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from './command';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

// One entity search combobox for every entity type (xplorer, orbiter, world,
// track, collection, …) — the shared skeleton behind root's 7+ near-identical
// search comboboxes. The package owns interaction and layout only:
// debounced querying, suggested-vs-results grouping, loading/empty/error
// states, single/multi selection, keyboard nav (via cmdk). Data stays
// app-side — `search` is injected, so the package never knows about Mycelium
// (same adapter philosophy as pagination's `linkComponent`). Each app combobox
// is a thin wrapper: entity icon + entity kind + labels + its API call mapped
// to `EntitySearchResult`.

export interface EntitySearchResult {
  id: string;
  title: string;
  /** Second line — username, owner, scientific name… ReactNode so wrappers can compose an avatar + text. */
  subtitle?: React.ReactNode;
  /** Small uppercase third line — role / access labels. */
  meta?: React.ReactNode;
  /** Longer text under the subtitle, clamped to two lines. */
  description?: React.ReactNode;
  /** Shown inside the image frame when there's no image — e.g. initials. Falls back to the entity icon. */
  imageFallback?: React.ReactNode;
  imageUrl?: string | null;
  /** CSS `object-position` for the image inside its frame — for art whose subject is not centred,
   *  like an Entangled World's portrait cover in a circle (`WORLD_COVER_POSITION`). */
  imagePosition?: string;
  /** Renders the official mark (a leaf, not a star — stars mean bookmarks) next to the title. */
  official?: boolean;
  /** Small chip after the title in result rows (audience, status…) — not shown in the preview card. */
  badge?: React.ReactNode;
  disabled?: boolean;
}

// Re-exported where it has always been importable from; the frame facts live in entity-frames.
export { WORLD_COVER_POSITION };

/** `search` may return a flat list, or split results from zero-query suggestions. */
export interface EntitySearchGroups {
  results?: EntitySearchResult[];
  suggested?: EntitySearchResult[];
}

export interface EntitySearchLabels {
  /** Trigger text while nothing is selected. */
  trigger: string;
  searchPlaceholder: string;
  loading: string;
  empty: string;
  error: string;
  suggestedHeading: string;
  resultsHeading: string;
  /** aria-label for the single-select clear button. */
  clear: string;
  /** aria-label prefix for a multi-select badge's remove button (followed by the entity title). */
  remove: string;
}

const DEFAULT_LABELS: EntitySearchLabels = {
  trigger: 'Select…',
  searchPlaceholder: 'Search…',
  loading: 'Loading…',
  empty: 'No results found.',
  error: 'Search failed. Try again.',
  suggestedHeading: 'Suggested',
  resultsHeading: 'Search Results',
  clear: 'Clear selection',
  remove: 'Remove',
};

type EntityIcon = React.ComponentType<{ className?: string }>;

interface EntitySearchCommonProps {
  search: (query: string) => Promise<EntitySearchResult[] | EntitySearchGroups>;
  /** Entity icon component — title rows, image fallbacks, the suggested-group heading. */
  icon?: EntityIcon;
  /** The kind of entity searched: every image sits in that entity's frame from the shared frame table. */
  entity?: FrameEntity;
  /** For non-entity images (people, avatars): circle or rounded square. Ignored when `entity` is set. */
  imageShape?: EntityImageShape;
  /** Hide the leading image frame in result rows — for entities with no imagery (e.g. exoplanets). */
  showImage?: boolean;
  /** Draw a border around non-entity images. Off by default; ignored when `entity` is set (the frame owns its edge). */
  imageBordered?: boolean;
  /** Breathe a "needs your attention" glow on the trigger while nothing is selected (call to action). */
  attention?: boolean;
  /** Keep the suggested group visible under the results while a query is active. */
  alwaysShowSuggested?: boolean;
  labels?: Partial<EntitySearchLabels>;
  debounceMs?: number;
  disabled?: boolean;
  className?: string;
  /** Rendered above the search input (title/context block). */
  header?: React.ReactNode;
  /** Rendered after the result groups, inside the CommandList — e.g. a "register new…" CommandGroup. */
  footer?: React.ReactNode;
  /** Positioning/portal passthrough to the popover (side, sideOffset, avoidCollisions, container…). */
  popoverContentProps?: Pick<
    React.ComponentPropsWithoutRef<typeof PopoverContent>,
    'side' | 'sideOffset' | 'align' | 'avoidCollisions' | 'container'
  >;
}

interface EntitySearchSingleProps extends EntitySearchCommonProps {
  multiple?: false;
  value: EntitySearchResult | null;
  onValueChange: (value: EntitySearchResult | null) => void;
  /** Select the first suggestion once data arrives and nothing is selected yet. */
  autoSelectFirst?: boolean;
  /** Selected-entity card under the trigger (default true). */
  showPreview?: boolean;
  /** Replaces the preview card's content; the clear button stays. */
  renderPreview?: (entity: EntitySearchResult) => React.ReactNode;
}

interface EntitySearchMultiProps extends EntitySearchCommonProps {
  multiple: true;
  value: EntitySearchResult[];
  onValueChange: (value: EntitySearchResult[]) => void;
}

export type EntitySearchComboboxProps = EntitySearchSingleProps | EntitySearchMultiProps;

function EntitySearchCombobox(props: EntitySearchComboboxProps) {
  const {
    search,
    icon: Icon,
    entity: frameEntity,
    imageShape = 'circle',
    showImage = true,
    imageBordered = false,
    attention = false,
    alwaysShowSuggested = false,
    labels: labelOverrides,
    debounceMs = 300,
    disabled = false,
    className,
    header,
    footer,
    popoverContentProps,
  } = props;
  const multiple = props.multiple === true;
  const autoSelectFirst = !props.multiple && (props.autoSelectFirst ?? false);
  const showPreview = !props.multiple && (props.showPreview ?? true);
  const labels = { ...DEFAULT_LABELS, ...labelOverrides };

  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [groups, setGroups] = React.useState<EntitySearchGroups | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(false);
  const fetchIdRef = React.useRef(0);
  const [brokenImageIds, setBrokenImageIds] = React.useState<ReadonlySet<string>>(new Set());

  const markImageBroken = React.useCallback((id: string) => {
    setBrokenImageIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const runSearch = React.useCallback(
    async (rawQuery: string) => {
      const fetchId = ++fetchIdRef.current;
      setLoading(true);
      setError(false);
      try {
        const data = await search(rawQuery.trim());
        if (fetchId !== fetchIdRef.current) return;
        setGroups(
          Array.isArray(data)
            ? rawQuery.trim()
              ? { results: data }
              : { suggested: data }
            : data,
        );
      } catch {
        if (fetchId !== fetchIdRef.current) return;
        setGroups(null);
        setError(true);
      } finally {
        if (fetchId === fetchIdRef.current) setLoading(false);
      }
    },
    [search],
  );

  // Fetch when open (suggestions immediately, typed queries debounced). With
  // autoSelectFirst the zero-query fetch must happen on mount, before the
  // user ever opens the popover.
  const shouldFetch = open || autoSelectFirst;
  React.useEffect(() => {
    if (!shouldFetch) return;
    if (!query.trim()) {
      runSearch('');
      return;
    }
    const timer = setTimeout(() => runSearch(query), debounceMs);
    return () => clearTimeout(timer);
  }, [shouldFetch, query, debounceMs, runSearch]);

  // Auto-select fires once per autoSelectFirst activation: wrappers gate the
  // prop (e.g. on RHF pristineness), so a dirty-but-empty draft field stays
  // empty on mount, a pristine reset re-arms the default, and clearing an
  // auto-selected value sticks instead of instantly re-selecting.
  const autoSelectedRef = React.useRef(false);
  React.useEffect(() => {
    if (!autoSelectFirst) {
      autoSelectedRef.current = false;
      return;
    }
    if (props.multiple || autoSelectedRef.current) return;
    if (props.value) return;
    const first = groups?.suggested?.[0] ?? groups?.results?.[0];
    if (!first) return;
    autoSelectedRef.current = true;
    props.onValueChange(first);
  }, [autoSelectFirst, groups, props]);

  const selectedIds = React.useMemo(() => {
    if (props.multiple) return new Set(props.value.map((entity) => entity.id));
    return new Set(props.value ? [props.value.id] : []);
  }, [props.multiple, props.value]);

  const hasQuery = query.trim().length > 0;
  // Multi-select hides what's already picked (it's shown as a badge below).
  const withoutSelected = React.useCallback(
    (list: EntitySearchResult[] | undefined) =>
      multiple ? (list ?? []).filter((entity) => !selectedIds.has(entity.id)) : (list ?? []),
    [multiple, selectedIds],
  );
  const visible = withoutSelected(hasQuery ? groups?.results : groups?.suggested);
  // With alwaysShowSuggested, the suggested group stays under the results while searching.
  const visibleSecondary =
    hasQuery && alwaysShowSuggested ? withoutSelected(groups?.suggested) : [];

  // Guard against click-through: a pointerdown on the trigger opens the popover,
  // and if rows render before the matching pointerup (cached/fast results), the
  // release would land on a row and select it instantly.
  const openedAtRef = React.useRef(0);
  const handleOpenChange = (next: boolean) => {
    if (next) openedAtRef.current = Date.now();
    setOpen(next);
  };

  const handleSelect = (entity: EntitySearchResult) => {
    if (Date.now() - openedAtRef.current < 150) return;
    if (props.multiple) {
      if (!selectedIds.has(entity.id)) props.onValueChange([...props.value, entity]);
    } else {
      props.onValueChange(entity);
    }
    setQuery('');
    setOpen(false);
  };

  const imageFallback = (item: EntitySearchResult) =>
    item.imageFallback ?? (Icon ? (
      <Icon className="h-1/2 w-1/2 text-muted-foreground group-aria-selected:text-accent-foreground" />
    ) : null);

  const renderImage = (item: EntitySearchResult, className: string) => (
    <EntityThumb
      src={item.imageUrl}
      alt={item.title}
      position={item.imagePosition}
      entity={frameEntity}
      shape={imageShape}
      bordered={imageBordered}
      fallback={imageFallback(item)}
      broken={brokenImageIds.has(item.id)}
      onBroken={() => markImageBroken(item.id)}
      className={className}
    />
  );

  const singleValue = props.multiple ? null : props.value;
  // Emptiness per mode — drives the `attention` cue (multi-select has no `singleValue`, so test the
  // array length, otherwise the glow would never stop in multi mode).
  const isEmpty = props.multiple ? props.value.length === 0 : !props.value;

  const renderRow = (entity: EntitySearchResult) => (
    <CommandItem
      key={entity.id}
      value={entity.id}
      disabled={entity.disabled}
      onSelect={() => handleSelect(entity)}
      className="group flex items-center gap-3 px-2 py-2"
    >
      {showImage && renderImage(entity, 'h-10 w-10 flex-shrink-0')}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm font-medium">
          {Icon ? (
            <Icon className="h-4 w-4 flex-shrink-0 text-muted-foreground group-aria-selected:text-accent-foreground" />
          ) : null}
          {entity.official ? (
            <OfficialMark variant="inline" />
          ) : null}
          <span className="truncate">{entity.title}</span>
          {entity.badge ? (
            <span className="flex-shrink-0 rounded bg-muted px-1 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground group-aria-selected:bg-accent-foreground/15 group-aria-selected:text-accent-foreground">
              {entity.badge}
            </span>
          ) : null}
        </span>
        {entity.subtitle ? (
          <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground group-aria-selected:text-accent-foreground">
            {entity.subtitle}
          </span>
        ) : null}
        {entity.meta ? (
          <span className="mt-0.5 block truncate text-[11px] uppercase tracking-wide text-muted-foreground group-aria-selected:text-accent-foreground">
            {entity.meta}
          </span>
        ) : null}
        {entity.description ? (
          <span className="mt-0.5 line-clamp-2 break-words text-xs text-muted-foreground group-aria-selected:text-accent-foreground">
            {entity.description}
          </span>
        ) : null}
      </span>
      <Check
        className={cn(
          'h-4 w-4 flex-shrink-0 text-primary',
          selectedIds.has(entity.id) ? 'opacity-100' : 'opacity-0',
        )}
      />
    </CommandItem>
  );

  return (
    <div className={cn('w-full', className)} data-slot="entity-search-combobox">
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn(
              'w-full justify-between text-left',
              // Breathe a call-to-attention glow while nothing is picked and the menu is closed.
              attention && isEmpty && !open && !disabled && 'ps-attention',
            )}
            disabled={disabled}
          >
            {singleValue ? (
              <span className="truncate">{singleValue.title}</span>
            ) : (
              <span className="truncate text-muted-foreground">{labels.trigger}</span>
            )}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[var(--radix-popover-trigger-width)] min-w-[200px] max-w-[90vw] p-0"
          align="start"
          {...popoverContentProps}
        >
          {header ? <div className="border-b px-3 py-3">{header}</div> : null}
          <Command shouldFilter={false}>
            <CommandInput
              placeholder={labels.searchPlaceholder}
              value={query}
              onValueChange={setQuery}
            />
            <CommandList className="ps-thin-scrollbar">
              <CommandEmpty>
                {loading ? labels.loading : error ? labels.error : labels.empty}
              </CommandEmpty>
              {!loading && visible.length > 0 && (
                <CommandGroup
                  heading={
                    <span className="flex items-center gap-2">
                      {hasQuery ? (
                        <Telescope className="h-4 w-4" />
                      ) : Icon ? (
                        <Icon className="h-4 w-4" />
                      ) : null}
                      {hasQuery ? labels.resultsHeading : labels.suggestedHeading}
                      {` (${visible.length})`}
                    </span>
                  }
                >
                  {visible.map(renderRow)}
                </CommandGroup>
              )}
              {!loading && visibleSecondary.length > 0 && (
                <CommandGroup
                  heading={
                    <span className="flex items-center gap-2">
                      {Icon ? <Icon className="h-4 w-4" /> : null}
                      {labels.suggestedHeading}
                      {` (${visibleSecondary.length})`}
                    </span>
                  }
                >
                  {visibleSecondary.map(renderRow)}
                </CommandGroup>
              )}
              {loading && (
                <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {labels.loading}
                </div>
              )}
              {footer}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {showPreview && singleValue && (
        <EntityPreviewRow
          data-slot="entity-search-preview"
          className="mt-3"
          entity={frameEntity}
          imageUrl={singleValue.imageUrl}
          imageAlt={singleValue.title}
          imagePosition={singleValue.imagePosition}
          imageShape={imageShape}
          imageBordered={imageBordered}
          imageFallback={imageFallback(singleValue)}
          title={singleValue.title}
          official={singleValue.official}
          subtitle={singleValue.subtitle}
          meta={singleValue.meta}
          description={singleValue.description}
          trailing={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 flex-shrink-0"
              aria-label={labels.clear}
              disabled={disabled}
              onClick={() => {
                if (!props.multiple) props.onValueChange(null);
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          }
        >
          {!props.multiple && props.renderPreview ? props.renderPreview(singleValue) : undefined}
        </EntityPreviewRow>
      )}

      {props.multiple && props.value.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2" data-slot="entity-search-badges">
          {props.value.map((entity) => (
            <Badge
              key={entity.id}
              variant="secondary"
              className="flex items-center gap-1 px-2 py-1.5"
            >
              {renderImage(entity, 'h-4 w-4 border-0')}
              <span className="max-w-[120px] truncate text-sm">{entity.title}</span>
              {!disabled && (
                <button
                  type="button"
                  className="ml-1 rounded-full p-0.5 hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`${labels.remove} ${entity.title}`}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    props.onValueChange(props.value.filter((v) => v.id !== entity.id));
                  }}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

export { EntitySearchCombobox };
