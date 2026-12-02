import type { FrameEntity } from './four-corner-card'

/**
 * How an Entangled World's cover sits in a round or square frame. World covers are portrait with
 * the subject in the upper band, so a centred crop cuts it; this keeps the same framing at any size.
 */
export const WORLD_COVER_POSITION = 'center 25%'

/**
 * Each core entity's signature frame (entity-frames.css): an audio is a square, an Orbiter a hexagon,
 * a World a circle, a collection a diamond. One table, so a cover reads the same anywhere.
 */
const ENTITY_FRAME_CLASS: Record<FrameEntity, string | null> = {
  track: 'track-square-frame',
  orbiter: 'hexagon-mask',
  world: 'user-square-frame',
  collection: 'collection-square-frame',
  clip: null,
}

/** The entity's frame class, or null for one without a signature shape. */
export const entityFrameClass = (entity: FrameEntity | null | undefined): string | null =>
  entity ? ENTITY_FRAME_CLASS[entity] : null
