// The kingdoms a generated name or picture is drawn from, as plain values: no React, so a
// headless model (a Studio's session, a tool's schema) reads the list without the components.
// `KINGDOMS` in `kingdom-selector` pairs each with its glyph.

/** The kingdoms a generated name or picture is drawn from. */
export type Kingdom = 'plantae' | 'fungi' | 'animalia'

/** Plants, fungi, animals: the one list, in its order. */
export const KINGDOM_VALUES: readonly Kingdom[] = Object.freeze(['plantae', 'fungi', 'animalia'])
