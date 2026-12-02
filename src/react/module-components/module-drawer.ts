// The drawer a chain of modules sits in: one height for every module, the stops a person sizes it
// to, and the chain's padding around the modules. Every Studio that draws modules in a
// `BottomDock` reads these, so a sound drawer and a visual one size the same way.

/** The narrowest a module is; wider when its controls need it. */
export const MODULE_MIN_WIDTH = 240
/** The drawer heights: Compact (header and controls), Medium (small screen), Full (default). */
export const DRAWER_STOPS = { compact: 240, medium: 328, full: 368 } as const
/** A module's height range in the drawer; every module in it shares one height. */
export const DRAWER_MIN_HEIGHT = 240
export const DRAWER_MAX_HEIGHT = 400

/** `ModuleChain`'s vertical padding: 8 px above and below the modules (its `py-2`). */
export const CHAIN_INSET = 16

/** The dock's body size for a module height: the module plus the chain's padding. */
export const dockSizeFor = (moduleHeight: number) => moduleHeight + CHAIN_INSET
export const DOCK_MIN_SIZE = dockSizeFor(DRAWER_MIN_HEIGHT)
export const DOCK_MAX_SIZE = dockSizeFor(DRAWER_MAX_HEIGHT)
/** The dock sizes of the drawer stops, Compact to Full (a `BottomDock`'s `stops`). */
export const DOCK_STOPS: readonly number[] = Object.freeze(Object.values(DRAWER_STOPS).map(dockSizeFor))
/** A drawer opens at Compact, until the person sizes it. */
export const DEFAULT_DOCK_SIZE = DOCK_MIN_SIZE
