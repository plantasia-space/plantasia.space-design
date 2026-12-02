/**
 * presetColors: a preset's primary, secondary and highlight in a mode, the colours a theme picker shows
 * beside its name. themeRefColors reads the same three through a stored "<preset>::<mode>" reference.
 */
import { describe, expect, it } from 'vitest'

import { getStyle, presetColors, themeCatalog, themeRefColors } from '../src/theme'

describe('presetColors', () => {
  const preset = themeCatalog.presets[0]

  it('reads primary, secondary and highlight from the mode asked for', () => {
    for (const mode of ['dark', 'light'] as const) {
      const style = getStyle(preset, mode) as Record<string, string>
      expect(presetColors(preset, mode)).toEqual({
        primary: style.primary,
        secondary: style.secondary,
        highlight: style.highlight,
      })
    }
  })

  it('leaves a colour the preset does not set undefined', () => {
    const bare = { ...preset, styles: { dark: {} } }
    expect(presetColors(bare as typeof preset, 'dark')).toEqual({
      primary: undefined,
      secondary: undefined,
      highlight: undefined,
    })
  })

  it('is what a stored look reference resolves to', () => {
    expect(themeRefColors(themeCatalog, `${preset.uid}::light`)).toEqual(presetColors(preset, 'light'))
    expect(themeRefColors(themeCatalog, preset.uid)).toEqual(presetColors(preset, 'dark'))
  })
})
