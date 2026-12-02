// How a world's pictures are named on upload and found again in its `images` map.
//
// Per DNA section a world keeps up to three files, each its own upload with a stable slug
// `<worldId>-<part>-<section>` (variant `adaptive`), which the backend stores under the key
// `adaptive-<worldId>-<part>-<section>`:
//   - `dna`     the figure. Worlds released before the parts were saved apart hold the figure
//               with its QR baked into a footer under this same key.
//   - `qr`      the QR linking to the section's page.
//   - `picture` the optional section picture.
// The square capture of the 3D world is the world's cover: variant `square`, slug `cover`,
// key `square-cover`.

import { DNA_FIGURE_SECTIONS, type DnaFigureSection } from '../dna/release';

export const WORLD_PICTURE_PARTS = ['dna', 'qr', 'picture'] as const;
export type WorldPicturePart = (typeof WORLD_PICTURE_PARTS)[number];

export const WORLD_SECTION_PICTURE_VARIANT = 'adaptive';

/** The world capture's upload: it becomes the world's cover. */
export const WORLD_CAPTURE_UPLOAD = Object.freeze({ variant: 'square', slug: 'cover', key: 'square-cover' });

export function worldSectionPictureSlug(worldId: string, part: WorldPicturePart, section: DnaFigureSection): string {
  return `${worldId}-${part}-${section}`;
}

/** The page a section's QR links to. */
export function worldSectionPageUrl(origin: string, worldId: string, section: DnaFigureSection): string {
  return `${origin.replace(/\/$/, '')}/entangled-world/${encodeURIComponent(worldId)}/dna-${section}`;
}

/** One stored picture, as the images map holds it: storage keys or URLs per size. */
export type WorldImageEntry = {
  original?: string | null;
  mid?: string | null;
  small?: string | null;
  /** On `square-cover` only: set by the backend when it is the world's saved capture. */
  worldCapture?: boolean;
};
export type WorldImagesMap = Record<string, WorldImageEntry | null | undefined>;

export type WorldPictures = {
  /** Per section, the figure (for an older world: the figure with its QR baked in). */
  figures: Partial<Record<DnaFigureSection, WorldImageEntry>>;
  qrs: Partial<Record<DnaFigureSection, WorldImageEntry>>;
  pictures: Partial<Record<DnaFigureSection, WorldImageEntry>>;
  /**
   * The square world capture, when the world has one. An unmarked `square-cover` (an older world's
   * leftover) is not a capture.
   */
  capture: WorldImageEntry | null;
};

// Every `-<part>-<section>` in a key, followed by its end or a dash: older keys could carry a
// suffix after the section, and the readers always found them by `-dna-<section>`. The LAST one
// names the picture, so a legacy name-based key whose world name holds a pair (a world called
// "QR World" → `adaptive-qr-world-dna-fauna`) still reads as the part its own suffix names, as
// the backend reads it.
const PART_KEY = new RegExp(
  `-(${WORLD_PICTURE_PARTS.join('|')})-(${DNA_FIGURE_SECTIONS.join('|')})(?=-|$)`,
  'gi',
);

function partOfKey(key: string): { part: WorldPicturePart; section: DnaFigureSection; exact: boolean } | null {
  const matches = [...key.matchAll(PART_KEY)];
  const last = matches[matches.length - 1];
  if (!last || last.index === undefined) return null;
  return {
    part: last[1].toLowerCase() as WorldPicturePart,
    section: last[2].toLowerCase() as DnaFigureSection,
    exact: last.index + last[0].length === key.length,
  };
}

/** A world's pictures sorted out of its (or its release's) `images` map. */
export function worldPicturesFromImages(images: WorldImagesMap | null | undefined): WorldPictures {
  const out: WorldPictures = { figures: {}, qrs: {}, pictures: {}, capture: null };
  const byPart = { dna: out.figures, qr: out.qrs, picture: out.pictures } as const;
  const suffixed: Array<[WorldPicturePart, DnaFigureSection, WorldImageEntry]> = [];
  for (const [key, entry] of Object.entries(images ?? {})) {
    if (!entry) continue;
    if (key === WORLD_CAPTURE_UPLOAD.key) {
      if (entry.worldCapture === true) out.capture = entry;
      continue;
    }
    const found = partOfKey(key);
    if (!found) continue;
    if (!found.exact) {
      suffixed.push([found.part, found.section, entry]);
      continue;
    }
    const target = byPart[found.part];
    if (!target[found.section]) target[found.section] = entry;
  }
  // An exact `-<part>-<section>` key is the current picture; an older suffixed one only stands in
  // when the section has nothing else.
  for (const [part, section, entry] of suffixed) {
    const target = byPart[part];
    if (!target[section]) target[section] = entry;
  }
  return out;
}
