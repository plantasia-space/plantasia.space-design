import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { BodySelector } from '../src/react/body-selector'
import { KINGDOMS, kingdomOptions } from '../src/react/kingdom-selector'

describe('BodySelector', () => {
  it('draws the bodies present, marks the picked one and hands a pick out', () => {
    const onValueChange = vi.fn()
    render(<BodySelector bodies={['moon', 'world']} value="world" onValueChange={onValueChange} labels={{ moon: 'Luna' }} />)
    const buttons = screen.getAllByRole('button')
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Luna', 'World'])
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true')
    expect(buttons[1].hasAttribute('data-active')).toBe(true)
    fireEvent.click(buttons[0])
    expect(onValueChange).toHaveBeenCalledWith('moon')
  })

  it('leaves the look to the host when plain, and passes its button props through', () => {
    render(
      <BodySelector
        variant="plain"
        value={null}
        onValueChange={() => {}}
        isEnabled={(body) => body !== 'star'}
        buttonClassName="host-cell"
        buttonProps={(body) => ({ 'data-midi': body })}
      />,
    )
    const [star, moon] = screen.getAllByRole('button')
    expect(moon.className).toBe('host-cell')
    expect(moon.getAttribute('data-midi')).toBe('moon')
    expect((star as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('kingdom list', () => {
  it('is plants, fungi and animals, named by the host', () => {
    expect(KINGDOMS.map((k) => k.value)).toEqual(['plantae', 'fungi', 'animalia'])
    expect(kingdomOptions((k) => k.toUpperCase()).map((o) => o.label)).toEqual(['PLANTAE', 'FUNGI', 'ANIMALIA'])
  })
})
