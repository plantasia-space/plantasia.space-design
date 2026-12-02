// Composable timeline components — each is its own module, so a consumer can import
// just the pieces it assembles (import-what-you-use). They share one coordinate system
// via <TimelineViewport>; pure presentation, driven by props + the clock hooks.
export {
  TimelineViewport,
  useTimelineViewport,
  useResolvedViewport,
  useOptionalViewport,
  makeTimelineViewport,
  TIMELINE_MIN_SPAN_PX,
} from './timeline-viewport'
export type { TimelineViewportProps } from './timeline-viewport'

export { TransportBar } from './transport-bar'
export type { TransportBarProps } from './transport-bar'

export { TimeReadout } from './time-readout'
export type { TimeReadoutProps } from './time-readout'

export { MusicalReadout } from './musical-readout'
export type { MusicalReadoutProps } from './musical-readout'

export { Playhead } from './playhead'
export type { PlayheadProps } from './playhead'

export { DownbeatMarker } from './downbeat-marker'
export type { DownbeatMarkerProps } from './downbeat-marker'

export { TimelineRuler } from './timeline-ruler'
export type { TimelineRulerProps } from './timeline-ruler'

export { MusicalRuler } from './musical-ruler'
export type { MusicalRulerProps } from './musical-ruler'

export { TimelineGrid } from './timeline-grid'
export type { TimelineGridProps } from './timeline-grid'

export { TrackRow, TIMELINE_GUTTER } from './track-row'
export type { TrackRowProps } from './track-row'

export { LaneToggleButton } from './lane-toggle'
export type { LaneToggle } from './lane-toggle'

export { TrackGroup } from './track-group'
export type { TrackGroupProps } from './track-group'

export { Clip } from './clip'
export type { ClipProps, ClipMoveIntent } from './clip'

export { Waveform } from './waveform'
export type { WaveformProps } from './waveform'

export { AudioClip } from './audio-clip'
export type { AudioClipProps, AudioClipSpec } from './audio-clip'

export { ZoomControl } from './zoom-control'
export type { ZoomControlProps } from './zoom-control'

export { ZoomBar } from './zoom-bar'
export type { ZoomBarProps } from './zoom-bar'

export { LoopRegion } from './loop-region'
export type { LoopRegionProps } from './loop-region'

export { Segment } from './segment'
export type { SegmentProps, SegmentMoveIntent } from './segment'

export { SlipClip } from './slip-clip'
export type { SlipClipProps } from './slip-clip'

export { TimelineMarquee } from './timeline-marquee'
export type { TimelineMarqueeProps } from './timeline-marquee'

export { QuantizeSelect } from './quantize-select'
export type { QuantizeSelectProps } from './quantize-select'

export { QuantizeMenu } from './quantize-menu'
export type { QuantizeMenuProps } from './quantize-menu'

export { PianoRoll } from './piano-roll'
export { SurfaceCaption, SurfaceTitle, SurfaceTitleRow, surfaceCaptionNode, surfaceTitleGroup } from './surface-title'
export type { SurfaceTitleProps, SurfaceTitleRowProps, SurfaceOption, SurfacePick } from './surface-title'
export { FoldRow, pickFold, foldStates, splitRoom } from './fold-row'
export type { FoldRowProps, FoldGroup, FoldState } from './fold-row'
export type { PianoRollProps, PianoRollTab, PianoRollMode, PianoRollSource } from './piano-roll'

export {
  AutomationLane,
  AutomationShapeMenu,
  EMPTY_AUTOMATION_LANE,
  insertLaneShape,
  laneCycle,
  laneValueAt,
  shapeRange,
} from './automation-lane'
export type { AutomationLaneProps, AutomationLaneValue, AutomationControl, AutomationShapeMenuProps } from './automation-lane'
