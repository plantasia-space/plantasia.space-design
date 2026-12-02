'use client'

import * as React from 'react'
import { Check, Clock, X } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './accordion'
import { cn } from './utils'

export type ReadinessStatus = 'complete' | 'incomplete' | 'pending'

/** One thing a release needs: its name and where it stands. */
export interface ReadinessItem {
  key: string
  label: string
  status: ReadinessStatus
  /** Counted in the "n/m" and the bar. Default true; an optional check is drawn but not counted. */
  required?: boolean
  /** A longer line on what the check means or how to meet it: the cell's tooltip. */
  description?: string
}

/** A line under the grid: what to do about a missing check, or what the release will leave out. */
export interface ReadinessNote {
  key: string
  text: string
  /** The particulars, one per line, as a list under the text (the knobs still to map). */
  items?: readonly string[]
  /** A closing line after the list (another way to meet the check). */
  footnote?: string
}

export interface ReadinessChecklistProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  /** The header's name: "Audio Readiness", "Release readiness". */
  title: React.ReactNode
  items: readonly ReadinessItem[]
  /** The word after the count: "6/8 Complete". */
  completeLabel?: string
  /**
   * Lines under the grid while it is open: how to meet what is missing, and anything else the
   * release should know. Drawn one way, so every note reads at one size and one spacing.
   */
  notes?: readonly ReadinessNote[]
  /**
   * `grid` (default): compact cells side by side, for a wide form. `list`: one row per check with
   * its whole name, for a narrow panel where the cells would cut the names short.
   */
  layout?: 'grid' | 'list'
  /** One action under the notes, while open: a way to fix what is missing (a "Fix with …" button). */
  action?: React.ReactNode
}

const STATUS_ICON: Record<ReadinessStatus, React.ReactNode> = {
  complete: <Check className="h-4 w-4 text-green-600" />,
  pending: <Clock className="h-4 w-4 text-yellow-600 animate-pulse" />,
  incomplete: <X className="h-4 w-4 text-red-500" />,
}

const SECTION = 'readiness-checklist'

/**
 * What a release still needs, as a checklist: a header with the count of required checks done and
 * a bar, over the named checks (a compact grid, or one row each), each ticked, crossed or waiting. It opens while
 * something required is missing and folds away once all is done; the person can open or fold it
 * either way. Purely presentational: the host evaluates the checks and names them.
 */
export function ReadinessChecklist({ title, items, completeLabel = 'Complete', notes, layout = 'grid', action, className, ...props }: ReadinessChecklistProps) {
  const required = items.filter((item) => item.required !== false)
  const done = required.filter((item) => item.status === 'complete').length
  const total = required.length
  const allDone = done === total && !required.some((item) => item.status === 'pending')

  // Open while something is missing or there is a note to read; folded once there is neither.
  const hasNotes = !!notes && notes.length > 0
  const quiet = allDone && !hasNotes
  const [open, setOpen] = React.useState(quiet ? '' : SECTION)
  React.useEffect(() => setOpen(quiet ? '' : SECTION), [quiet])

  return (
    <div data-slot="readiness-checklist" data-complete={allDone || undefined} className={cn('space-y-2', className)} {...props}>
      <Accordion type="single" collapsible value={open} onValueChange={(value) => setOpen(value || '')} className="w-full">
        <AccordionItem value={SECTION} className="border-0">
          <AccordionTrigger className="px-3 py-2">
            <div className="flex items-center justify-between w-full">
              <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{title}</span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-600 dark:text-gray-400">
                  {done}/{total} {completeLabel}
                </span>
                <div className="w-20 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={cn('h-1.5 rounded-full transition-all duration-300', allDone ? 'bg-green-600' : 'bg-blue-600')}
                    style={{ width: `${total ? (done / total) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-3 pb-3">
            <div role="list" data-layout={layout} className={layout === 'list' ? 'flex flex-col gap-1' : 'grid grid-cols-2 md:grid-cols-4 gap-1.5'}>
              {items.map((item) => (
                <div
                  role="listitem"
                  key={item.key}
                  data-slot="readiness-checklist-item"
                  data-status={item.status}
                  title={item.description}
                  className={cn(
                    'flex items-center gap-2 rounded-md border px-2 py-1 min-w-0 text-[11px] md:text-xs',
                    item.status === 'complete' &&
                      'bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800 text-green-800 dark:text-green-200',
                    item.status === 'pending' &&
                      'bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800 text-yellow-800 dark:text-yellow-200',
                    item.status === 'incomplete' &&
                      'bg-gray-50 dark:bg-gray-800/60 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300',
                  )}
                >
                  <span className="shrink-0">{STATUS_ICON[item.status]}</span>
                  <span className={layout === 'list' ? 'min-w-0 break-words' : 'truncate'}>{item.label}</span>
                </div>
              ))}
            </div>
            {hasNotes && (
              <div data-slot="readiness-checklist-notes" aria-live="polite" className="mt-3 space-y-2 text-xs text-muted-foreground">
                {notes!.map((note) => (
                  <div key={note.key} className="space-y-1">
                    <p>{note.text}</p>
                    {note.items && note.items.length > 0 && (
                      <ul className="list-disc space-y-0.5 pl-4">
                        {note.items.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    )}
                    {note.footnote && <p>{note.footnote}</p>}
                  </div>
                ))}
              </div>
            )}
            {action && <div data-slot="readiness-checklist-action" className="mt-3">{action}</div>}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}
