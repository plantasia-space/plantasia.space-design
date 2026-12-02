"use client"

import * as React from "react"

/**
 * The selection a selectable ModuleChain shares with the ModulePanels inside it (at any depth, so
 * a rack that lays its modules out in one row of its own still selects them one by one).
 */
export type ModuleChainSelectionApi = {
  /** Whether the module is selected. */
  has: (id: string) => boolean
  /** A press on the module (capture phase, before its own controls see it). */
  press: (id: string, event: React.PointerEvent) => void
  /** Focus coming into the module from the keyboard. */
  focusIn: (id: string) => void
  /** ← / → on the module's header: select the neighbour. True when it moved. */
  step: (id: string, dir: -1 | 1) => boolean
  /** Whether the chain has the module folded (for a module whose host keeps no fold of its own). */
  folded: (id: string) => boolean
  /** Fold the module to its column, or open it (a double-click on its header, Enter / Space). */
  toggleFold: (id: string) => void
}

export const ModuleChainSelectionContext = React.createContext<ModuleChainSelectionApi | null>(null)

/** Where a press counts as "on the module itself", not on one of its controls. */
export const MODULE_HEAD = '[data-slot="module-panel-header"], [data-slot="module-panel"][data-folded]'

/**
 * The selection after a press on `id`. Plain: that module alone. Additive (Shift): the module joins
 * the selection, or leaves it. The last id is the one the keyboard is on, so an added module goes
 * last and, when the last one leaves, the one before it takes over.
 */
export function nextSelection(was: readonly string[], id: string, additive: boolean): string[] {
  if (!additive) return was.length === 1 && was[0] === id ? (was as string[]) : [id]
  return was.includes(id) ? was.filter((x) => x !== id) : [...was, id]
}
