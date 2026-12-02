// ─────────────────────────────────────────────────────────────────────────────
// plantasia.space-design/react/timeline — the composable React Studio Timeline kit.
//
// Kept OUT of the main `./react` barrel ON PURPOSE: importing this subpath pulls in the
// `entangled-worlds-orbiters-shared` clock package (an OPTIONAL peer dependency), so a
// generic design-lib consumer that only wants a Button is never forced to install it —
// and because the kit imports only the clock's headless `./clock*` subpaths, it never
// drags in `three` either (the peer-dep guard).
//
// Deep-import a single piece for the tightest bundle, e.g.
//   import { useTransport } from 'plantasia.space-design/react/timeline/hooks/use-transport'
// or take the whole kit from this barrel — bundlers tree-shake per module either way.
// ─────────────────────────────────────────────────────────────────────────────

export * from './hooks'
export * from './components'
export * from './tracks'
export * from './format'
export * from './quantize'
export * from './reorder'
export * from './peaks'
export * from './note-model'
export type {
  TimelineScale,
  TimelineViewportValue,
  TimelineRect,
  TrackKind,
  ClipSpec,
  // clock type surface (re-exported for convenience):
  LoopSec,
  PlayState,
  TransportSnapshot,
  MusicalPosition,
  MusicalProjectionSpec,
  BarBeat,
  LaunchResult,
  Keyframe,
  TimeMode,
} from './types'
