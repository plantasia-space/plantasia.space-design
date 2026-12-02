// An entangled world's pictures as files: each section's figure and its QR drawn apart (or
// together, in the released layout), plus the names they upload under and how to find them
// again in a world's `images` map.
//
// Browser only (canvas, Image). Its own entry, `plantasia.space-design/dna-pictures`, so the
// figure generators in `plantasia.space-design/dna` stay free of the DOM, and the QR package
// loads only when a QR is drawn.

export {
  SECTION_PICTURE_LAYOUT,
  composeSectionPicture,
  canvasToPngBlob,
  loadImage,
  type SectionPictureLayout,
} from './compose';

export { renderSectionQr } from './qr';

export { PLANTASIA_LOGO_SVG, tintedLogoSvg } from './logo';

export {
  WORLD_PICTURE_PARTS,
  WORLD_SECTION_PICTURE_VARIANT,
  WORLD_CAPTURE_UPLOAD,
  worldSectionPictureSlug,
  worldSectionPageUrl,
  worldPicturesFromImages,
  type WorldPicturePart,
  type WorldImageEntry,
  type WorldImagesMap,
  type WorldPictures,
} from './slugs';
