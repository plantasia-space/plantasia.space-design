"use client"

import * as React from "react"

import { cn } from "./utils"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./tabs"

/**
 * InspectorPanel — the docked inspector-rail shell ported from the EW studio `inspectorRail.js`.
 * A scrollable side panel with a sticky tab strip and a body mount. The tab SET is injected by
 * the consumer (EW supplies scene/element; orbiters supplies its own) — the shell owns only the
 * chrome (docked surface, sticky header, scroll, active-tab state via the library Tabs).
 *
 * Provide tabs via the `tabs` prop and the matching content as `InspectorPanelContent` children
 * (keyed by the same `value`). Controlled (`value`/`onValueChange`) or uncontrolled
 * (`defaultValue`).
 */
export interface InspectorTab {
  value: string
  label: React.ReactNode
}

export interface InspectorPanelProps {
  tabs: InspectorTab[]
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Optional title shown above the tab strip. */
  title?: React.ReactNode
  /** Hide the panel without unmounting (mirrors the rail's show/hide). */
  hidden?: boolean
  children?: React.ReactNode
  className?: string
}

export function InspectorPanel({
  tabs,
  value,
  defaultValue,
  onValueChange,
  title,
  hidden = false,
  children,
  className,
}: InspectorPanelProps) {
  return (
    <aside
      data-slot="inspector-panel"
      data-hidden={hidden || undefined}
      className={cn(
        "bg-card text-card-foreground flex max-h-full w-72 flex-col overflow-hidden rounded-xl border shadow-sm data-[hidden]:hidden",
        className
      )}
    >
      <Tabs
        value={value}
        defaultValue={defaultValue ?? tabs[0]?.value}
        onValueChange={onValueChange}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        <div
          data-slot="inspector-panel-header"
          className="bg-card sticky top-0 z-10 flex flex-col gap-2 border-b px-3 py-2"
        >
          {title != null && (
            <div data-slot="inspector-panel-title" className="text-xs font-semibold leading-none">
              {title}
            </div>
          )}
          <TabsList className="w-full">
            {tabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="flex-1">
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <div data-slot="inspector-panel-body" className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
          {children}
        </div>
      </Tabs>
    </aside>
  )
}

/** Content slot for one inspector tab; `value` must match a tab's `value`. */
export function InspectorPanelContent({
  value,
  className,
  children,
}: {
  value: string
  className?: string
  children?: React.ReactNode
}) {
  return (
    <TabsContent value={value} className={cn("mt-0 flex flex-col", className)}>
      {children}
    </TabsContent>
  )
}
