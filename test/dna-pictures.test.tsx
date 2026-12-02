// A world's pictures: the names each part uploads under, and reading them back out of a
// world's images map — new worlds (figure, QR and picture apart, plus the capture) and worlds
// released before, whose figure carries its QR baked in under the same key.
// The slug and logo modules, not the entry: the entry also carries the QR drawing, whose
// package loads only in a browser that draws a QR.
import { tintedLogoSvg } from '../src/dna-pictures/logo'
import {
  WORLD_CAPTURE_UPLOAD,
  worldPicturesFromImages,
  worldSectionPageUrl,
  worldSectionPictureSlug,
} from '../src/dna-pictures/slugs'

const entry = (name: string) => ({ original: `${name}.png`, mid: `${name}_mid.webp`, small: `${name}_small.webp` })

test('each part uploads under a stable slug per world and section', () => {
  expect(worldSectionPictureSlug('w1', 'dna', 'fauna')).toBe('w1-dna-fauna')
  expect(worldSectionPictureSlug('w1', 'qr', 'world')).toBe('w1-qr-world')
  expect(worldSectionPictureSlug('w1', 'picture', 'history')).toBe('w1-picture-history')
  expect(WORLD_CAPTURE_UPLOAD).toEqual({ variant: 'square', slug: 'cover', key: 'square-cover' })
})

test('a section QR links to the section page', () => {
  expect(worldSectionPageUrl('https://plantasia.space/', 'w1', 'flora')).toBe(
    'https://plantasia.space/entangled-world/w1/dna-flora',
  )
})

test('a new world reads back its figures, QRs, pictures and capture', () => {
  const pictures = worldPicturesFromImages({
    'adaptive-w1-dna-fauna': entry('figure'),
    'adaptive-w1-qr-fauna': entry('qr'),
    'adaptive-w1-picture-fauna': entry('picture'),
    'square-cover': { ...entry('capture'), worldCapture: true },
  })
  expect(pictures.figures.fauna?.original).toBe('figure.png')
  expect(pictures.qrs.fauna?.original).toBe('qr.png')
  expect(pictures.pictures.fauna?.original).toBe('picture.png')
  expect(pictures.capture?.original).toBe('capture.png')
})

test('an older world reads its baked picture as the figure and has no QR or capture', () => {
  const pictures = worldPicturesFromImages({ 'adaptive-my-qr-planet-dna-world': entry('baked') })
  expect(pictures.figures.world?.original).toBe('baked.png')
  expect(pictures.qrs).toEqual({})
  expect(pictures.capture).toBeNull()
})

test('an older key with a suffix after its section still reads as that section', () => {
  expect(worldPicturesFromImages({ 'adaptive-foo-dna-flora-v2': entry('old') }).figures.flora?.original).toBe('old.png')
})

test('a legacy key whose world name holds a part and section reads as its own suffix', () => {
  const pictures = worldPicturesFromImages({ 'adaptive-qr-world-dna-fauna': entry('fauna') })
  expect(pictures.figures.fauna?.original).toBe('fauna.png')
  expect(pictures.qrs).toEqual({})
})

test('an exact key wins over an older suffixed one for the same section', () => {
  const pictures = worldPicturesFromImages({
    'adaptive-foo-dna-flora-v2': entry('old'),
    'adaptive-w1-dna-flora': entry('new'),
  })
  expect(pictures.figures.flora?.original).toBe('new.png')
})

test('an unmarked square-cover is not a capture', () => {
  expect(worldPicturesFromImages({ 'square-cover': entry('leftover') }).capture).toBeNull()
})

test('keys that name no section picture are left out', () => {
  const pictures = worldPicturesFromImages({ 'adaptive-w1-dna-ocean': entry('x'), hero: entry('y'), empty: null })
  expect(pictures).toEqual({ figures: {}, qrs: {}, pictures: {}, capture: null })
})

test('the QR mark takes the QR colour', () => {
  const svg = tintedLogoSvg('#3a7')
  expect(svg).not.toContain('currentColor')
  expect(svg).toContain('fill="#3a7"')
})
