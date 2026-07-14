/**
 * Shared navigation breakpoint — the SINGLE source of truth for "mobile vs desktop" across the
 * Plantasia apps, so plantasia.space-root and entangled-worlds flip their nav / inspector layout at
 * the SAME width instead of each hard-coding their own number.
 *
 * This module is deliberately FRAMEWORK-AGNOSTIC: no React, no "use client" banner (it is built as a
 * separate tsup entry → `plantasia.space-design/breakpoints`). That matters because root reads these
 * values from Server Components and stores; importing them from the React barrel (which carries
 * "use client") would turn the value into a client reference and break server-side reads.
 *
 * The React hooks that consume these (`useViewportBelow` / `useIsMobileNav`) live in
 * `react/use-viewport.ts` and are exported from `plantasia.space-design/react`.
 */
export const NAV_BREAKPOINT = 1268 // px — at/above this width layouts use the desktop sidebar
export const NAV_BREAKPOINT_PX = `${NAV_BREAKPOINT}px`
/** Matches viewport widths in the mobile range (< NAV_BREAKPOINT). */
export const NAV_MOBILE_MEDIA_QUERY = `(max-width: ${NAV_BREAKPOINT - 1}px)`
