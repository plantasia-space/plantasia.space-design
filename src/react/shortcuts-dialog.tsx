"use client"

import * as React from "react"
import { Search } from "lucide-react"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./dialog"
import { Input } from "./input"
import { ShortcutKeys } from "./shortcut-keys"
import { cn } from "./utils"

/** One action as the dialog lists it: what it does, and its keys, each as the parts to press. */
export interface ShortcutsDialogItem {
  id: string
  label: string
  /** One entry per key that does this, each the keys to press together: `[["⌘", "Z"], ["⌃", "Y"]]`. */
  keys: string[][]
}

export interface ShortcutsDialogSection {
  id: string
  label: string
  items: ShortcutsDialogItem[]
}

export interface ShortcutsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  description?: React.ReactNode
  /** Beside the title, at the right ("? opens this · ⌘K every command"). */
  aside?: React.ReactNode
  sections: ShortcutsDialogSection[]
  /** The search field's label and placeholder. */
  searchLabel: string
  /** Shown when nothing matches the search. */
  emptyLabel: (query: string) => React.ReactNode
  /** Shown beside an action that has no key. */
  noKeyLabel: string
  /** Something under the list (e.g. where to change the keys). */
  footer?: React.ReactNode
  /** Where the dialog is portalled (a fullscreen element, a themed scope). */
  container?: HTMLElement | null
  className?: string
}

/**
 * The keyboard shortcuts of an app, to look up: its sections and actions with their keys, and a
 * search over what they do and which keys they are. The app hands in the list, already in the words
 * and key symbols its people read; the dialog only shows and filters it.
 */
export function ShortcutsDialog({
  open,
  onOpenChange,
  title,
  description,
  aside,
  sections,
  searchLabel,
  emptyLabel,
  noKeyLabel,
  footer,
  container,
  className,
}: ShortcutsDialogProps) {
  const [query, setQuery] = React.useState("")
  // A fresh search each time it opens (not as it closes, which would redraw it while it fades out).
  React.useEffect(() => {
    if (open) setQuery("")
  }, [open])

  const needle = query.trim().toLowerCase()
  const visible = sections
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) =>
          !needle ||
          `${item.label} ${section.label} ${item.keys.map((parts) => `${parts.join(" ")} ${parts.join("")}`).join(" ")}`
            .toLowerCase()
            .includes(needle)
      ),
    }))
    .filter((section) => section.items.length > 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-slot="shortcuts-dialog"
        container={container}
        {...(description ? {} : { "aria-describedby": undefined })}
        className={cn(
          "max-h-[85vh] max-w-4xl",
          footer ? "grid-rows-[auto_auto_minmax(0,1fr)_auto]" : "grid-rows-[auto_auto_minmax(0,1fr)]",
          className
        )}
      >
        <DialogHeader className="flex-row flex-wrap items-baseline justify-between gap-x-6 gap-y-1 pr-8 text-left">
          <div className="space-y-1">
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </div>
          {aside ? <div className="text-sm text-muted-foreground">{aside}</div> : null}
        </DialogHeader>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchLabel}
            aria-label={searchLabel}
            className="pl-9"
          />
        </div>
        {/* The sections side by side (one column each, as many as fit), the rows under them. */}
        <div className="-mx-2 grid min-h-0 grid-cols-1 content-start gap-x-10 overflow-y-auto px-2 sm:grid-cols-2 lg:grid-cols-3">
          {visible.length === 0 ? (
            <p className="col-span-full py-6 text-center text-sm text-muted-foreground">{emptyLabel(query.trim())}</p>
          ) : (
            visible.map((section) => (
              <section key={section.id} aria-label={section.label} className="py-2">
                {sections.length > 1 ? (
                  <h3 className="m-0 pb-1 text-xs font-medium tracking-wide text-muted-foreground">{section.label}</h3>
                ) : null}
                <ul className="m-0 list-none p-0">
                  {section.items.map((item) => (
                    <li
                      key={item.id}
                      data-slot="shortcuts-dialog-item"
                      className="flex items-center justify-between gap-4 py-1.5 text-sm"
                    >
                      <span className="min-w-0">{item.label}</span>
                      <span className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                        {item.keys.length === 0 ? (
                          <span className="text-xs text-muted-foreground">{noKeyLabel}</span>
                        ) : (
                          item.keys.map((parts, i) => (
                            <ShortcutKeys key={`${parts.join("+")}-${i}`} parts={parts} />
                          ))
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
        {footer ? <div className="text-xs text-muted-foreground">{footer}</div> : null}
      </DialogContent>
    </Dialog>
  )
}
