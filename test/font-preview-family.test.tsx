/**
 * fontPreviewFamily: a picker shows a font's name in a face cut to that name's glyphs, falling back
 * to the font's generic family, never to the full family (which would download it).
 */
import * as fs from 'node:fs'
import * as path from 'node:path'
import { describe, expect, it } from 'vitest'

import { fontPreviewFamily, getCatalogFonts, themeCatalog } from '../src/theme'

describe('fontPreviewFamily', () => {
  it("names the preview face, then the font's generic fallback", () => {
    expect(fontPreviewFamily("'JetBrains Mono', monospace")).toBe("'JetBrains Mono Preview', monospace")
    expect(fontPreviewFamily("'Fraunces', serif")).toBe("'Fraunces Preview', serif")
    expect(fontPreviewFamily('Lato')).toBe("'Lato Preview', sans-serif")
  })

  it('has a preview face declared for every catalogue font', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../src/styles/font-previews.css'), 'utf8')
    for (const font of getCatalogFonts(themeCatalog)) {
      const preview = fontPreviewFamily(font.family).split(',')[0]
      expect(css, font.label).toContain(`font-family: ${preview};`)
    }
  })
})
