// The colours and readout sizing every module part shares, exported so a module built in the app
// (from these components) matches the ones built here. Mixed where they're used, not on :root, so
// a preset written to any subtree's --highlight / --foreground reaches them.

/**
 * The module accent: the --highlight of the theme the module sits in, pulled toward --foreground on
 * light surfaces. A host colours its modules apart from its chrome by setting --highlight on the
 * subtree that holds them.
 */
export const MODULE_ACCENT =
  "color-mix(in oklab, var(--highlight) var(--highlight-weight, 100%), var(--foreground))"

/**
 * A module's corners: the theme's --radius, so modules round with the shell (square in the default
 * theme), capped by --module-radius-max (9px unless a theme sets it) so a very round theme doesn't
 * turn a dense module into a pill. Exported for a module built in the app, so it rounds like these.
 */
export const MODULE_RADIUS = "min(var(--radius, 0px), var(--module-radius-max, 9px))"

/** The foreground at `pct` percent: every tint inside a module is one of these. */
export const moduleFg = (pct: number) => `color-mix(in oklab, var(--foreground) ${pct}%, transparent)`

/**
 * A `Param` readout that fits its cell (the design's compact readout): smaller mono, tighter
 * padding, and the edit field never wider than the cell. Pass as `className`.
 */
export const MODULE_COMPACT_PARAM =
  "max-w-full [&_[data-slot=param-display]]:px-0.5 [&_[data-slot=param-display]]:text-[11px] [&_input]:w-full [&_input]:min-w-0 [&_input]:text-center"

/**
 * How strongly a note or a hit is drawn for its velocity (1 … 127, clamped): the foreground's share,
 * 30 … 90 %, over the background. The drum sequencer's cells and the loop views read the same.
 */
export const velocityShade = (vel: number): number => Math.round(30 + (Math.max(0, Math.min(127, vel)) / 127) * 60)
