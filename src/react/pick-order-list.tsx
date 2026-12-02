'use client'

import * as React from 'react'
import { GripVertical } from 'lucide-react'
import { Checkbox } from './checkbox'
import { cn } from './utils'

/** One row: what it is, what it says on the right, and why it can't be picked when it can't. */
export interface PickOrderItem {
  id: string
  label: React.ReactNode
  /** On the row's right: a length, a count. */
  meta?: React.ReactNode
  /** A short line beside the meta: why the row can't be picked, what it leaves out. */
  note?: React.ReactNode
  /** Can't be picked (it stays in the order and can still be moved). */
  disabled?: boolean
}

export interface PickOrderListLabels {
  /** The handle's name, for a row: "Move Flora". */
  move: (label: string) => string
  /** Said after a move: "Flora, 3 of 7". */
  moved: (label: string, position: number, total: number) => string
}

export interface PickOrderListProps extends Omit<React.ComponentProps<'ol'>, 'onChange'> {
  /** Every row, in the order they are now. */
  items: readonly PickOrderItem[]
  /** The ids picked. A disabled row is never in it. */
  picked: readonly string[]
  onPickedChange: (picked: string[]) => void
  /** The ids of every row in their new order. */
  onOrderChange: (order: string[]) => void
  labels?: Partial<PickOrderListLabels>
}

const DEFAULT_LABELS: PickOrderListLabels = {
  move: (label) => `Move ${label}`,
  moved: (label, position, total) => `${label}, ${position} of ${total}`,
}

const textOf = (node: React.ReactNode): string =>
  typeof node === 'string' || typeof node === 'number' ? String(node) : ''

/** The ids with the one at `from` put at `to`. */
export function moveId(ids: readonly string[], from: number, to: number): string[] {
  const next = ids.slice()
  const [id] = next.splice(from, 1)
  next.splice(Math.max(0, Math.min(to, next.length)), 0, id)
  return next
}

/**
 * Rows to pick and put in order: a checkbox to pick each one and a handle to drag it to its
 * place. The handle also moves its row with the arrow keys (up and down), so the order never
 * needs a pointer. A disabled row can't be picked but can still be moved. Controlled: the host
 * keeps the order and the pick.
 */
export function PickOrderList({ items, picked, onPickedChange, onOrderChange, labels, className, ...props }: PickOrderListProps) {
  const l = { ...DEFAULT_LABELS, ...labels }
  const ids = items.map((item) => item.id)
  const rows = React.useRef(new Map<string, HTMLLIElement>())
  const handles = React.useRef(new Map<string, HTMLButtonElement>())
  const [dragging, setDragging] = React.useState<string | null>(null)
  const [said, setSaid] = React.useState('')
  // The order as the drag sees it: the host's answer may come a render later than the next move.
  const live = React.useRef(ids)
  live.current = ids

  const pick = (id: string, on: boolean) => {
    const set = new Set(picked)
    if (on) set.add(id)
    else set.delete(id)
    // Picked ids follow the rows' order, so a host can read the pick as the order to use.
    onPickedChange(ids.filter((x) => set.has(x)))
  }

  const announce = (id: string, order: readonly string[]) => {
    const item = items.find((i) => i.id === id)
    setSaid(l.moved(textOf(item?.label) || id, order.indexOf(id) + 1, order.length))
  }

  const moveTo = (id: string, to: number) => {
    const from = live.current.indexOf(id)
    if (from < 0 || to === from || to < 0 || to >= live.current.length) return
    const next = moveId(live.current, from, to)
    live.current = next
    onOrderChange(next)
    return next
  }

  const onKeyDown = (id: string) => (event: React.KeyboardEvent) => {
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
    if (!step) return
    event.preventDefault()
    const next = moveTo(id, live.current.indexOf(id) + step)
    if (next) {
      announce(id, next)
      // The handle keeps the focus as its row moves.
      requestAnimationFrame(() => handles.current.get(id)?.focus())
    }
  }

  /**
   * A drag: from the press on, the window follows the pointer (the row moves in the list as it
   * goes, which would drop a capture held by its handle). The place is worked out from where the
   * rows stood when the drag began, so a fast move lands as a slow one would.
   */
  const onPointerDown = (id: string) => (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    const start = live.current.slice()
    const from = start.indexOf(id)
    const mids = start.map((other) => {
      const rect = rows.current.get(other)?.getBoundingClientRect()
      return rect ? rect.top + rect.height / 2 : 0
    })
    setDragging(id)
    const move = (e: PointerEvent) => {
      // The rows above the pointer, the dragged one left out, is its new place.
      const to = mids.filter((mid, i) => i !== from && mid < e.clientY).length
      if (live.current.indexOf(id) !== to) {
        const next = moveId(start, from, to)
        live.current = next
        onOrderChange(next)
      }
    }
    const end = (e: PointerEvent) => {
      if (e.type === 'pointerup') move(e)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      setDragging(null)
      announce(id, live.current)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  return (
    <>
      <ol data-slot="pick-order-list" className={cn('m-0 list-none p-0', className)} {...props}>
        {items.map((item) => {
          const text = textOf(item.label) || item.id
          const on = !item.disabled && picked.includes(item.id)
          return (
            <li
              key={item.id}
              ref={(el) => { if (el) rows.current.set(item.id, el); else rows.current.delete(item.id) }}
              data-slot="pick-order-list-item"
              data-dragging={dragging === item.id || undefined}
              data-disabled={item.disabled || undefined}
              className={cn(
                'flex items-center gap-2.5 border-t border-border py-1.5 text-sm first:border-t-0',
                dragging === item.id && 'bg-accent/60',
              )}
            >
              <button
                type="button"
                ref={(el) => { if (el) handles.current.set(item.id, el); else handles.current.delete(item.id) }}
                data-slot="pick-order-list-handle"
                // A drag here moves the row, never a bottom sheet the list sits in.
                data-vaul-no-drag=""
                aria-label={l.move(text)}
                title={l.move(text)}
                className="flex cursor-grab touch-none items-center text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground focus-visible:ring-[3px] focus-visible:ring-highlight/50 active:cursor-grabbing"
                onKeyDown={onKeyDown(item.id)}
                onPointerDown={onPointerDown(item.id)}
              >
                <GripVertical className="size-4" aria-hidden />
              </button>
              <label className={cn('flex min-w-0 flex-1 items-center gap-2.5', item.disabled ? 'opacity-50' : 'cursor-pointer')}>
                <Checkbox
                  checked={on}
                  disabled={item.disabled}
                  onCheckedChange={(value) => pick(item.id, value === true)}
                />
                {/* The note sits under the name: beside it, a narrow panel would cut the name short. */}
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{item.label}</span>
                  {item.note && <span data-slot="pick-order-list-note" className="text-xs" style={{ color: 'var(--warning)' }}>{item.note}</span>}
                </span>
              </label>
              {item.meta !== undefined && <span className="shrink-0 tabular-nums text-muted-foreground">{item.meta}</span>}
            </li>
          )
        })}
      </ol>
      <span className="sr-only" aria-live="polite">{said}</span>
    </>
  )
}
