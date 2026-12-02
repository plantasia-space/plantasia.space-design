// The four clock hooks — bind the headless `entangled-worlds-orbiters-shared/clock*`
// time core to React. Each is its own module so a consumer can deep-import just one
// (e.g. `plantasia.space-design/react/timeline/hooks/use-transport`).
export { useTransport } from './use-transport'
export type { TransportState, TransportController, UseTransportOptions } from './use-transport'

export { useBeat } from './use-beat'
export type { BeatReading } from './use-beat'

export { useMusicalPosition } from './use-musical-position'

export { useQuantizedLaunch } from './use-quantized-launch'
export type { QuantizedLaunchState, QuantizedLaunchController } from './use-quantized-launch'

// Gesture primitive — converts a pointer drag to seconds via the viewport and reports
// cumulative deltas, so components can emit move/trim/loop/marquee INTENT (ADR-003).
export { useTimelineDrag } from './use-timeline-drag'
export type { TimelineDragState, UseTimelineDragOptions, TimelineDragHandle } from './use-timeline-drag'

// Block move/trim/select controller — the shared gesture wiring behind Clip/AudioClip
// (and any custom block); also usable directly for a bespoke block component.
export { useBlockGesture } from './use-block-gesture'
export type { BlockGeometry, BlockDuplicateInfo, UseBlockGestureOptions, BlockGesture } from './use-block-gesture'

// Vertical drag-to-reorder for a stack of lanes — the y-axis sibling of useBlockGesture.
export { useTrackReorder } from './use-track-reorder'
export type { TrackReorderRowProps, UseTrackReorderOptions, TrackReorderHandle } from './use-track-reorder'

// Wheel zoom (centered, app re-anchors) + shift-wheel pan, emitted as intent.
export { useTimelineWheel } from './use-timeline-wheel'
export type { UseTimelineWheelOptions } from './use-timeline-wheel'
