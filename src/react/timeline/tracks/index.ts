// Per-track-type components — each its own module so a consumer imports ONLY
// the kinds it uses (importing CurveTrack must never pull VideoTrack). All build on the
// generic ClipTrack / TrackRow substrate and share the timeline viewport.
export { ClipTrack } from './clip-track'
export type { ClipTrackProps } from './clip-track'

export { AudioTrack } from './audio-track'
export type { AudioTrackProps } from './audio-track'
// AudioClipSpec (the shape AudioTrack consumes) is exported from the components barrel.

export { VideoTrack } from './video-track'
export type { VideoTrackProps } from './video-track'

export { ImageTrack } from './image-track'
export type { ImageTrackProps } from './image-track'

export { ShapeTrack } from './shape-track'
export type { ShapeTrackProps } from './shape-track'

export { CurveTrack } from './curve-track'
export type { CurveTrackProps, CurveSpec } from './curve-track'
