// ─────────────────────────────────────────────────────────────────────────────
// reorder — the pure index/geometry math behind useTrackReorder (drag-to-reorder).
// Kept framework-free and side-effect-free so it's unit-testable on its own and a
// consumer can reuse the commit helper. The hook wires these to pointer events; the
// app commits the new order (ADR-003).
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The lane index a drag of `deltaY` px (started on lane `from`) would drop to, snapped
 * to whole-lane steps and clamped to `[0, count-1]`. A non-positive `rowHeight` yields
 * no movement (returns `from`, clamped).
 */
export function reorderTargetIndex(from: number, deltaY: number, rowHeight: number, count: number): number {
  const steps = rowHeight > 0 ? Math.round(deltaY / rowHeight) : 0
  return Math.max(0, Math.min(count - 1, from + steps))
}

/**
 * The vertical px a NON-dragged lane at `index` shifts by to open the gap for a drag
 * moving lane `from` → `to`: lanes between part by one `rowHeight` (up when the drag
 * goes down, down when it goes up); every other lane (and the dragged lane itself)
 * stays at 0.
 */
export function reorderShift(index: number, from: number, to: number, rowHeight: number): number {
  if (index === from) return 0
  if (to > from && index > from && index <= to) return -rowHeight
  if (to < from && index < from && index >= to) return rowHeight
  return 0
}

/**
 * Commit a reorder: return a new array with the item at `from` moved to `to`. Out-of-range
 * indices are clamped, so a no-op (`from === to`) returns an equal-order copy. This is the
 * one-liner the app runs in its `onReorder` handler.
 */
export function moveItem<T>(arr: readonly T[], from: number, to: number): T[] {
  const next = arr.slice()
  const len = next.length
  const f = Math.max(0, Math.min(len - 1, from))
  const [moved] = next.splice(f, 1)
  const t = Math.max(0, Math.min(next.length, to))
  next.splice(t, 0, moved)
  return next
}
