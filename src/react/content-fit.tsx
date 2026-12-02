import * as React from 'react'

/**
 * How a control's label behaves when it is wider than the room it has.
 *
 * - `nowrap` (default) keeps the label on one line at its full width. Use it for short, known labels.
 * - `truncate` lets the control shrink and ends the label with an ellipsis. Use it for names, titles
 *   and anything a person typed.
 * - `wrap` lets the control shrink and breaks the label onto more lines; the control grows taller.
 *
 * A one-line control that can't shrink is what pushes its row, and every row around it, wider than
 * the screen. Pick `truncate` or `wrap` whenever the label's length is not known in advance.
 */
export type ContentFit = 'nowrap' | 'truncate' | 'wrap'

const MIN_HEIGHT: Record<string, string> = {
  sm: 'min-h-8',
  default: 'min-h-9',
  lg: 'min-h-10',
  icon: 'min-h-9',
}

/**
 * The classes that let a control shrink inside its row. `size` keeps a wrapped control at least as
 * tall as its one-line size; leave it out for controls without a fixed height (a badge).
 */
export function contentFitClass(fit: ContentFit | null | undefined, size?: string | null): string {
  if (fit === 'truncate') return 'min-w-0 max-w-full shrink'
  if (fit === 'wrap') {
    const minH = size === undefined ? '' : ` h-auto py-1 ${MIN_HEIGHT[size ?? 'default'] ?? 'min-h-9'}`
    return `min-w-0 max-w-full shrink whitespace-normal [overflow-wrap:anywhere]${minH}`
  }
  return ''
}

/**
 * How a group of controls (a segmented rail, a button group) behaves when its items don't fit.
 *
 * - `nowrap` (default) keeps one row at its full width. Use it when the items are few and known.
 * - `shrink` keeps one row but lets the group get narrower than its labels, so items with
 *   `fit="truncate"` can end in an ellipsis. Without it the group is always as wide as its labels.
 * - `wrap` lets the group shrink and moves items onto another row.
 * - `scroll` lets the group shrink and scrolls its row sideways, scrollbar hidden. Use it for tab
 *   rails on phones.
 *
 * Not a default: a rail that silently breaks into two rows, or one that scrolls where a person
 * didn't expect it, is its own bug. Choose per use when the items might not fit.
 */
export type GroupFit = 'nowrap' | 'shrink' | 'wrap' | 'scroll'

/** The classes that let a group shrink inside its row. */
export function groupFitClass(fit: GroupFit | null | undefined): string {
  if (fit === 'shrink') return 'min-w-0 max-w-full'
  if (fit === 'wrap') return 'min-w-0 max-w-full flex-wrap'
  if (fit === 'scroll') return 'min-w-0 max-w-full flex-nowrap overflow-x-auto [scrollbar-width:none]'
  return ''
}

/**
 * Wraps plain-text children in a span that can end in an ellipsis. Text placed straight into a flex
 * control can't be truncated, so `truncate` needs this; other modes return the children unchanged.
 * Consecutive text (`Delete {name}`) becomes ONE span, so it truncates as one label; text that is
 * only whitespace (the space after an icon) is dropped, since the control's gap already spaces it.
 */
export function fitChildren(children: React.ReactNode, fit: ContentFit | null | undefined): React.ReactNode {
  if (fit !== 'truncate') return children
  const out: React.ReactNode[] = []
  let text = ''
  const flush = () => {
    if (text.trim()) {
      out.push(
        <span key={`fit-label-${out.length}`} data-slot="fit-label" className="min-w-0 truncate">
          {text}
        </span>
      )
    }
    text = ''
  }
  React.Children.forEach(children, (child) => {
    if (typeof child === 'string' || typeof child === 'number') {
      text += String(child)
    } else {
      flush()
      out.push(child)
    }
  })
  flush()
  return out
}
