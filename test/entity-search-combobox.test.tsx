import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { EntitySearchCombobox, WORLD_COVER_POSITION } from '../src/react/entity-search-combobox'
import { EntityPreviewRow } from '../src/react/entity-preview-row'

describe('EntitySearchCombobox image position', () => {
  const search = async () => []

  it('frames the selected image with its imagePosition', () => {
    render(
      <EntitySearchCombobox
        search={search}
        value={{ id: 'w1', title: 'Bog', imageUrl: 'https://cdn/bog.webp', imagePosition: WORLD_COVER_POSITION }}
        onValueChange={() => {}}
      />,
    )
    const img = screen.getAllByAltText('Bog')[0] as HTMLImageElement
    expect(img.style.objectPosition).toBe('center 25%')
  })

  it('leaves the default centring when none is given', () => {
    render(
      <EntitySearchCombobox search={search} value={{ id: 't1', title: 'Rain', imageUrl: 'https://cdn/rain.webp' }} onValueChange={() => {}} />,
    )
    expect((screen.getAllByAltText('Rain')[0] as HTMLImageElement).style.objectPosition).toBe('')
  })
})

describe('EntitySearchCombobox entity frames', () => {
  const search = async () => []

  it('frames the picked cover in its entity frame, not the image shape', () => {
    render(
      <EntitySearchCombobox
        search={search}
        entity="track"
        imageShape="circle"
        value={{ id: 't1', title: 'Rain', imageUrl: 'https://cdn/rain.webp' }}
        onValueChange={() => {}}
      />,
    )
    const img = screen.getAllByAltText('Rain')[0] as HTMLImageElement
    expect(img.parentElement?.className).toContain('track-square-frame')
    expect(img.className).not.toContain('rounded-full')
  })

  it('keeps a World cover on its upper band by default', () => {
    render(
      <EntitySearchCombobox
        search={search}
        entity="world"
        value={{ id: 'w1', title: 'Bog', imageUrl: 'https://cdn/bog.webp' }}
        onValueChange={() => {}}
      />,
    )
    const img = screen.getAllByAltText('Bog')[0] as HTMLImageElement
    expect(img.parentElement?.className).toContain('user-square-frame')
    expect(img.style.objectPosition).toBe(WORLD_COVER_POSITION)
  })
})

describe('EntityPreviewRow', () => {
  it('draws the entity frame and the trailing slot', () => {
    render(
      <EntityPreviewRow
        entity="orbiter"
        imageUrl="https://cdn/orb.webp"
        title="Orb"
        subtitle="by Ana"
        trailing={<button type="button">toggle</button>}
      />,
    )
    expect((screen.getByAltText('Orb') as HTMLImageElement).parentElement?.className).toContain('hexagon-mask')
    expect(screen.getByText('by Ana')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'toggle' })).toBeTruthy()
  })

  it('keeps the fallback inside the frame when there is no image', () => {
    const { container } = render(
      <EntityPreviewRow entity="track" title="Voice" imageFallback={<span data-testid="glyph" />} />,
    )
    expect(screen.getByTestId('glyph').parentElement?.className).toContain('track-square-frame')
    expect(container.querySelector('[data-slot="entity-preview-row"]')).toBeTruthy()
  })
})
