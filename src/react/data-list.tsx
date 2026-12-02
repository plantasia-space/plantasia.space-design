'use client';

import * as React from 'react';
import { ChevronDown, ChevronRight, ChevronUp } from 'lucide-react';
import { Portal } from '@radix-ui/react-portal';

import { cn } from './utils';
import { Button } from './button';
import { Checkbox } from './checkbox';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from './context-menu';
import { Skeleton } from './skeleton';
import { useCollapseBelow } from './use-collapse-below';

/**
 * DataList — the composed detail view: rows of records with declared columns, sortable headers,
 * selection, collapsible groups and actions on a selection. The Finder list view, generalised.
 *
 * `Table…` stays what it is — element wrappers with no behaviour. This is the layer above it that
 * every consumer would otherwise hand-roll differently: which column sorts, how a range is picked,
 * what an empty list says. Data and copy are injected; the component owns interaction and layout
 * only, exactly like EntitySearchCombobox.
 *
 * Two layouts from one declaration: `table` (dense grid, a column per field) and `compact`
 * (two-line rows, sort chips, an explicit select mode) for a phone. `auto` measures the list's own
 * container and swaps — container width, never the viewport, so a narrow panel on a wide screen
 * gets the phone shape too.
 *
 * The body is a plain scroll container rather than ScrollArea: windowing needs to read and write
 * `scrollTop` on the scrolling element itself, and sticky group headers need to be direct children
 * of it. Long lists mount through that window (see `virtualizeAbove`).
 */

export type DataListSortDirection = 'asc' | 'desc';

export interface DataListSort {
  /** The `key` of the column being sorted on. */
  key: string;
  direction: DataListSortDirection;
}

export interface DataListColumn<T> {
  /** Stable identifier — what `sort` and `hiddenColumns` refer to. */
  key: string;
  header: React.ReactNode;
  /** Cell contents for one row. */
  cell: (row: T) => React.ReactNode;
  /**
   * The value this column sorts on. Numbers compare numerically, strings by locale; `null` and
   * `undefined` always sort last. Omit and the header is plain text, not a button.
   */
  sortValue?: (row: T) => string | number | null | undefined;
  align?: 'start' | 'end';
  /** A `grid-template-columns` track. Defaults to `minmax(0,1fr)`. */
  width?: string;
  /**
   * The narrowest this column may become, in px, for working out when the list has to scroll
   * sideways. Read from `width` automatically when that is a px length or a `minmax()` with a px
   * lower bound; state it here for anything else — `rem`, `ch`, `calc()`, `var()` — which cannot be
   * resolved without laying the grid out. A column that means to be flexible needs neither.
   */
  minWidth?: number;
  /** Whether `hiddenColumns` is allowed to drop this one. A column with no data behind it isn't. */
  hideable?: boolean;
  /** Shorter header for the compact layout's sort chips. Falls back to `header`. */
  shortHeader?: React.ReactNode;
}

export interface DataListGroup {
  /** Stable identifier — what the collapsed set and `onCollapsedChange` refer to. */
  key: string;
  label: React.ReactNode;
}

export interface DataListGrouping<T> {
  /** Which group a row belongs to. `null` puts it in the ungrouped bucket, which sorts last. */
  groupOf: (row: T) => DataListGroup | null;
  /** The right-hand line in a group header — "12 files · 340 MB". */
  summary?: (rows: T[], key: string) => React.ReactNode;
  /** Header for the bucket `groupOf` returned `null` for. */
  ungroupedLabel?: React.ReactNode;
  /**
   * The collapse key that bucket answers to. Only worth setting if one of your own group keys is
   * literally `__data-list-ungrouped__` — otherwise the two would collapse and expand together.
   */
  ungroupedKey?: string;
  /** Group keys collapsed on first render (uncontrolled). */
  defaultCollapsed?: readonly string[];
  /** Controlled collapse — pass with `onCollapsedChange` to persist it. */
  collapsed?: readonly string[];
  onCollapsedChange?: (keys: string[]) => void;
}

export type DataListSelectionMode = 'none' | 'single' | 'multiple';

/**
 * How the compact layout reveals its checkboxes. Irrelevant to the table layout, which always shows
 * them.
 *
 * - `always` — checkboxes are simply there. Nothing to discover, and the default.
 * - `button` — a `Select` button in the header turns them on. Keeps a plain tap meaning one thing,
 *   at the cost of a step before any bulk work.
 * - `long-press` — press and hold a row to enter selection with that row already picked. The phone
 *   idiom, but invisible until someone tries it, so pair it with a row tap that does something.
 */
export type DataListCompactSelection = 'always' | 'button' | 'long-press';

export interface DataListConfirm {
  title: React.ReactNode;
  body?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
}

/**
 * Something you can do to a selection. Declared once, offered twice: the ones marked `strip` are
 * buttons in the selection strip, and every one of them is in the right-click menu on a row.
 *
 * Which reach the strip is declared, never inferred from array order — an additive action and a
 * destructive one are not peers, and that is the consumer's judgement, not a sort.
 */
export interface DataListAction<T> {
  /** Stable identity, so a menu item keeps its React key across selections. */
  key: string;
  label: string;
  /** Shorter label for the compact layout, where the strip is thumb-width. */
  shortLabel?: string;
  icon?: React.ReactNode;
  /** Paints it as a loss. Independent of `primary` — the strip's action is often the safe one. */
  destructive?: boolean;
  /**
   * Show this one as a button in the selection strip, where it is visible without being looked for.
   * Several may ask; they appear in declaration order. An action that doesn't is menu-only.
   *
   * Two peers — one additive, one destructive — belong in the strip together, because a person
   * comparing them has to be able to see both at once. A long list of them does not: the strip is
   * one row, and past two or three the menu is the honest home.
   */
  strip?: boolean;
  /**
   * Whether this action is offered for this selection at all. `false` and it appears nowhere —
   * not in the menu, not in the strip.
   *
   * For an action that is meaningless rather than merely unavailable: "add to this collection" on
   * files already in it is not a thing you can do and be refused, it is not a thing. Offering it
   * and then refusing it is a contradiction on screen. A mixed selection — some in, some out —
   * makes both apply, and both are offered, which is the honest answer.
   */
  applies?: (rows: T[]) => boolean;
  /**
   * Say no for a selection while still showing the action: greyed in the menu, absent from the
   * strip. Use this where the action is the right one but the moment is wrong and a person is
   * better off seeing that it exists. Where it is simply not applicable, use `applies`.
   */
  disabled?: (rows: T[]) => boolean;
  /**
   * The confirmation copy for this selection. Omit and the action fires immediately.
   *
   * It belongs to the action rather than to the strip, so an action reached from the right-click
   * menu is protected by exactly the same dialog — with the same focus trap, and the same freeze on
   * the selection it is describing.
   */
  confirm?: (rows: T[]) => DataListConfirm;
  onAction: (rows: T[]) => void;
}

/**
 * Dragging rows out of the list. The list owns the gesture and the preview; where a drop may land
 * and what it means are the consumer's — this component will never know what it is being dropped on.
 *
 * The gesture is axis-locked rather than held: the first real movement decides. Vertical scrolls the
 * list, horizontal past `activationDistance` starts a drag, and once a gesture has locked to
 * scrolling it can never become a drag. That is what keeps a long list scrollable with a thumb.
 *
 * A drag that starts on an unselected row selects that row and carries it alone — the same rule as
 * the right-click menu, so nobody drags five files having grabbed one.
 */
export interface DataListDrag {
  /** A gesture became a drag. `ids` are row ids exactly as `rowId` returned them. */
  onDragStart?: (ids: string[], event: PointerEvent) => void;
  /** Every move while dragging. Hit-test `event.clientX/clientY` yourself. */
  onDragMove?: (ids: string[], event: PointerEvent) => void;
  /** The pointer was released. Whether it landed on anything is the consumer's to decide. */
  onDragEnd?: (ids: string[], event: PointerEvent) => void;
  /** Escape, a cancelled pointer, or the list unmounting mid-gesture. Undo any highlight. */
  onDragCancel?: (ids: string[]) => void;
  /** What the floating preview shows. Defaults to the number of rows in flight. */
  preview?: (ids: string[]) => React.ReactNode;
  /**
   * Where the floating preview is mounted. Defaults to the fullscreen element if there is one, and
   * to `document.body` otherwise — see the portal note on the preview itself. `null` means the same
   * as leaving it out, so a `previewContainer={ref.current}` that has not attached yet still gets
   * the default rather than losing the fullscreen answer.
   *
   * Only worth passing if the preview has to live inside some other subtree. It must not be an
   * element with a `transform`, `filter`, `backdrop-filter`, `perspective`, `contain` or
   * `will-change`, or the preview lands offset by that element's position on screen — which is the
   * whole reason it is portalled.
   */
  previewContainer?: Element | DocumentFragment | null;
  /** Horizontal travel, in px, before a drag starts. */
  activationDistance?: number;
}

/** How a row collapses to two lines when there is no width for columns. */
export interface DataListCompact<T> {
  primary: (row: T) => React.ReactNode;
  secondary?: (row: T) => React.ReactNode;
  /** Right-hand stack — a size over a state, typically. */
  trailing?: (row: T) => React.ReactNode;
  /** Column keys offered as sort chips. Defaults to the first three sortable columns. */
  sortKeys?: readonly string[];
}

export interface DataListEmpty {
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** Replaces the default square mark. */
  icon?: React.ReactNode;
}

export interface DataListLabels {
  selectAll: string;
  /** aria-label on a row's own checkbox. The row's content is read separately. */
  selectRow: string;
  /** Compact layout: enters select mode. */
  select: string;
  /** Compact layout: leaves select mode. */
  done: string;
  /** Compact layout: precedes the sort chips. */
  sort: string;
  /** Spoken after a compact sort chip's label — the chips are buttons, where `aria-sort` is dropped. */
  sortedAscending: string;
  sortedDescending: string;
  empty: string;
  emptyDescription: string;
  error: string;
  errorDescription: string;
  retry: string;
  loading: string;
  cancel: string;
  confirm: string;
  /** The left half of the selection strip. */
  selected: (selectedCount: number, total: number) => string;
  /** The default drag preview, when the consumer supplies none. */
  dragging: (count: number) => string;
}

const DEFAULT_LABELS: DataListLabels = {
  selectAll: 'Select all',
  selectRow: 'Select row',
  select: 'Select',
  done: 'Done',
  sort: 'Sort',
  sortedAscending: 'sorted ascending',
  sortedDescending: 'sorted descending',
  empty: 'Nothing here yet.',
  emptyDescription: '',
  error: 'This list could not be read.',
  errorDescription: '',
  retry: 'Try again',
  loading: 'Loading…',
  cancel: 'Cancel',
  confirm: 'Confirm',
  selected: (n, total) => `${n} of ${total} selected`,
  dragging: (n) => (n === 1 ? '1 item' : `${n} items`),
};

export interface DataListProps<T> {
  rows: readonly T[];
  columns: readonly DataListColumn<T>[];
  /** Stable identity per row — selection, grouping and the keyboard cursor all key off it. */
  rowId: (row: T) => string;
  /** Heading inside the list's own frame. Omit for a bare list. */
  title?: React.ReactNode;
  /** Second line under the title — a count, a total. */
  caption?: React.ReactNode;
  /** `auto` (default) measures the list's container and swaps at `compactBelow`. */
  layout?: 'table' | 'compact' | 'auto';
  /** Container width, in px, under which `auto` uses the compact layout. */
  compactBelow?: number;
  compact?: DataListCompact<T>;
  grouping?: DataListGrouping<T>;
  /** Controlled sort — pass with `onSortChange` to persist it. */
  sort?: DataListSort;
  /** The sort to open on. Omit and rows stay in the order they were given. */
  defaultSort?: DataListSort;
  onSortChange?: (sort: DataListSort) => void;
  selectionMode?: DataListSelectionMode;
  /** How the compact layout reveals its checkboxes. Ignored by the table layout. */
  compactSelection?: DataListCompactSelection;
  /** Controlled selection, as row ids. */
  selected?: readonly string[];
  defaultSelected?: readonly string[];
  onSelectedChange?: (ids: string[]) => void;
  /** Replaces the strip's default "n of m selected" — e.g. to add how much space it frees. */
  selectionSummary?: (rows: T[], total: number) => React.ReactNode;
  /**
   * What can be done to a selection. Those marked `strip` are buttons in the selection strip,
   * visible without being looked for; all of them are in the right-click menu on a row.
   * Right-clicking inside the selection acts on the whole selection; right-clicking outside it
   * selects that row first, the way a file browser does.
   */
  actions?: readonly DataListAction<T>[];
  /**
   * Whether the strip's buttons keep their words. `auto` (the default) drops them for the icons
   * alone the moment the strip cannot fit them, and puts them back when it can — the count and two
   * icons fit where a count and two labels do not. `show` and `hide` are for a consumer that
   * already knows how much room it has. An action with no icon always keeps its label.
   */
  stripLabels?: 'auto' | 'show' | 'hide';
  /**
   * Makes rows draggable. Omit and no drag machinery is attached at all — no pointer handlers, no
   * `touch-action`, nothing.
   *
   * Note the one cost: while this is set, rows carry `touch-action: pan-y`, so a horizontal finger
   * pan on a row starts a drag instead of scrolling the table layout sideways. Vertical scrolling is
   * untouched.
   */
  drag?: DataListDrag;
  /** Enter, or a double click, on a row. With this set, Enter activates and Space selects. */
  onRowActivate?: (row: T) => void;
  loading?: boolean;
  /** Anything truthy paints the error state instead of the rows. */
  error?: React.ReactNode;
  onRetry?: () => void;
  empty?: DataListEmpty;
  labels?: Partial<DataListLabels>;
  /** Row height in px — also the windowed row height. Defaults to 24 (table) / 52 (compact). */
  rowHeight?: number;
  /** Above this many visible rows the body mounts through a window. */
  virtualizeAbove?: number;
  /** Keys of `hideable` columns to drop. Ignored for columns that are not `hideable`. */
  hiddenColumns?: readonly string[];
  /**
   * Whether the list draws a box around itself. `false` lets it sit on the page like any other
   * section — the shape a full-width page wants, where a border would only redraw the page edge.
   */
  frame?: boolean;
  /** Fixed height for the whole frame. Without it the list grows to its content. */
  height?: number | string;
  className?: string;
  style?: React.CSSProperties;
  'aria-label'?: string;
}

const TABLE_ROW_HEIGHT = 24;
const TABLE_GROUP_HEIGHT = 24;
const TABLE_HEADER_HEIGHT = 26;
const COMPACT_ROW_HEIGHT = 52;
const COMPACT_GROUP_HEIGHT = 28;
const DEFAULT_COMPACT_BELOW = 560;
const DEFAULT_VIRTUALIZE_ABOVE = 200;
const OVERSCAN = 8;
/** The checkbox column's fixed track. */
const CHECKBOX_TRACK_WIDTH = 18;

/** The gutter between grid tracks — `gap-2.5`, needed in px to work out a row's minimum width. */
const ROW_GAP = 10;

/**
 * The narrowest a `grid-template-columns` track can be asked to become, in px. A fixed length is
 * that length; a `minmax()` is its lower bound; anything flexible (`1fr`, `auto`, `minmax(0,…)`)
 * counts as nothing, because a column declared flexible asked to be allowed to shrink.
 */
function trackMinWidth(track: string): number {
  const lower = /^minmax\(\s*([^,]+),/.exec(track.trim());
  const value = (lower ? lower[1] : track).trim();
  const px = /^(\d+(?:\.\d+)?)px$/.exec(value);
  return px ? Number(px[1]) : 0;
}

/** How much room the selection summary keeps before the strip is called too narrow for words. */
const SUMMARY_MIN_WIDTH = 96;

/** Horizontal travel before a gesture is taken to be a drag rather than a scroll. */
const DRAG_ACTIVATION_DISTANCE = 8;

/** How long a press has to be held before it starts a selection. */
const LONG_PRESS_MS = 450;
/** How far a finger may drift during that hold before it counts as a scroll instead. */
const LONG_PRESS_SLOP = 10;

/** Key for the bucket `groupOf` returns `null` for. Reserved: no consumer group may use it. */
/**
 * Collapse key for the bucket `groupOf` returns `null` for. Only ever compared against itself and
 * against the consumer's own collapsed set — the bucket is kept out of the keyed map, so a real
 * group answering to the same string stays its own group.
 */
const UNGROUPED_KEY = '__data-list-ungrouped__';

/** The group header's own surface — opaque so rows scroll *under* a pinned header, not through it. */
const GROUP_HEADER_BACKGROUND = 'color-mix(in oklab, var(--foreground) 6%, var(--background))';
/** The selection strip's surface, one step stronger than a group header. */
const SELECTION_STRIP_BACKGROUND = 'color-mix(in oklab, var(--foreground) 9%, var(--background))';

/**
 * The theme class the list is standing in, so a preview mounted elsewhere in the document keeps it.
 *
 * Only `dark` can be scoped to a subtree — the tokens put light on `:root` and dark on
 * `:root:not(.light), .dark`, so a dark island inside a light page is the one case where leaving the
 * tree would change how the preview looks. A subtree that overrides the custom properties directly
 * instead of by class cannot be carried this way; that consumer should name a `previewContainer`.
 */
function themeScopeOf(node: Element | null | undefined): string | null {
  return node?.closest('.dark') ? 'dark' : null;
}

/** A value/setter pair that follows `value` when the consumer controls it and remembers it when not. */
function useControllable<V>(
  value: V | undefined,
  defaultValue: V,
  onChange: ((next: V) => void) | undefined,
): [V, (next: V | ((current: V) => V)) => void] {
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? (value as V) : uncontrolled;
  // Synced after commit, never during render: a render that React starts and then throws away must
  // not leave its value behind for an event handler on the still-committed tree to update from.
  const currentRef = React.useRef(current);
  React.useEffect(() => {
    currentRef.current = current;
  });
  const set = React.useCallback(
    (next: V | ((c: V) => V)) => {
      const resolved =
        typeof next === 'function' ? (next as (c: V) => V)(currentRef.current) : next;
      if (!controlled) setUncontrolled(resolved);
      onChange?.(resolved);
    },
    [controlled, onChange],
  );
  return [current, set];
}

type SortValue = string | number | null | undefined;

const isEmptyValue = (value: SortValue) => value === null || value === undefined;

/**
 * Compares two present values. Emptiness is settled separately, *outside* the direction flip — a
 * blank is not the smallest value, it is an absent one, so reversing the column must not march the
 * blanks to the top.
 */
function compareValues(a: SortValue, b: SortValue): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b));
}

type FlatItem<T> =
  | {
      kind: 'group';
      key: string;
      label: React.ReactNode;
      summary: React.ReactNode;
      open: boolean;
      height: number;
    }
  | { kind: 'row'; key: string; row: T; groupKey: string; height: number };

/** Largest index whose offset is <= `target`. */
function lastOffsetAtOrBefore(offsets: readonly number[], target: number): number {
  let low = 0;
  let high = offsets.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (offsets[mid] <= target) low = mid;
    else high = mid - 1;
  }
  return low;
}

export function DataList<T>({
  rows,
  columns,
  rowId,
  title,
  caption,
  layout = 'auto',
  compactBelow = DEFAULT_COMPACT_BELOW,
  compact,
  grouping,
  sort,
  defaultSort,
  onSortChange,
  selectionMode = 'none',
  compactSelection = 'always',
  selected,
  defaultSelected,
  onSelectedChange,
  selectionSummary,
  actions,
  stripLabels = 'auto',
  drag,
  onRowActivate,
  loading = false,
  error,
  onRetry,
  empty,
  labels: labelOverrides,
  rowHeight,
  virtualizeAbove = DEFAULT_VIRTUALIZE_ABOVE,
  hiddenColumns,
  frame = true,
  height,
  className,
  style,
  'aria-label': ariaLabel,
}: DataListProps<T>) {
  const labels = React.useMemo(() => ({ ...DEFAULT_LABELS, ...labelOverrides }), [labelOverrides]);

  const frameRef = React.useRef<HTMLDivElement>(null);
  // The body unmounts whenever the loading / error / empty branch takes over, so the windowing
  // listeners have to follow the *element*, not the first one that ever mounted. A callback ref in
  // state re-runs the effect on every remount; the ref keeps the synchronous reads cheap.
  const bodyRef = React.useRef<HTMLDivElement | null>(null);
  const [bodyNode, setBodyNode] = React.useState<HTMLDivElement | null>(null);
  const attachBody = React.useCallback((node: HTMLDivElement | null) => {
    bodyRef.current = node;
    setBodyNode(node);
  }, []);
  const narrow = useCollapseBelow(frameRef, compactBelow);
  const isCompact = layout === 'compact' || (layout === 'auto' && narrow);

  const visibleColumns = React.useMemo(() => {
    if (!hiddenColumns?.length) return columns;
    const drop = new Set(hiddenColumns);
    // `hideable` is the column's own permission — a consumer cannot hide a column that declared
    // itself essential, so a persisted preference can never blank out the identifying field.
    return columns.filter((column) => !(column.hideable && drop.has(column.key)));
  }, [columns, hiddenColumns]);

  // No implicit sort. A consumer that hands rows in a deliberate order (recency, server ranking)
  // keeps it until a header is clicked or `defaultSort` asks otherwise.
  const [sortState, setSortState] = useControllable<DataListSort | undefined>(
    sort,
    defaultSort,
    onSortChange as ((next: DataListSort | undefined) => void) | undefined,
  );

  const [selectedIds, setSelectedIds] = useControllable<readonly string[]>(
    selected,
    defaultSelected ?? [],
    onSelectedChange as ((next: readonly string[]) => void) | undefined,
  );
  // `single` means single wherever the ids came from. A `defaultSelected` or a controlled `selected`
  // carrying two ids would otherwise paint two selected rows and hand a bulk action both records.
  const selectedSet = React.useMemo(
    () => new Set(selectionMode === 'single' ? selectedIds.slice(0, 1) : selectedIds),
    [selectedIds, selectionMode],
  );

  const [collapsedKeys, setCollapsedKeys] = useControllable<readonly string[]>(
    grouping?.collapsed,
    grouping?.defaultCollapsed ?? [],
    grouping?.onCollapsedChange as ((next: readonly string[]) => void) | undefined,
  );
  const collapsedSet = React.useMemo(() => new Set(collapsedKeys), [collapsedKeys]);

  // `button` and `long-press` make compact selection modal — rows stay tappable until selection is
  // switched on, so one tap never silently means two things. `always` skips the mode entirely.
  const [selectMode, setSelectMode] = React.useState(false);
  const selectable = selectionMode !== 'none';
  const modalSelect = isCompact && compactSelection !== 'always';
  const selecting = modalSelect && selectMode;
  const showCheckboxes = selectable && (!isCompact || !modalSelect || selectMode);
  // `long-press` only advertises a way out once it is in; `button` advertises the way in too.
  const showSelectToggle = isCompact && selectable && (compactSelection === 'button' || selecting);

  /**
   * The action waiting on its confirmation, together with the rows it was raised for. Carrying the
   * rows rather than re-reading the selection is what makes the dialog honest: it acts on exactly
   * what its own copy describes, even though the selection is frozen anyway while it is up.
   */
  const [pending, setPending] = React.useState<{ action: DataListAction<T>; rows: T[] } | null>(
    null,
  );
  const confirmOpen = pending !== null;
  /**
   * What the right-click menu is about, held as ids rather than row objects. A list that updates
   * while the menu is open would otherwise act on a snapshot — a row already deleted, or a stale
   * copy of one that has since changed.
   */
  const [menuIds, setMenuIds] = React.useState<readonly string[]>([]);
  const [activeKey, setActiveKey] = React.useState<string | null>(null);
  // The cursor is a keyboard affordance, so it only paints while the body holds focus — otherwise
  // every list on a page sits there with a ring around its first row, meaning nothing.
  const [bodyFocused, setBodyFocused] = React.useState(false);
  const anchorRef = React.useRef<string | null>(null);

  const sortedRows = React.useMemo(() => {
    if (!sortState) return rows.slice();
    const column = columns.find((c) => c.key === sortState.key);
    if (!column?.sortValue) return rows.slice();
    const read = column.sortValue;
    const factor = sortState.direction === 'asc' ? 1 : -1;
    return rows.slice().sort((a, b) => {
      const x = read(a);
      const y = read(b);
      if (isEmptyValue(x) || isEmptyValue(y)) {
        return isEmptyValue(x) && isEmptyValue(y) ? 0 : isEmptyValue(x) ? 1 : -1;
      }
      return compareValues(x, y) * factor;
    });
  }, [rows, columns, sortState]);

  /**
   * Groups in first-seen order of the sorted rows, ungrouped last.
   *
   * The ungrouped bucket is held separately rather than under a reserved key, so a consumer whose
   * real group happens to be named like our sentinel cannot be silently merged into it.
   */
  const groups = React.useMemo(() => {
    if (!grouping) return null;
    type Bucket = { key: string; label: React.ReactNode; rows: T[] };
    const order: Bucket[] = [];
    const byKey = new Map<string, Bucket>();
    let ungrouped: Bucket | null = null;
    for (const row of sortedRows) {
      const group = grouping.groupOf(row);
      if (!group) {
        ungrouped ??= {
          key: grouping.ungroupedKey ?? UNGROUPED_KEY,
          label: grouping.ungroupedLabel ?? 'No group',
          rows: [],
        };
        ungrouped.rows.push(row);
        continue;
      }
      let bucket = byKey.get(group.key);
      if (!bucket) {
        bucket = { key: group.key, label: group.label, rows: [] };
        byKey.set(group.key, bucket);
        order.push(bucket);
      }
      bucket.rows.push(row);
    }
    return ungrouped ? [...order, ungrouped] : order;
  }, [grouping, sortedRows]);

  const groupRowHeight = rowHeight ?? (isCompact ? COMPACT_ROW_HEIGHT : TABLE_ROW_HEIGHT);
  const groupHeaderHeight = isCompact ? COMPACT_GROUP_HEIGHT : TABLE_GROUP_HEIGHT;

  /** Group headers and rows in one list, collapsed groups contributing only their header. */
  const items = React.useMemo<FlatItem<T>[]>(() => {
    if (!groups) {
      return sortedRows.map((row) => ({
        kind: 'row' as const,
        key: rowId(row),
        row,
        groupKey: '',
        height: groupRowHeight,
      }));
    }
    const out: FlatItem<T>[] = [];
    for (const group of groups) {
      const open = !collapsedSet.has(group.key);
      out.push({
        kind: 'group',
        key: group.key,
        label: group.label,
        summary: grouping?.summary?.(group.rows, group.key) ?? null,
        open,
        height: groupHeaderHeight,
      });
      if (!open) continue;
      for (const row of group.rows) {
        out.push({
          kind: 'row',
          key: rowId(row),
          row,
          groupKey: group.key,
          height: groupRowHeight,
        });
      }
    }
    return out;
  }, [groups, sortedRows, rowId, collapsedSet, grouping, groupRowHeight, groupHeaderHeight]);

  /** The rows the keyboard cursor and shift-ranges walk — visible order, collapsed groups excluded. */
  const navigableRows = React.useMemo(
    () =>
      items.filter((item): item is Extract<FlatItem<T>, { kind: 'row' }> => item.kind === 'row'),
    [items],
  );

  /**
   * Position in the grid, counting *everything the grid renders as a row* — group headers included,
   * because they carry `role="row"` and a reader walks them like one. Index and count are computed
   * from the same list, so a reader can never be told "row 10 of 7". A collapsed group's rows are in
   * neither: they are genuinely not there.
   */
  const ariaOrdinals = React.useMemo(() => {
    const map = new Map<string, number>();
    items.forEach((item, index) => map.set(`${item.kind}:${item.key}`, index + 1));
    return map;
  }, [items]);

  const offsets = React.useMemo(() => {
    const out = new Array<number>(items.length + 1);
    out[0] = 0;
    for (let i = 0; i < items.length; i++) out[i + 1] = out[i] + items[i].height;
    return out;
  }, [items]);
  const totalHeight = offsets[offsets.length - 1] ?? 0;

  const virtualized = navigableRows.length > virtualizeAbove;
  const [window_, setWindow] = React.useState({ top: 0, height: 0 });

  const measure = React.useCallback(() => {
    const el = bodyRef.current;
    if (!el) return;
    setWindow({ top: el.scrollTop, height: el.clientHeight });
  }, []);

  /**
   * The column header sits outside the scrolling body — it must not scroll away vertically — so
   * when the body scrolls sideways the header is slid by the same amount to keep the columns lined
   * up. Written straight to the node rather than held in state: this runs on every scroll frame,
   * and a re-render per frame is a cost with nothing to show for it.
   */
  const headerTrackRef = React.useRef<HTMLDivElement | null>(null);
  /** Applied on attach as well as on scroll: swapping from the compact layout mounts a fresh header
   *  against a body that may already be scrolled sideways, and it has to start in the right place. */
  const attachHeaderTrack = React.useCallback((node: HTMLDivElement | null) => {
    headerTrackRef.current = node;
    if (node) node.style.transform = `translateX(${-(bodyRef.current?.scrollLeft ?? 0)}px)`;
  }, []);
  React.useEffect(() => {
    if (!bodyNode) return;
    const onScroll = () => {
      const track = headerTrackRef.current;
      if (track) track.style.transform = `translateX(${-bodyNode.scrollLeft}px)`;
      if (virtualized) measure();
    };
    // Read the fresh element first: a remounted body is scrolled to the top, and a window still
    // holding the old offset would paint the wrong rows.
    onScroll();
    if (virtualized) measure();
    bodyNode.addEventListener('scroll', onScroll, { passive: true });
    if (typeof ResizeObserver === 'undefined') {
      return () => bodyNode.removeEventListener('scroll', onScroll);
    }
    const ro = new ResizeObserver(() => {
      if (virtualized) measure();
    });
    ro.observe(bodyNode);
    return () => {
      bodyNode.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, [virtualized, measure, bodyNode]);

  const slice = React.useMemo(() => {
    if (!virtualized) return { start: 0, end: items.length, padTop: 0, padBottom: 0 };
    const viewport = window_.height || 600;
    const first = Math.max(0, lastOffsetAtOrBefore(offsets, window_.top) - OVERSCAN);
    let last = first;
    while (
      last < items.length &&
      offsets[last] < window_.top + viewport + OVERSCAN * groupRowHeight
    ) {
      last++;
    }
    return {
      start: first,
      end: last,
      padTop: offsets[first],
      padBottom: Math.max(0, totalHeight - offsets[last]),
    };
  }, [virtualized, items.length, offsets, window_, totalHeight, groupRowHeight]);

  /**
   * The header of the group the window opens inside. Sticky headers only pin while they are
   * mounted, so a window that starts mid-group would scroll with no header at all — this puts it
   * back, and its height comes out of the top spacer so nothing shifts.
   */
  const stickyGroup = React.useMemo(() => {
    if (!virtualized || !groups) return null;
    const first = items[slice.start];
    if (!first || first.kind !== 'row') return null;
    for (let i = slice.start - 1; i >= 0; i--) {
      const item = items[i];
      if (item.kind === 'group') return item;
    }
    return null;
  }, [virtualized, groups, items, slice.start]);

  const setSelection = React.useCallback(
    (next: readonly string[]) => setSelectedIds(next),
    [setSelectedIds],
  );

  /** Select a row outright — never a toggle. Used where "start selecting, with this one picked"
   *  is the intent, so holding an already-selected row cannot deselect it on the way in. */
  const selectRow = React.useCallback(
    (id: string) => {
      if (!selectable) return;
      anchorRef.current = id;
      if (selectionMode === 'single' || selectedSet.has(id)) {
        setSelection(selectionMode === 'single' ? [id] : selectedIds);
        return;
      }
      setSelection([...selectedIds, id]);
    },
    [selectable, selectionMode, selectedSet, selectedIds, setSelection],
  );

  const toggleRow = React.useCallback(
    (id: string, extendRange: boolean) => {
      if (!selectable) return;
      if (selectionMode === 'single') {
        anchorRef.current = id;
        setSelection(selectedSet.has(id) ? [] : [id]);
        return;
      }
      const anchor = anchorRef.current;
      if (extendRange && anchor) {
        const order = navigableRows.map((item) => item.key);
        const from = order.indexOf(anchor);
        const to = order.indexOf(id);
        if (from >= 0 && to >= 0) {
          const next = new Set(selectedIds);
          for (let i = Math.min(from, to); i <= Math.max(from, to); i++) next.add(order[i]);
          setSelection([...next]);
          return;
        }
      }
      anchorRef.current = id;
      const next = new Set(selectedIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      setSelection([...next]);
    },
    [selectable, selectionMode, selectedSet, selectedIds, navigableRows, setSelection],
  );

  const toggleGroup = React.useCallback(
    (key: string) => {
      const next = new Set(collapsedKeys);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      setCollapsedKeys([...next]);
    },
    [collapsedKeys, setCollapsedKeys],
  );

  const applySort = React.useCallback(
    (key: string) => {
      setSortState((current) =>
        current?.key === key
          ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
          : { key, direction: 'asc' },
      );
    },
    [setSortState],
  );

  const allIds = React.useMemo(() => rows.map(rowId), [rows, rowId]);
  const selectedRows = React.useMemo(
    () => rows.filter((row) => selectedSet.has(rowId(row))),
    [rows, rowId, selectedSet],
  );
  const allSelected = allIds.length > 0 && selectedRows.length === allIds.length;
  const someSelected = selectedRows.length > 0 && !allSelected;

  const toggleAll = React.useCallback(() => {
    setSelection(allSelected ? [] : allIds);
  }, [allSelected, allIds, setSelection]);

  /**
   * The cursor is a row *identity*, resolved to a position each render. Holding an index instead
   * would silently re-point at a different record whenever a sort reordered an equal-length list or
   * a collapse removed rows above it.
   */
  const activeIndex = React.useMemo(() => {
    const found =
      activeKey === null ? -1 : navigableRows.findIndex((item) => item.key === activeKey);
    // A row that has gone (removed, or collapsed out of view) hands the cursor to whatever is first.
    return found >= 0 ? found : navigableRows.length > 0 ? 0 : -1;
  }, [activeKey, navigableRows]);

  const revealRow = React.useCallback(
    (index: number) => {
      const el = bodyRef.current;
      const item = navigableRows[index];
      if (!el || !item) return;
      const flatIndex = items.indexOf(item);
      if (flatIndex < 0) return;
      const top = offsets[flatIndex];
      const bottom = top + item.height;
      // A pinned group header covers the top of the viewport, so a row scrolled to its exact offset
      // would sit underneath it — not revealed at all. Keep that band clear.
      const covered = groups ? groupHeaderHeight : 0;
      if (top - covered < el.scrollTop) el.scrollTop = Math.max(0, top - covered);
      else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight;
    },
    [navigableRows, items, offsets, groups, groupHeaderHeight],
  );

  const onBodyKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      // Only when the body itself holds focus. A group's disclosure button and a row's checkbox are
      // inside it, and they own their own Enter and Space — swallowing those here would leave a
      // keyboard user unable to collapse a group or tick a box at all.
      if (event.target !== event.currentTarget) return;
      // While the confirmation is up, the list must not keep changing the selection it describes.
      if (confirmOpen) return;
      if (navigableRows.length === 0) return;
      const from = activeIndex < 0 ? 0 : activeIndex;
      const move = (delta: number) => {
        event.preventDefault();
        const next = Math.max(0, Math.min(navigableRows.length - 1, from + delta));
        setActiveKey(navigableRows[next].key);
        revealRow(next);
        // Shift+arrow grows the selection the way shift-click does, from the same anchor.
        if (event.shiftKey && selectionMode === 'multiple') {
          if (!anchorRef.current) anchorRef.current = navigableRows[from]?.key ?? null;
          toggleRow(navigableRows[next].key, true);
        }
      };
      switch (event.key) {
        case 'ArrowDown':
          move(1);
          break;
        case 'ArrowUp':
          move(-1);
          break;
        case 'PageDown':
          move(10);
          break;
        case 'PageUp':
          move(-10);
          break;
        case 'Home':
          move(-navigableRows.length);
          break;
        case 'End':
          move(navigableRows.length);
          break;
        case ' ': {
          event.preventDefault();
          const item = navigableRows[from];
          if (item) toggleRow(item.key, event.shiftKey);
          break;
        }
        case 'Enter': {
          event.preventDefault();
          const item = navigableRows[from];
          if (!item) break;
          if (onRowActivate) onRowActivate(item.row);
          else toggleRow(item.key, event.shiftKey);
          break;
        }
        default:
          break;
      }
    },
    [navigableRows, activeIndex, revealRow, selectionMode, toggleRow, onRowActivate, confirmOpen],
  );

  /**
   * Press-and-hold to start selecting. The timer is cancelled by any real movement so a scroll
   * never turns into a selection, and the click that follows the press is swallowed so the row does
   * not also activate.
   */
  const longPress = React.useRef({
    timer: null as ReturnType<typeof setTimeout> | null,
    fired: false,
    x: 0,
    y: 0,
  });
  const cancelLongPress = React.useCallback(() => {
    if (longPress.current.timer) clearTimeout(longPress.current.timer);
    longPress.current.timer = null;
  }, []);
  React.useEffect(() => cancelLongPress, [cancelLongPress]);

  /** Drag and long-press both want a row's pointer events, so they are merged rather than stacked. */
  const rowPointerHandlers = (row: T, key: string) => {
    const press = longPressHandlers(key) as Record<string, ((e: React.PointerEvent) => void) | undefined>;
    const dragging = dragHandlers(row, key) as Record<string, ((e: React.PointerEvent) => void) | undefined>;
    const keys = new Set([...Object.keys(press), ...Object.keys(dragging)]);
    const merged: Record<string, (e: React.PointerEvent) => void> = {};
    for (const name of keys) {
      merged[name] = (event: React.PointerEvent) => {
        press[name]?.(event);
        dragging[name]?.(event);
      };
    }
    return merged;
  };

  const longPressHandlers = (key: string) => {
    if (!isCompact || !selectable || compactSelection !== 'long-press') return {};
    return {
      // Attached in every long-press render, not only before selection starts: the `fired` flag is
      // cleared here, so a press whose click never arrived (finger lifted off the row, the scroller
      // cancelling, an OS menu) cannot latch and eat the next deliberate tap.
      onPointerDown: (event: React.PointerEvent) => {
        cancelLongPress();
        longPress.current.fired = false;
        if (selectMode) return;
        longPress.current.x = event.clientX;
        longPress.current.y = event.clientY;
        longPress.current.timer = setTimeout(() => {
          longPress.current.fired = true;
          setSelectMode(true);
          selectRow(key);
        }, LONG_PRESS_MS);
      },
      onPointerMove: (event: React.PointerEvent) => {
        const moved = Math.hypot(
          event.clientX - longPress.current.x,
          event.clientY - longPress.current.y,
        );
        if (moved > LONG_PRESS_SLOP) cancelLongPress();
      },
      onPointerUp: cancelLongPress,
      onPointerCancel: cancelLongPress,
      onPointerLeave: cancelLongPress,
    };
  };

  /**
   * Dragging rows out. The gesture is axis-locked: the first movement past the activation distance
   * decides once and for all whether this is a scroll or a drag, and a gesture that chose scrolling
   * can never change its mind. Held in a ref because it changes on every pointer move and none of it
   * belongs in a render.
   */
  const dragRef = React.useRef({
    phase: 'idle' as 'idle' | 'pending' | 'scroll' | 'drag',
    startX: 0,
    startY: 0,
    key: '',
    ids: [] as string[],
    lastX: 0,
    lastY: 0,
    pointerId: -1,
    node: null as HTMLElement | null,
    /** Set by a completed drag, cleared by the next press. The browser fires a click after the
     *  release, and without this the row would also toggle or open on the way out of a drag. */
    justDragged: false,
    /** Removes the window listeners this gesture attached. */
    detach: null as (() => void) | null,
  });
  // Only to mount and unmount the preview. Its POSITION is written straight to the node — that moves
  // every frame, and a re-render per frame would buy nothing.
  const [draggingIds, setDraggingIds] = React.useState<string[] | null>(null);
  const previewRef = React.useRef<HTMLDivElement | null>(null);
  /** Positioning the preview is a per-frame DOM write, and it also has to happen the moment the node
   *  mounts — otherwise the first frame paints it in the corner before the next move moves it. */
  const placePreview = React.useCallback((node: HTMLDivElement | null) => {
    previewRef.current = node;
    if (!node) return;
    node.style.transform = `translate3d(${dragRef.current.lastX + 12}px, ${dragRef.current.lastY + 12}px, 0)`;
  }, []);

  /**
   * The consumer's callbacks, read through a ref. A parent that passes an inline `drag={{…}}` object
   * — the ordinary thing to write — hands us a new object on every render, and hanging effects or
   * `endDrag` off that identity would tear down a gesture mid-flight and report a cancellation for a
   * drag that is still under the finger.
   */
  const dragPropsRef = React.useRef(drag);
  React.useEffect(() => {
    dragPropsRef.current = drag;
  });
  const dragActivation = drag?.activationDistance ?? DRAG_ACTIVATION_DISTANCE;
  /**
   * Where the preview is mounted, and the theme it is mounted under. Both are decided once, when
   * the gesture becomes a drag: changing the portal's container remounts everything inside it, and
   * a consumer's preview that loads or animates would restart mid-flight.
   */
  const [previewMount, setPreviewMount] = React.useState<{
    container: Element | DocumentFragment;
    /** `dark` when the list sits in a dark subtree of a light page — see `themeScopeOf`. */
    theme: string | null;
  } | null>(null);
  /**
   * `document.body` is the right answer everywhere except inside the fullscreen API, where the
   * browser paints the fullscreen element's subtree and nothing else — a preview on `body` would
   * simply not be visible.
   */
  const resolvePreviewContainer = React.useCallback((): Element | DocumentFragment => {
    // A falsy container is "I have nothing to give you", not "mount nowhere": the ordinary
    // `previewContainer={ref.current}` is null until that ref attaches, and taking it literally
    // would hand Radix a null and get its own `body` fallback — losing the fullscreen answer.
    return (
      dragPropsRef.current?.previewContainer ?? (document.fullscreenElement || document.body)
    );
  }, []);
  /**
   * Fullscreen can be entered while a drag is under way — a pointer gesture carries the user
   * activation that `requestFullscreen` needs — and the preview must follow, or it stays on `body`
   * and stops being painted. Only when the consumer named no container of its own; if it did, that
   * choice stands.
   */
  React.useEffect(() => {
    if (!draggingIds || dragPropsRef.current?.previewContainer) return;
    const follow = () =>
      setPreviewMount((mount) =>
        mount ? { ...mount, container: document.fullscreenElement || document.body } : mount,
      );
    document.addEventListener('fullscreenchange', follow);
    return () => document.removeEventListener('fullscreenchange', follow);
  }, [draggingIds]);

  const endDrag = React.useCallback((cancelled: boolean, event?: PointerEvent) => {
    const state = dragRef.current;
    const wasDragging = state.phase === 'drag';
    const ids = state.ids;
    if (state.pointerId >= 0) {
      try {
        state.node?.releasePointerCapture(state.pointerId);
      } catch {
        // The pointer is already gone — nothing to release, and nothing worth reporting.
      }
    }
    state.detach?.();
    state.detach = null;
    state.phase = 'idle';
    state.ids = [];
    state.pointerId = -1;
    state.node = null;
    if (!wasDragging) return;
    // Only a real drag arms the click guard. A press that never became one must still click.
    state.justDragged = true;
    setDraggingIds(null);
    setPreviewMount(null);
    if (cancelled || !event) dragPropsRef.current?.onDragCancel?.(ids);
    else dragPropsRef.current?.onDragEnd?.(ids, event);
  }, []);

  /**
   * Once a drag is under way the gesture belongs to the window, not to the row it started on.
   * A row can be unmounted by the windowed body, pointer capture can fail or be lost, and the
   * release can happen far outside the list — in every one of those cases a row-bound listener
   * simply never fires and the drag would be stranded with its preview still on screen.
   *
   * Attached the instant the drag starts, not from an effect: an effect runs after React commits,
   * and a release arriving before that commit would find no listener at all and strand the gesture.
   */
  const watchWindowForDrag = React.useCallback(() => {
    const owns = (event: PointerEvent) => event.pointerId === dragRef.current.pointerId;
    const onMove = (event: PointerEvent) => {
      if (!owns(event) || dragRef.current.phase !== 'drag') return;
      dragRef.current.lastX = event.clientX;
      dragRef.current.lastY = event.clientY;
      placePreview(previewRef.current);
      dragPropsRef.current?.onDragMove?.(dragRef.current.ids, event);
    };
    const onUp = (event: PointerEvent) => {
      if (owns(event)) endDrag(false, event);
    };
    const onCancel = (event: PointerEvent) => {
      if (owns(event)) endDrag(true);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') endDrag(true);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKeyDown);
    dragRef.current.detach = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [endDrag, placePreview]);

  // A list that unmounts mid-gesture must still tell the consumer to drop its highlight. Unmount
  // only — no dependencies, or a changed `drag` object would fire it while the drag is still live.
  React.useEffect(
    () => () => {
      dragRef.current.detach?.();
      if (dragRef.current.phase === 'drag') dragPropsRef.current?.onDragCancel?.(dragRef.current.ids);
    },
    [],
  );

  const dragHandlers = (row: T, key: string) => {
    if (!drag) return {};
    return {
      onPointerDown: (event: React.PointerEvent) => {
        // Left button only, and never from the checkbox — ticking a box is not the start of a drag.
        if (event.button !== 0) return;
        if ((event.target as HTMLElement).closest('[data-slot="checkbox"]')) return;
        // A second finger must not take a live drag away from the first.
        if (dragRef.current.phase === 'drag') return;
        dragRef.current = {
          phase: 'pending',
          startX: event.clientX,
          startY: event.clientY,
          key,
          ids: [],
          lastX: event.clientX,
          lastY: event.clientY,
          pointerId: event.pointerId,
          node: event.currentTarget as HTMLElement,
          justDragged: false,
          detach: null,
        };
      },
      onPointerMove: (event: React.PointerEvent) => {
        const state = dragRef.current;
        // Only the pending phase is watched here; a live drag is followed on the window instead.
        if (state.phase !== 'pending' || event.pointerId !== state.pointerId) return;
        const dx = event.clientX - state.startX;
        const dy = event.clientY - state.startY;
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > dragActivation) {
          // Vertical first: this gesture belongs to the scroller, permanently.
          state.phase = 'scroll';
          return;
        }
        if (Math.abs(dx) <= dragActivation || Math.abs(dx) <= Math.abs(dy)) return;
        // The press-and-hold timer is armed until 10px of travel, and a drag can start at 8 — left
        // alone it would fire mid-drag and change the selection out from under it.
        cancelLongPress();
        // A drag off an unselected row is about that row alone, and selects it — the same rule as
        // the right-click menu, so a drag never carries files nobody pointed at.
        const inSelection = selectedSet.has(key);
        if (!inSelection && selectable) setSelection([key]);
        state.ids = inSelection ? selectedRows.map(rowId) : [key];
        state.phase = 'drag';
        state.lastX = event.clientX;
        state.lastY = event.clientY;
        try {
          state.node?.setPointerCapture(event.pointerId);
        } catch {
          // Capture is a convenience. The window listeners are what actually guarantee an ending.
        }
        watchWindowForDrag();
        setPreviewMount({
          container: resolvePreviewContainer(),
          theme: themeScopeOf(state.node),
        });
        setDraggingIds(state.ids);
        dragPropsRef.current?.onDragStart?.(state.ids, event.nativeEvent);
      },
      onPointerUp: (event: React.PointerEvent) => {
        // A drag ends on the window. This only clears a press that never became one.
        if (dragRef.current.phase === 'pending' && event.pointerId === dragRef.current.pointerId) {
          dragRef.current.phase = 'idle';
        }
      },
    };
  };

  /** True once for the click that follows a completed drag, so the row does not also act on it. */
  const swallowClickAfterDrag = () => {
    if (!dragRef.current.justDragged) return false;
    dragRef.current.justDragged = false;
    return true;
  };

  /**
   * Right-clicking inside the selection is about the whole selection; right-clicking outside it is
   * about that row, which gets selected first. Anything else and someone deletes five files having
   * pointed at one.
   */
  const openMenuFor = React.useCallback(
    (key: string) => {
      if (selectedSet.has(key)) {
        setMenuIds(selectedRows.map(rowId));
        return;
      }
      if (selectable) setSelection([key]);
      anchorRef.current = key;
      setMenuIds([key]);
    },
    [selectedSet, selectedRows, rowId, selectable, setSelection],
  );

  const runAction = React.useCallback((action: DataListAction<T>, rows: T[]) => {
    if (rows.length === 0) return;
    if (action.confirm) setPending({ action, rows });
    else action.onAction(rows);
  }, []);

  /**
   * The strip's buttons, in declaration order, minus any this selection disallows.
   *
   * Strictly opt-in: mark none and there is no strip at all. A consumer that already has its own
   * bar for these actions wants the right-click menu without a second count line underneath it, and
   * inventing a default button for it would put back the thing it went to the trouble of avoiding.
   */
  /** Identity of the offered set — its labels, not merely how many there are. */
  const stripActionsKey = React.useMemo(
    () =>
      (actions ?? [])
        .filter((a) => a.strip)
        .map((a) => `${a.key}:${a.label}:${a.shortLabel ?? ''}`)
        .join('|'),
    [actions],
  );

  const stripActions = React.useMemo(
    () =>
      (actions ?? []).filter(
        (a) => a.strip && (a.applies?.(selectedRows) ?? true) && !a.disabled?.(selectedRows),
      ),
    [actions, selectedRows],
  );

  /**
   * The confirmation is modal in fact as well as in name: while it is up the body is not tabbable
   * and answers no keys, so the selection it describes cannot change under it. Escape closes it, and
   * Tab cycles between its own two buttons instead of walking out behind the overlay.
   */
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const confirmTitleId = React.useId();
  const confirmBodyId = React.useId();
  const closeConfirm = React.useCallback(() => {
    setPending(null);
    bodyRef.current?.focus();
  }, []);
  const onConfirmKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeConfirm();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [closeConfirm],
  );

  const confirmCopy = pending?.action.confirm ? pending.action.confirm(pending.rows) : null;

  const tracks = React.useMemo(() => {
    const declared = visibleColumns.map((column) => column.width ?? 'minmax(0,1fr)');
    return showCheckboxes ? [`${CHECKBOX_TRACK_WIDTH}px`, ...declared] : declared;
  }, [visibleColumns, showCheckboxes]);
  const gridTemplate = React.useMemo(() => tracks.join(' '), [tracks]);

  /** What each track demands: the column's own `minWidth` if it stated one, else read from `width`. */
  const trackMinimums = React.useMemo(() => {
    const declared = visibleColumns.map(
      (column) => column.minWidth ?? trackMinWidth(column.width ?? 'minmax(0,1fr)'),
    );
    return showCheckboxes ? [CHECKBOX_TRACK_WIDTH, ...declared] : declared;
  }, [visibleColumns, showCheckboxes]);

  /**
   * The narrowest the row grid may become — the widths the consumer actually demanded, plus the
   * gutters between them. Without it a grid in a container narrower than its columns silently
   * squashes the fixed tracks and cuts the right-hand ones off with nothing to scroll to. With it,
   * the body's `overflow-auto` has something to scroll.
   *
   * A `1fr` or `minmax(0,…)` track contributes nothing, which is correct: a column declared
   * flexible asked to be allowed to shrink.
   */
  const tableMinWidth = React.useMemo(() => {
    const sum = trackMinimums.reduce((total, min) => total + min, 0);
    return sum > 0 ? sum + ROW_GAP * Math.max(0, trackMinimums.length - 1) : 0;
  }, [trackMinimums]);

  const compactSortColumns = React.useMemo(() => {
    const sortable = visibleColumns.filter((column) => column.sortValue);
    if (!compact?.sortKeys) return sortable.slice(0, 3);
    return compact.sortKeys
      .map((key) => sortable.find((column) => column.key === key))
      .filter((column): column is DataListColumn<T> => Boolean(column));
  }, [visibleColumns, compact]);

  const hasRows = rows.length > 0;
  const showEmpty = !loading && !error && !hasRows;
  /** The compact layout has sort chips, not a header row — so nothing to offset row indices past. */
  const headerRows = isCompact ? 0 : 1;
  const ariaRowIndex = (kind: 'row' | 'group', key: string) =>
    (ariaOrdinals.get(`${kind}:${key}`) ?? 0) + headerRows;
  const ariaRowCount = items.length + headerRows;

  const renderSortIndicator = (column: DataListColumn<T>) => {
    if (sortState?.key !== column.key) return null;
    const Arrow = sortState.direction === 'asc' ? ChevronUp : ChevronDown;
    return <Arrow className="size-[9px]" aria-hidden />;
  };

  const ariaSortFor = (column: DataListColumn<T>): React.AriaAttributes['aria-sort'] => {
    if (!column.sortValue) return undefined;
    if (sortState?.key !== column.key) return 'none';
    return sortState.direction === 'asc' ? 'ascending' : 'descending';
  };

  const renderGroupHeader = (item: Extract<FlatItem<T>, { kind: 'group' }>, sticky: boolean) => (
    <div
      key={sticky ? `sticky-${item.key}` : item.key}
      role={sticky ? 'presentation' : 'row'}
      // The pinned copy is the same header twice in the tree; only the real one is announced.
      aria-hidden={sticky || undefined}
      aria-rowindex={sticky ? undefined : ariaRowIndex('group', item.key)}
      data-slot="data-list-group"
      className={cn(
        // A quiet fill, no rules. A band of tone separates a group from the rows above it without
        // adding two more lines to a surface that is already mostly lines.
        'sticky top-0 z-[1] flex items-center gap-2 px-2.5 text-[11px] text-foreground/60',
        isCompact && 'px-3',
      )}
      style={{
        height: item.height,
        background: GROUP_HEADER_BACKGROUND,
        minWidth: isCompact ? undefined : tableMinWidth || undefined,
      }}
    >
      <div role="gridcell" className="flex min-w-0 flex-1 items-center gap-2">
        <button
          type="button"
          onClick={() => toggleGroup(item.key)}
          aria-expanded={item.open}
          className="flex cursor-pointer items-center gap-1.5 bg-transparent p-0 text-inherit outline-none focus-visible:ring-[2px] focus-visible:ring-highlight/50"
        >
          <ChevronRight
            className={cn('size-2.5 transition-transform', item.open && 'rotate-90')}
            aria-hidden
          />
          <span className="truncate">{item.label}</span>
        </button>
        {item.summary ? (
          <span className="ml-auto truncate text-foreground/50">{item.summary}</span>
        ) : null}
      </div>
    </div>
  );

  const renderCheckbox = (
    checked: boolean | 'indeterminate',
    onChange: () => void,
    label: string,
  ) => (
    <Checkbox
      checked={checked}
      onCheckedChange={onChange}
      onClick={(event) => event.stopPropagation()}
      aria-label={label}
      className={cn(
        'rounded-none border-foreground/25 shadow-none',
        isCompact ? 'size-[18px] [&_svg]:size-3' : 'size-3 [&_svg]:size-2.5',
      )}
    />
  );

  const renderTableRow = (item: Extract<FlatItem<T>, { kind: 'row' }>) => {
    const isSelected = selectedSet.has(item.key);
    const isActive = bodyFocused && navigableRows[activeIndex]?.key === item.key;
    return (
      <div
        key={item.key}
        role="row"
        aria-selected={selectable ? isSelected : undefined}
        aria-rowindex={ariaRowIndex('row', item.key)}
        data-slot="data-list-row"
        data-state={isSelected ? 'selected' : undefined}
        onClick={(event) => {
          // The browser fires a click after the drag's release; the row must not also act on it.
          if (swallowClickAfterDrag()) return;
          // The second click of a double click must not undo the selection the first one made:
          // a double click opens a row and leaves it selected, the way a file browser does.
          if (onRowActivate && event.detail > 1) return;
          if (selectable) toggleRow(item.key, event.shiftKey);
        }}
        onDoubleClick={() => onRowActivate?.(item.row)}
        onContextMenu={() => openMenuFor(item.key)}
        {...rowPointerHandlers(item.row, item.key)}
        className={cn(
          // No rule under a row. Hover and selection carry the structure; a line under every one of
          // several hundred rows is what makes a list read as a spreadsheet.
          'grid select-none items-center gap-2.5 px-2.5 text-xs',
          selectable ? 'cursor-default hover:bg-foreground/5' : undefined,
          isSelected && 'bg-foreground/15',
        )}
        style={{
          gridTemplateColumns: gridTemplate,
          minWidth: tableMinWidth || undefined,
          height: item.height,
          outline: isActive ? '1px solid var(--foreground)' : undefined,
          outlineOffset: -1,
          // Vertical panning stays the browser's, so the list scrolls as it always did; horizontal
          // is ours, which is what makes the axis lock possible on a touch screen.
          touchAction: drag ? 'pan-y' : undefined,
        }}
      >
        {showCheckboxes ? (
          <div role="gridcell">
            {renderCheckbox(isSelected, () => toggleRow(item.key, false), labels.selectRow)}
          </div>
        ) : null}
        {visibleColumns.map((column) => (
          <div
            key={column.key}
            role="gridcell"
            className={cn('min-w-0 truncate', column.align === 'end' && 'text-right tabular-nums')}
          >
            {column.cell(item.row)}
          </div>
        ))}
      </div>
    );
  };

  const renderCompactRow = (item: Extract<FlatItem<T>, { kind: 'row' }>) => {
    const isSelected = selectedSet.has(item.key);
    const isActive = bodyFocused && navigableRows[activeIndex]?.key === item.key;
    // Without a `compact` declaration the columns fold by position: the first is the name, the last
    // is the right-hand stack, and anything between them becomes the second line. Two columns keep
    // both — the second goes to the trailing slot rather than vanishing.
    const rest = visibleColumns.slice(1);
    const trailingColumn = rest.length > 0 ? rest[rest.length - 1] : undefined;
    const secondaryColumns = rest.slice(0, -1);
    const primary = compact?.primary?.(item.row) ?? visibleColumns[0]?.cell(item.row);
    const secondary =
      compact?.secondary?.(item.row) ??
      secondaryColumns.map((column, i) => (
        <React.Fragment key={column.key}>
          {i > 0 ? <span aria-hidden> · </span> : null}
          {column.cell(item.row)}
        </React.Fragment>
      ));
    const trailing = compact?.trailing?.(item.row) ?? trailingColumn?.cell(item.row) ?? null;
    return (
      <div
        key={item.key}
        role="row"
        aria-selected={selectable ? isSelected : undefined}
        aria-rowindex={ariaRowIndex('row', item.key)}
        data-slot="data-list-row"
        data-state={isSelected ? 'selected' : undefined}
        onClick={() => {
          // Swallow the click the browser fires after a completed press-and-hold, or after a drag.
          if (swallowClickAfterDrag()) return;
          if (longPress.current.fired) {
            longPress.current.fired = false;
            return;
          }
          if (selectable && (selecting || !onRowActivate)) toggleRow(item.key, false);
          else onRowActivate?.(item.row);
        }}
        onContextMenu={() => openMenuFor(item.key)}
        {...rowPointerHandlers(item.row, item.key)}
        className={cn(
          // Two-line rows are 52px tall and already read as separate things; they need no rule either.
          'flex select-none items-center gap-3 px-3',
          isSelected && 'bg-foreground/15',
        )}
        style={{
          minHeight: item.height,
          height: item.height,
          outline: isActive ? '1px solid var(--foreground)' : undefined,
          outlineOffset: -1,
          // Vertical panning stays the browser's, so the list scrolls as it always did; horizontal
          // is ours, which is what makes the axis lock possible on a touch screen.
          touchAction: drag ? 'pan-y' : undefined,
          // Stop the OS text-selection callout from stealing a press-and-hold.
          WebkitTouchCallout: compactSelection === 'long-press' ? 'none' : undefined,
        }}
      >
        {showCheckboxes ? (
          <div role="gridcell" className="flex-none">
            {renderCheckbox(isSelected, () => toggleRow(item.key, false), labels.selectRow)}
          </div>
        ) : null}
        <div role="gridcell" className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="truncate text-[13px]">{primary}</span>
          {secondaryColumns.length > 0 || compact?.secondary ? (
            <span className="truncate text-[11px] text-foreground/60">{secondary}</span>
          ) : null}
        </div>
        {trailing ? (
          <div role="gridcell" className="flex flex-none flex-col items-end gap-[3px] text-xs">
            {trailing}
          </div>
        ) : null}
      </div>
    );
  };

  const visibleItems = items.slice(slice.start, slice.end);

  /**
   * One menu for the list, not one per row: the trigger wraps the body and each row only says what
   * the click was about. With a windowed body that is one component instead of one per mounted row.
   */
  // Resolved fresh on every render: rows that have gone since the menu opened simply drop out.
  const menuRows = React.useMemo(() => {
    if (menuIds.length === 0) return [];
    const wanted = new Set(menuIds);
    return rows.filter((row) => wanted.has(rowId(row)));
  }, [menuIds, rows, rowId]);

  const menuActions = (actions ?? []).filter(
    (action) => menuRows.length === 0 || (action.applies?.(menuRows) ?? true),
  );

  const rowMenu = menuRows.length > 0 && menuActions.length > 0 && (
    <ContextMenuContent>
      {menuActions.map((action) => (
        <ContextMenuItem
          key={action.key}
          variant={action.destructive ? 'destructive' : 'default'}
          disabled={action.disabled?.(menuRows) ?? false}
          onSelect={() => runAction(action, menuRows)}
        >
          {action.icon}
          <span>{action.label}</span>
        </ContextMenuItem>
      ))}
    </ContextMenuContent>
  );

  const body = (
    <div
      ref={attachBody}
      role="rowgroup"
      tabIndex={confirmOpen ? -1 : 0}
      onKeyDown={onBodyKeyDown}
      onFocus={() => setBodyFocused(true)}
      onBlur={() => setBodyFocused(false)}
      onContextMenu={(event) => {
        // A right-click on the empty space under the rows is about nothing, so it opens nothing —
        // rather than re-offering whatever the last click happened to be about.
        if (!(event.target as HTMLElement).closest('[data-slot="data-list-row"]')) setMenuIds([]);
      }}
      className="min-h-0 flex-1 overflow-auto outline-none focus-visible:ring-[2px] focus-visible:ring-inset focus-visible:ring-highlight/50"
    >
      {slice.padTop > 0 ? (
        <div
          aria-hidden
          style={{
            height: stickyGroup ? Math.max(0, slice.padTop - stickyGroup.height) : slice.padTop,
          }}
        />
      ) : null}
      {stickyGroup ? renderGroupHeader(stickyGroup, true) : null}
      {visibleItems.map((item) =>
        item.kind === 'group'
          ? renderGroupHeader(item, false)
          : isCompact
            ? renderCompactRow(item)
            : renderTableRow(item),
      )}
      {slice.padBottom > 0 ? <div aria-hidden style={{ height: slice.padBottom }} /> : null}
    </div>
  );

  const tableHeader = (
    // Clipped, so the header track can be slid sideways to follow the body's horizontal scroll
    // without widening the frame.
    <div className="flex-none overflow-hidden border-b border-divider">
      <div
        ref={attachHeaderTrack}
        role="row"
        aria-rowindex={1}
        data-slot="data-list-header"
        className="grid items-center gap-2.5 px-2.5 text-[11px] text-foreground/60"
        style={{
          gridTemplateColumns: gridTemplate,
          minWidth: tableMinWidth || undefined,
          height: TABLE_HEADER_HEIGHT,
        }}
      >
        {showCheckboxes ? (
          <div role="columnheader">
            {selectionMode === 'multiple'
              ? renderCheckbox(
                  allSelected ? true : someSelected ? 'indeterminate' : false,
                  toggleAll,
                  labels.selectAll,
                )
              : null}
          </div>
        ) : null}
        {visibleColumns.map((column) => (
          <div
            key={column.key}
            role="columnheader"
            aria-sort={ariaSortFor(column)}
            className={cn('min-w-0', column.align === 'end' && 'text-right')}
          >
            {column.sortValue ? (
              <button
                type="button"
                onClick={() => applySort(column.key)}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-1 bg-transparent p-0 text-inherit outline-none focus-visible:ring-[2px] focus-visible:ring-highlight/50',
                  column.align === 'end' ? 'justify-end' : 'justify-start',
                  sortState?.key === column.key && 'text-foreground',
                )}
              >
                <span className="truncate">{column.header}</span>
                {renderSortIndicator(column)}
              </button>
            ) : (
              <span className="truncate">{column.header}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  const compactSortBar = compactSortColumns.length > 0 && (
    <div
      className="flex flex-none items-center gap-2 overflow-x-auto border-b border-divider px-3 text-[11px] text-foreground/60"
      style={{ height: 38 }}
    >
      <span className="flex-none">{labels.sort}</span>
      {compactSortColumns.map((column) => (
        <button
          key={column.key}
          type="button"
          onClick={() => applySort(column.key)}
          aria-pressed={sortState?.key === column.key}
          className={cn(
            'flex flex-none cursor-pointer items-center gap-1 rounded-sm border-0 px-2.5 py-1 outline-none focus-visible:ring-[2px] focus-visible:ring-highlight/50',
            sortState?.key === column.key
              ? 'bg-foreground/10 text-foreground'
              : 'bg-foreground/5 text-foreground/60',
          )}
        >
          <span>{column.shortHeader ?? column.header}</span>
          {renderSortIndicator(column)}
          {/* The chip is a button, not a column header, so `aria-sort` would be dropped — the
              direction has to reach a reader through the accessible name instead. */}
          {sortState?.key === column.key ? (
            <span className="sr-only">
              {sortState.direction === 'asc' ? labels.sortedAscending : labels.sortedDescending}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );

  /**
   * A strip too narrow for its words keeps the icons and drops the words — the count and two icons
   * fit where a count and two labels do not, and on a phone that row is most of the space there is.
   *
   * Measured rather than guessed at a breakpoint, and with hysteresis: the width the labels needed
   * is remembered, so the strip expands again only once there is genuinely room for them and cannot
   * flicker between the two states at the boundary. An action with no icon always keeps its label —
   * a blank button is worse than a cramped one.
   */
  // A callback ref into state, not a plain ref: the strip only exists while something is selected,
  // so an effect keyed on anything else would run when there was nothing yet to observe and never
  // come back to it.
  const [stripNode, setStripNode] = React.useState<HTMLDivElement | null>(null);
  const labelledWidthRef = React.useRef(0);
  const [tooNarrowForLabels, setTooNarrowForLabels] = React.useState(false);
  // Words can only be dropped where an icon can carry the meaning instead — one button with no icon
  // and no label is not a button. This holds even when a consumer asks for `hide`.
  const canDropLabels = stripActions.length > 0 && stripActions.every((action) => action.icon);
  const showStripLabels = !canDropLabels
    ? true
    : stripLabels === 'show'
      ? true
      : stripLabels === 'hide'
        ? false
        : !tooNarrowForLabels;

  React.useEffect(() => {
    const el = stripNode;
    if (!el || stripLabels !== 'auto' || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      // Not `scrollWidth`: the strip does not scroll, so on a visible-overflow flex row that number
      // never exceeds the client width and the test would silently never fire. Add up what the row
      // actually needs instead — the summary's floor, the buttons at their present size, the gaps.
      const style = getComputedStyle(el);
      // A length that does not parse counts as nothing. Left as NaN it would poison `available`,
      // and every comparison against NaN is false — the strip would simply never collapse, quietly.
      const px = (value: string) => {
        const parsed = parseFloat(value);
        return Number.isFinite(parsed) ? parsed : 0;
      };
      const available = el.clientWidth - px(style.paddingLeft) - px(style.paddingRight);
      const children = Array.from(el.children) as HTMLElement[];
      const gaps = px(style.columnGap) * Math.max(0, children.length - 1);
      const buttons = children
        .slice(1)
        .reduce((total, child) => total + child.getBoundingClientRect().width, 0);
      const needed = SUMMARY_MIN_WIDTH + gaps + buttons;
      if (showStripLabels) {
        // Remember the width the words wanted, so the strip only takes them back when there is
        // genuinely room — otherwise it flickers between the two states at the boundary.
        labelledWidthRef.current = needed;
        if (available < needed) setTooNarrowForLabels(true);
      } else if (available >= labelledWidthRef.current) {
        setTooNarrowForLabels(false);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [stripLabels, showStripLabels, stripActionsKey, stripNode]);

  /**
   * A collapsed strip cannot measure what its labels would need, so a changed action set would go
   * on being judged against the width the OLD one wanted — fewer or shorter labels would stay
   * hidden forever, longer ones would overflow until something unrelated resized. Show the labels
   * again and let the next measurement, one frame later, decide honestly.
   *
   * Not covered by a test: jsdom lays nothing out, so every button measures zero there and the old
   * and new requirements come out identical. It is verifiable only in a browser.
   */
  React.useEffect(() => {
    labelledWidthRef.current = 0;
    setTooNarrowForLabels(false);
  }, [stripActionsKey]);

  const selectionStrip = selectable && selectedRows.length > 0 && stripActions.length > 0 && (
    <div
      ref={setStripNode}
      data-slot="data-list-selection"
      className={cn(
        'flex flex-none items-center gap-2.5 border-t border-divider',
        isCompact ? 'h-11 pr-2 pl-3 text-xs' : 'h-6 pr-1.5 pl-2.5 text-[11px]',
      )}
      style={{ background: SELECTION_STRIP_BACKGROUND }}
    >
      {/* The scope, then the things you can do about it, together and reading left to right. The
          buttons sit next to what they act on rather than across the bar from it, so a person
          comparing two of them is looking at one place. The summary yields first when the strip is
          too narrow — the actions are the part you cannot afford to lose. */}
      {/* A floor under the summary, so the strip genuinely overflows when the buttons stop fitting
          rather than silently swallowing them into an ellipsis. The words go first, then the
          summary truncates — the count is what the strip is for, and the icons still say the rest. */}
      <span className="truncate tabular-nums" style={{ minWidth: SUMMARY_MIN_WIDTH }}>
        {selectionSummary?.(selectedRows, rows.length) ??
          labels.selected(selectedRows.length, rows.length)}
      </span>
      {stripActions.map((action) => (
        <button
          key={action.key}
          type="button"
          onClick={() => runAction(action, selectedRows)}
          // The word is gone, not the meaning: it stays the button's name, and its tooltip.
          aria-label={action.label}
          title={showStripLabels ? undefined : action.label}
          className={cn(
            'flex flex-none cursor-pointer items-center gap-1.5 bg-transparent px-1.5 text-inherit outline-none focus-visible:ring-[2px] focus-visible:ring-highlight/50',
            action.destructive ? 'text-destructive' : 'text-foreground',
            isCompact ? 'py-3' : 'py-[3px]',
          )}
        >
          {action.icon}
          {showStripLabels ? (
            <span className="whitespace-nowrap">
              {(isCompact && action.shortLabel) || action.label}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );

  const confirmDialog = confirmCopy && (
    // Deliberately scoped to the list's own frame rather than a portal: the confirmation is about
    // the selection you can see, and keeping it here means it cannot outlive the list that raised it.
    <div
      ref={dialogRef}
      role="alertdialog"
      aria-modal="true"
      // Points at the rendered title rather than stringifying it: `title` is a ReactNode, and a
      // consumer who passes markup would otherwise get a dialog with no name at all.
      aria-labelledby={confirmTitleId}
      aria-describedby={confirmCopy.body ? confirmBodyId : undefined}
      onKeyDown={onConfirmKeyDown}
      className={cn(
        'absolute inset-0 z-[5] flex bg-background/70 p-3',
        isCompact ? 'items-end' : 'items-center justify-center p-6',
      )}
    >
      <div
        className={cn(
          'flex flex-col gap-3 border border-divider bg-card shadow-lg',
          isCompact ? 'w-full p-4' : 'w-[420px] max-w-full p-5',
        )}
      >
        <span id={confirmTitleId} className="text-[15px] font-bold text-pretty">
          {confirmCopy.title}
        </span>
        {confirmCopy.body ? (
          <span
            id={confirmBodyId}
            className="text-xs leading-relaxed text-foreground/65 text-pretty"
          >
            {confirmCopy.body}
          </span>
        ) : null}
        <div className={cn('mt-1 flex gap-2', isCompact ? 'flex-col' : 'justify-end')}>
          {isCompact ? (
            <>
              <Button
                variant={pending?.action.destructive ? 'destructive' : 'default'}
                size="lg"
                autoFocus
                onClick={() => {
                  closeConfirm();
                  pending?.action.onAction(pending.rows);
                }}
              >
                {confirmCopy.confirmLabel ?? pending?.action.label ?? labels.confirm}
              </Button>
              <Button variant="ghost" size="lg" onClick={closeConfirm}>
                {confirmCopy.cancelLabel ?? labels.cancel}
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={closeConfirm}>
                {confirmCopy.cancelLabel ?? labels.cancel}
              </Button>
              <Button
                variant={pending?.action.destructive ? 'destructive' : 'default'}
                size="sm"
                autoFocus
                onClick={() => {
                  closeConfirm();
                  pending?.action.onAction(pending.rows);
                }}
              >
                {confirmCopy.confirmLabel ?? pending?.action.label ?? labels.confirm}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  const centred = 'flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center';

  return (
    <div
      ref={frameRef}
      data-slot="data-list"
      data-dragging={draggingIds ? '' : undefined}
      className={cn(
        'relative flex flex-col overflow-hidden bg-background text-foreground',
        // A hairline, not a rule: the box says "one list" without competing with the page.
        frame && 'border border-divider',
        className,
      )}
      style={{ height, ...style }}
    >
      {title || caption || (showSelectToggle && hasRows) ? (
        <div
          className={cn(
            'flex flex-none items-center gap-3 border-b border-divider',
            isCompact ? 'p-3' : 'px-3 py-2.5',
          )}
        >
          <div className="flex min-w-0 flex-col gap-0.5">
            {title ? (
              <span className={cn('truncate font-bold', isCompact ? 'text-[15px]' : 'text-[13px]')}>
                {title}
              </span>
            ) : null}
            {caption ? (
              <span className="truncate text-[11px] text-foreground/60">{caption}</span>
            ) : null}
          </div>
          {showSelectToggle && hasRows ? (
            <div className="ml-auto">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectMode((on) => !on);
                  setSelection([]);
                }}
              >
                {selectMode ? labels.done : labels.select}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <div
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          role="status"
          aria-live="polite"
        >
          <span className="sr-only">{labels.loading}</span>
          {/*
            Rows arriving, not a grey slab. Each placeholder sits at the real row height with the
            real gutter, so nothing shifts when the data lands, and it is a name-width bar with a
            short trailing one rather than a full-width block — the shape of the row underneath it.
            Widths cycle so the column of bars does not read as a solid rectangle, and the whole
            thing fades out down the list instead of ending on a hard edge.
          */}
          {Array.from({ length: 12 }, (_, i) => (
            <div
              key={i}
              aria-hidden
              className={cn('flex flex-none items-center gap-2.5', isCompact ? 'px-3' : 'px-2.5')}
              // Fades down the list to a floor rather than to nothing — a tail that reaches zero
              // reads as a half-empty box instead of a list still arriving.
              style={{ height: groupRowHeight, opacity: 0.9 - (i / 11) * 0.55 }}
            >
              <Skeleton
                className="h-[7px] rounded-none bg-foreground/15"
                style={{ width: `${[46, 62, 38, 55, 30][i % 5]}%` }}
              />
              <Skeleton className="ml-auto h-[7px] w-10 rounded-none bg-foreground/15" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className={centred} role="alert">
          <span className="size-[22px] border border-destructive" aria-hidden />
          <span className="text-sm text-destructive">
            {typeof error === 'boolean' ? labels.error : error}
          </span>
          {labels.errorDescription ? (
            <span className="max-w-[260px] text-xs leading-relaxed text-foreground/60 text-pretty">
              {labels.errorDescription}
            </span>
          ) : null}
          {onRetry ? (
            <Button variant="outline" size="sm" onClick={onRetry}>
              {labels.retry}
            </Button>
          ) : null}
        </div>
      ) : showEmpty ? (
        <div className={centred}>
          {empty?.icon ?? <span className="size-[22px] border border-foreground/30" aria-hidden />}
          <span className="text-sm">{empty?.title ?? labels.empty}</span>
          {(empty?.description ?? labels.emptyDescription) ? (
            <span className="max-w-[300px] text-xs leading-relaxed text-foreground/60 text-pretty">
              {empty?.description ?? labels.emptyDescription}
            </span>
          ) : null}
        </div>
      ) : (
        <>
          {isCompact ? compactSortBar : null}
          <div
            role="grid"
            aria-label={ariaLabel}
            aria-rowcount={ariaRowCount}
            aria-multiselectable={selectionMode === 'multiple' || undefined}
            className="flex min-h-0 flex-1 flex-col"
          >
            {isCompact ? null : tableHeader}
            {actions?.length ? (
              <ContextMenu>
                <ContextMenuTrigger asChild>{body}</ContextMenuTrigger>
                {rowMenu}
              </ContextMenu>
            ) : (
              body
            )}
          </div>
        </>
      )}

      {selectionStrip}
      {confirmDialog}
      {draggingIds ? (
        // Portalled, not rendered in place. The preview is positioned in viewport coordinates, and
        // `position: fixed` is only viewport-relative while no ancestor establishes a containing
        // block — but `transform`, `filter`, `backdrop-filter`, `perspective`, `contain` and
        // `will-change` all do. A frosted panel (`backdrop-filter: blur()`) is enough, and then the
        // preview is offset by that panel's position on screen, often clear off the edge: the drag
        // works and nothing is visible. No consumer can be asked to know that, and the component is
        // the only place that can guarantee it, so the preview leaves the tree entirely.
        <Portal container={previewMount?.container}>
          <div
            ref={placePreview}
            aria-hidden
            data-slot="data-list-drag-preview"
            // Inert and out of the flow: a preview that sits under the pointer would answer every
            // `elementFromPoint` with itself, and a consumer hit-testing that way would never see
            // its own drop targets.
            className={cn(
              'pointer-events-none fixed top-0 left-0 z-50 flex items-center gap-2 border border-divider bg-card px-2 py-1 text-[11px] shadow-lg',
              previewMount?.theme,
            )}
            style={{ background: SELECTION_STRIP_BACKGROUND }}
          >
            {drag?.preview?.(draggingIds) ?? (
              <span className="tabular-nums">{labels.dragging(draggingIds.length)}</span>
            )}
          </div>
        </Portal>
      ) : null}
    </div>
  );
}
