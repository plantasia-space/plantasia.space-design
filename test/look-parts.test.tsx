import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { ModulePanel, ModulePanelTile, ModuleScreen, SourceMark, ThemeSwatches, ThemeTile, TieChip } from '../src/react/module-components'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
}

describe('SourceMark', () => {
  it('names the source while the value follows it', () => {
    const { container } = render(<SourceMark source="Aqua" />)
    const mark = container.querySelector('[data-slot="source-mark"]') as HTMLElement
    expect(mark.textContent).toBe('Aqua')
    expect(mark.dataset.own).toBeUndefined()
    expect(container.querySelector('[data-slot="source-mark-reset"]')).toBeNull()
  })

  it('reads own, and its × goes back to the source', () => {
    const onReset = vi.fn()
    const { container, getByRole } = render(<SourceMark source="Aqua" own onReset={onReset} />)
    expect((container.querySelector('[data-slot="source-mark"]') as HTMLElement).dataset.own).toBe('true')
    fireEvent.click(getByRole('button', { name: 'Back to Aqua' }))
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('shows no × for an own value nothing can reset', () => {
    const { container } = render(<SourceMark source="Aqua" own />)
    expect(container.querySelector('[data-slot="source-mark-reset"]')).toBeNull()
  })
})

describe('ThemeTile', () => {
  const colors = ['#8fc6f0', '#3de5fe', '#33ff41'] as const

  it('shows the theme: three swatches, the two faces and the name', () => {
    const { container, getByRole } = render(<ThemeTile name="Aqua" colors={colors} titleFont="'Orbit', sans-serif" bodyFont="'Lato', sans-serif" />)
    const tile = getByRole('button', { name: 'Theme: Aqua' })
    expect(tile.textContent).toContain('Aqua')
    expect(container.querySelectorAll('[data-slot="theme-swatches"] i')).toHaveLength(3)
    const faces = [...tile.querySelectorAll('span')].filter((s) => s.textContent === 'Aa') as HTMLElement[]
    expect(faces.map((f) => f.style.fontFamily.replace(/["']/g, ''))).toEqual(['Orbit, sans-serif', 'Lato, sans-serif'])
  })

  it('is a button a menu trigger can wrap', () => {
    const ref = React.createRef<HTMLButtonElement>()
    const onClick = vi.fn()
    render(<ThemeTile ref={ref} name="Aqua" colors={colors} onClick={onClick} />)
    fireEvent.click(ref.current!)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('draws a strip of swatches on its own', () => {
    const { container } = render(<ThemeSwatches colors={colors} height={6} />)
    const swatches = container.querySelectorAll('i')
    expect([...swatches].map((s) => (s as HTMLElement).style.height)).toEqual(['6px', '6px', '6px'])
  })
})

describe('ModuleScreen · picture', () => {
  it('draws its own picture in the plot box, which keeps its height', () => {
    const { container } = render(<ModuleScreen label="Type" plotHeight={72}><span data-testid="sample">Aa</span></ModuleScreen>)
    const plot = container.querySelector('[data-slot="module-screen-plot"]') as HTMLElement
    expect(plot.style.height).toBe('72px')
    expect(plot.querySelector('[data-slot="module-screen-picture"] [data-testid="sample"]')).not.toBeNull()
  })

  it('has no picture box without one', () => {
    const { container } = render(<ModuleScreen label="Type" />)
    expect(container.querySelector('[data-slot="module-screen-picture"]')).toBeNull()
  })
})

describe('ModulePanelTile and TieChip', () => {
  it('draws a titled tile, the lead one washed in the accent', () => {
    const { container } = render(<><ModulePanelTile title="Theme" lead width={120}>x</ModulePanelTile><ModulePanelTile title="Fonts">y</ModulePanelTile></>)
    const tiles = container.querySelectorAll('[data-slot="module-panel-tile"]') as NodeListOf<HTMLElement>
    expect(tiles[0].getAttribute('aria-label')).toBe('Theme')
    expect(tiles[0].style.width).toBe('120px')
    expect(tiles[0].style.background).toContain('--highlight')
    expect(tiles[1].style.background).not.toContain('--highlight')
  })

  it('says the tie in words and toggles it', () => {
    const onToggle = vi.fn()
    const { getByRole, rerender } = render(<TieChip tied onToggle={onToggle} />)
    const chip = getByRole('button')
    expect(chip.textContent).toBe('Tied · all bodies')
    expect(chip.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(chip)
    expect(onToggle).toHaveBeenCalledTimes(1)
    rerender(<TieChip tied={false} onToggle={onToggle} />)
    expect(getByRole('button').textContent).toBe('Untied · own look')
  })

  it('puts lead tiles before the groups, in one row', () => {
    const { container } = render(
      <ModulePanel name="Ring" lead={<ModulePanelTile title="Colour">c</ModulePanelTile>} groups={[{ id: 'shape', title: 'Shape', controls: [{ id: 'tilt', label: 'Tilt', value: 15, min: -45, max: 45 }] }]} />,
    )
    const row = container.querySelector('[data-slot="module-panel-groups"]') as HTMLElement
    expect([...row.children].map((c) => c.getAttribute('aria-label'))).toEqual(['Colour', 'Shape'])
  })
})

describe('ModuleScreen · picture in place of the plot', () => {
  it('draws no plot, markers or taps under a picture', () => {
    const { container } = render(
      <ModuleScreen label="Type" taps={[{ c: [0, 0.5], label: 'Flip', onTap: () => {} }]} markers={[{ id: 'm', kind: 'x', value: 0.5, label: 'x' } as never]}>
        <span>Aa</span>
      </ModuleScreen>,
    )
    expect(container.querySelector('[data-slot="module-screen-plot"] svg')).toBeNull()
    expect(container.querySelector('[data-slot="module-screen-tap"]')).toBeNull()
    expect(container.querySelector('[data-slot="module-screen-picture"]')?.textContent).toBe('Aa')
  })
})
