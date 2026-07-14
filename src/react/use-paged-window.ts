/**
 * @file A sliding window over a list, paged ONE item at a time (not jumped by a whole window's
 * worth) — the one carousel model for any "more items than fit" row (e.g. preset carousels, the
 * numeric keypad's grid-tied duration presets). Sharing one hook keeps every such carousel
 * stepping identically instead of drifting between hand-rolled pagers (one stepping by the window
 * size, the other by one).
 */
import { useCallback, useState } from 'react';

/** The default "how many visible at once" for a paged preset row — shared by every consumer
 *  (KitWaveformPanel's loop-size presets, the numeric keypad's grid-tied duration presets) so
 *  there is one number to change, not two that can silently drift apart. A consumer with a
 *  genuinely different available width may still pass its own literal to `usePagedWindow`. */
export const DEFAULT_WINDOW_SIZE = 4;

export interface PagedWindow<T> {
  /** The index of the first visible item — for callers that must keep every item mounted
   *  (e.g. MIDI-learn targets) and toggle visibility themselves: hidden = `i < start || i >= start + windowSize`. */
  start: number;
  /** The items currently visible (length ≤ `windowSize`; shorter only on a partial last window). */
  visible: T[];
  /** Whether `prev()` would move the window (false at the start). */
  canPrev: boolean;
  /** Whether `next()` would move the window (false at the end). */
  canNext: boolean;
  /** Slide the window back by one item. */
  prev(): void;
  /** Slide the window forward by one item. */
  next(): void;
  /** Slide so `index` is visible (used to reveal a selection made outside the carousel). */
  reveal(index: number): void;
}

/** `windowSize` items visible at once, starting at 0; `prev`/`next` slide by exactly one item
 *  (a true sliding window, not a page jump) and clamp at the ends. */
export function usePagedWindow<T>(items: readonly T[], windowSize: number): PagedWindow<T> {
  const [start, setStart] = useState(0);
  const maxStart = Math.max(0, items.length - windowSize);
  const startClamped = Math.min(start, maxStart);
  // Stable identities (useCallback) so a consumer can safely depend on `reveal` in an effect
  // (e.g. "jump to the active selection when this opens") without re-running every render.
  const prev = useCallback(() => setStart((s) => Math.max(0, Math.min(maxStart, s) - 1)), [maxStart]);
  const next = useCallback(() => setStart((s) => Math.min(maxStart, Math.max(0, s) + 1)), [maxStart]);
  const reveal = useCallback((index: number) => setStart(Math.min(Math.max(0, index), maxStart)), [maxStart]);
  return {
    start: startClamped,
    visible: items.slice(startClamped, startClamped + windowSize),
    canPrev: startClamped > 0,
    canNext: startClamped < maxStart,
    prev,
    next,
    reveal,
  };
}
