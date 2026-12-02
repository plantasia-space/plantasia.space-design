import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render } from '@testing-library/react'
import {
  ModuleChain,
  ModuleControlBadge,
  ModuleMeter,
  ModulePanel,
  formatMeterPeak,
  type ModulePanelGroup,
} from '../src/react/module-components'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

const GROUPS: ModulePanelGroup[] = [
  {
    id: 'output',
    title: 'Output',
    controls: [
      { id: 'mix', label: 'Dry/wet', value: 100, min: 0, max: 100, step: 1, precision: 0, tag: 'X' },
      { id: 'bits', kind: 'stepped', label: 'Resolution', value: 6, min: 1, max: 24, step: 1, precision: 0 },
    ],
  },
]

describe('ModulePanel · header drag', () => {
  const headerOf = (container: HTMLElement) => container.querySelector('[data-slot="module-panel-header"]') as HTMLElement

  it('leaves the header inert unless asked', () => {
    const { container } = render(<ModulePanel name="Bitcrusher" groups={GROUPS} />)
    expect(headerOf(container).dataset.draggable).toBeUndefined()
    expect(headerOf(container).tabIndex).toBe(-1)
  })

  it('makes the whole header the drag surface, keys included, with no handle', () => {
    const onPointerDown = vi.fn()
    const onKeyDown = vi.fn()
    const { container, getByText } = render(
      <ModulePanel name="Bitcrusher" groups={GROUPS} headerDrag={{ label: 'Drag Bitcrusher', onPointerDown, onKeyDown }} />,
    )
    const header = headerOf(container)
    expect(header.dataset.draggable).toBe('true')
    expect(header.getAttribute('data-hint')).toBe('Drag Bitcrusher')
    expect(header.style.touchAction).toBe('none')
    fireEvent.pointerDown(getByText('Bitcrusher'))
    fireEvent.keyDown(header, { key: 'ArrowRight' })
    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it("keeps a press on the header's own buttons theirs", () => {
    const onPointerDown = vi.fn()
    const { getByRole } = render(
      <ModulePanel name="Bitcrusher" groups={GROUPS} power={{ on: true, onToggle: () => {} }} headerDrag={{ onPointerDown }} />,
    )
    fireEvent.pointerDown(getByRole('button', { name: /power/i }))
    expect(onPointerDown).not.toHaveBeenCalled()
  })

  it('drags nothing on a read-only panel unless the host says otherwise', () => {
    const { container, rerender } = render(<ModulePanel name="Bitcrusher" readOnly headerDrag={{}} groups={GROUPS} />)
    expect(headerOf(container).dataset.draggable).toBeUndefined()
    rerender(<ModulePanel name="Bitcrusher" readOnly headerDrag={{ disabled: false }} groups={GROUPS} />)
    expect(headerOf(container).dataset.draggable).toBe('true')
  })

  it('tints the caption tag with the panel accent', () => {
    const { container } = render(<ModulePanel name="Bitcrusher" accent="rgb(1, 2, 3)" groups={GROUPS} />)
    const tag = container.querySelector<HTMLElement>('[data-slot="module-panel-tag"]')!
    expect(tag.textContent).toBe('X')
    expect(tag.style.color).toBe('rgb(1, 2, 3)')
  })

  it('draws an integer parameter as a stepped knob', () => {
    const { container } = render(<ModulePanel name="Bitcrusher" groups={GROUPS} />)
    expect(container.querySelector('[data-slot="module-panel-control"][data-kind="stepped"]')).toBeTruthy()
  })
})

describe('ModulePanel · dragging', () => {
  it('lifts and follows the drag offset while dragged, and sits still otherwise', () => {
    const { container, rerender } = render(<ModulePanel name="Bitcrusher" groups={GROUPS} />)
    const panel = container.querySelector('[data-slot="module-panel"]') as HTMLElement
    expect(panel.dataset.dragging).toBeUndefined()
    expect(panel.style.transform).toBe('')
    rerender(<ModulePanel name="Bitcrusher" groups={GROUPS} dragging={{ offset: -42 }} />)
    expect(panel.dataset.dragging).toBe('true')
    expect(panel.style.transform).toBe('translateX(-42px)')
  })

  it('marks the edge a dragged module would land on', () => {
    const { container, rerender } = render(<ModulePanel name="Bitcrusher" groups={GROUPS} />)
    const mark = () => container.querySelector('[data-slot="module-panel-drop-mark"]') as HTMLElement | null
    expect(mark()).toBeNull()
    rerender(<ModulePanel name="Bitcrusher" groups={GROUPS} dropMark="before" />)
    expect(mark()?.style.left).toBe('0px')
    rerender(<ModulePanel name="Bitcrusher" groups={GROUPS} dropMark="after" />)
    expect(mark()?.style.right).toBe('0px')
  })
})

describe('ModulePanel · fold', () => {
  const power = { on: true, onToggle: () => {} }

  it('keeps a foldable title clear of the requirement notice', () => {
    const { container } = render(<ModulePanel name="Track player" groups={GROUPS} fold={{ folded: false }} requirement={{ reason: 'Streamed', action: 'Load full track' }} />)
    const header = container.querySelector('[data-slot="module-panel-header"]')!
    // Not centred over the whole header (where the notice sits) but in its own room.
    expect(header.querySelector('.absolute.left-1\\/2')).toBeNull()
    expect(header.textContent).toContain('Track player')
  })

  it('open: one centred title, the preset in its place, no chain position', () => {
    const { container } = render(<ModulePanel name="Bitcrusher" sub="Crystal Dust Grit" stage="2 of 4" groups={GROUPS} fold={{ folded: false }} />)
    expect(container.querySelector('[data-slot="module-panel-name"]')?.textContent).toBe('Bitcrusher')
    expect(container.querySelector('[data-slot="module-panel-sub"]')?.textContent).toBe('Crystal Dust Grit')
    expect(container.textContent).not.toContain('2 of 4')
  })

  it('folded: a column with power, name and actions, and no controls', () => {
    const { container, getByRole } = render(
      <ModulePanel name="Bitcrusher" groups={GROUPS} power={power} drawerHeight={368} actions={<button type="button">More</button>} fold={{ folded: true }} />,
    )
    const panel = container.querySelector('[data-slot="module-panel"]') as HTMLElement
    expect(panel.dataset.folded).toBe('')
    expect(panel.style.height).toBe('368px')
    expect(getByRole('button', { name: 'Power' })).toBeTruthy()
    expect(getByRole('button', { name: 'More' })).toBeTruthy()
    expect(container.querySelector('[data-slot="module-panel-header"]')).toBeNull()
    expect(container.querySelector('[data-slot="module-panel-group"]')).toBeNull()
  })

  it('a double-click folds or opens, except on a button', () => {
    const onToggle = vi.fn()
    const { container, getByRole, rerender } = render(<ModulePanel name="Bitcrusher" groups={GROUPS} power={power} fold={{ folded: false, onToggle }} />)
    fireEvent.doubleClick(getByRole('button', { name: 'Power' }))
    expect(onToggle).not.toHaveBeenCalled()
    fireEvent.doubleClick(container.querySelector('[data-slot="module-panel-header"]') as HTMLElement)
    expect(onToggle).toHaveBeenCalledTimes(1)
    rerender(<ModulePanel name="Bitcrusher" groups={GROUPS} power={power} fold={{ folded: true, onToggle }} />)
    fireEvent.doubleClick(container.querySelector('[data-slot="module-panel"]') as HTMLElement)
    expect(onToggle).toHaveBeenCalledTimes(2)
  })

  it('a double tap folds or opens on touch; a drag or a slow second tap does not', () => {
    const onToggle = vi.fn()
    const { container } = render(<ModulePanel name="Bitcrusher" groups={GROUPS} fold={{ folded: false, onToggle }} />)
    const header = container.querySelector('[data-slot="module-panel-header"]') as HTMLElement
    const tap = (x = 20) => {
      fireEvent.pointerDown(header, { pointerType: 'touch', clientX: x, clientY: 10 })
      fireEvent.pointerUp(header, { pointerType: 'touch', clientX: x, clientY: 10 })
    }
    const now = vi.spyOn(performance, 'now')
    now.mockReturnValue(1000); tap()
    now.mockReturnValue(1200); tap()
    expect(onToggle).toHaveBeenCalledTimes(1)
    // A double-click the browser sends after the taps is the same gesture.
    fireEvent.doubleClick(header)
    expect(onToggle).toHaveBeenCalledTimes(1)
    now.mockReturnValue(3000); tap()
    now.mockReturnValue(3600); tap()
    expect(onToggle).toHaveBeenCalledTimes(1)
    fireEvent.pointerDown(header, { pointerType: 'touch', clientX: 20, clientY: 10 })
    now.mockReturnValue(3700)
    fireEvent.pointerUp(header, { pointerType: 'touch', clientX: 80, clientY: 10 })
    expect(onToggle).toHaveBeenCalledTimes(1)
    now.mockRestore()
  })

  it('Enter or Space on the focused header folds or opens it', () => {
    const onToggle = vi.fn()
    const { container } = render(<ModulePanel name="Bitcrusher" groups={GROUPS} fold={{ folded: false, onToggle }} />)
    const header = container.querySelector('[data-slot="module-panel-header"]') as HTMLElement
    expect(header.tabIndex).toBe(0)
    expect(header.getAttribute('aria-expanded')).toBe('true')
    fireEvent.keyDown(header, { key: 'Enter' })
    fireEvent.keyDown(header, { key: ' ' })
    fireEvent.keyDown(header, { key: 'a' })
    expect(onToggle).toHaveBeenCalledTimes(2)
  })

  it("folded, the host's own handlers still run", () => {
    const onPointerDown = vi.fn()
    const onKeyDown = vi.fn()
    const { container } = render(
      <ModulePanel name="Bitcrusher" groups={GROUPS} fold={{ folded: true, onToggle: () => {} }} onPointerDown={onPointerDown} onKeyDown={onKeyDown} />,
    )
    const panel = container.querySelector('[data-slot="module-panel"]') as HTMLElement
    fireEvent.pointerDown(panel)
    fireEvent.keyDown(panel, { key: 'x' })
    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('a custom action with a button role never starts a drag', () => {
    const onPointerDown = vi.fn()
    const { getByRole } = render(
      <ModulePanel name="Bitcrusher" groups={GROUPS} headerDrag={{ onPointerDown }} actions={<div role="button" tabIndex={0}>More</div>} />,
    )
    fireEvent.pointerDown(getByRole('button', { name: 'More' }))
    expect(onPointerDown).not.toHaveBeenCalled()
  })

  it('folded, it still drags and lifts like the open panel', () => {
    const onPointerDown = vi.fn()
    const { container } = render(
      <ModulePanel name="Bitcrusher" groups={GROUPS} fold={{ folded: true }} headerDrag={{ onPointerDown }} dragging={{ offset: 12 }} dropMark="after" />,
    )
    const panel = container.querySelector('[data-slot="module-panel"]') as HTMLElement
    fireEvent.pointerDown(panel)
    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(panel.style.transform).toBe('translateX(12px)')
    expect(container.querySelector('[data-slot="module-panel-drop-mark"]')).toBeTruthy()
  })
})

describe('ModuleControlBadge', () => {
  it('open: a pressable badge with the host word', () => {
    const onPress = vi.fn()
    const { getByRole } = render(<ModuleControlBadge state="open" label="Map to X" onPress={onPress}>map</ModuleControlBadge>)
    const badge = getByRole('button', { name: 'Map to X' })
    expect(badge.textContent).toBe('map')
    expect(badge.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(badge)
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('own: the letter, pressed, still pressable to release', () => {
    const onPress = vi.fn()
    const { getByRole } = render(<ModuleControlBadge state="own" label="Unmap from X" onPress={onPress}>X</ModuleControlBadge>)
    const badge = getByRole('button', { name: 'Unmap from X' })
    expect(badge.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(badge)
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('other: the letter with a padlock, never pressable', () => {
    const onPress = vi.fn()
    const { container, getByRole, queryByRole } = render(
      <ModuleControlBadge state="other" label="Mapped to Y" onPress={onPress}>Y</ModuleControlBadge>,
    )
    expect(queryByRole('button')).toBeNull()
    const badge = getByRole('img', { name: 'Mapped to Y' })
    expect(badge.textContent).toBe('Y')
    expect(badge.querySelector('[data-icon="module-padlock"]')).toBeTruthy()
    fireEvent.click(badge)
    expect(onPress).not.toHaveBeenCalled()
    expect(container.querySelector('[data-state="other"]')).toBe(badge)
  })

  it('fills a panel control through controlOverlay', () => {
    const { container } = render(
      <ModulePanel
        name="Bitcrusher"
        groups={GROUPS}
        controlOverlay={(c) => <ModuleControlBadge state={c.id === 'mix' ? 'own' : 'open'} label={c.label}>{c.id === 'mix' ? 'X' : 'map'}</ModuleControlBadge>}
      />,
    )
    const badges = container.querySelectorAll('[data-slot="module-panel-overlay"] [data-slot="module-control-badge"]')
    expect(badges).toHaveLength(2)
  })
})

describe('ModuleMeter', () => {
  it('keeps its peak readout one fixed, centred width, whatever it reads', () => {
    const { container } = render(<ModuleMeter source={() => [0.5, 0.25]} />)
    const peak = container.querySelector<HTMLElement>('[data-slot="module-meter-peak"]')!
    expect(peak.className).toMatch(/\bw-\[8\.5ch\]/)
    expect(peak.className).toMatch(/\btext-center\b/)
    expect(peak.className).toMatch(/\btabular-nums\b/)
  })

  let frames: FrameRequestCallback[] = []
  let now = 0
  beforeEach(() => {
    frames = []
    now = 0
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    vi.stubGlobal('cancelAnimationFrame', () => {})
  })
  afterEach(() => vi.unstubAllGlobals())
  const tick = (ms = 16) => {
    now += ms
    const run = frames
    frames = []
    act(() => run.forEach((cb) => cb(now)))
  }

  it('formats the peak', () => {
    expect(formatMeterPeak(-Infinity)).toBe('−∞')
    expect(formatMeterPeak(-6.02)).toBe('−6.0 dB')
    expect(formatMeterPeak(1.25)).toBe('+1.3 dB')
    expect(formatMeterPeak(-0.01)).toBe('0.0 dB')
  })

  it('draws two bars and paints each channel, with the loudest as the peak', () => {
    const { container } = render(<ModuleMeter source={() => [0.5, 0.25]} />)
    const bars = container.querySelectorAll<HTMLElement>('[data-slot="module-meter-bar"] > span')
    expect(bars).toHaveLength(2)
    const peak = container.querySelector('[data-slot="module-meter-peak"]')!
    expect(peak.textContent).toBe('−∞')
    tick()
    tick()
    const hidden = (el: HTMLElement) => parseFloat(/inset\(([\d.]+)%/.exec(el.style.clipPath)![1])
    // Left is louder than right, so less of it is clipped away.
    expect(hidden(bars[0])).toBeLessThan(hidden(bars[1]))
    expect(peak.textContent).toBe('−6.0 dB')
  })

  it('drives both bars from a mono reading and holds the peak before following it down', () => {
    let level = 1
    const { container } = render(<ModuleMeter source={() => level} hold={100} release={10} />)
    const bars = container.querySelectorAll<HTMLElement>('[data-slot="module-meter-bar"] > span')
    const peak = container.querySelector('[data-slot="module-meter-peak"]')!
    tick()
    tick()
    expect(bars[0].style.clipPath).toBe(bars[1].style.clipPath)
    expect(peak.textContent).toBe('0.0 dB')
    level = 0.1
    tick(40)
    expect(peak.textContent).toBe('0.0 dB')
    tick(50)
    tick(50)
    tick(50)
    expect(peak.textContent).toBe('−20.0 dB')
  })

  it('sits in a chain as a stage of its own', () => {
    const { container } = render(
      <ModuleChain>
        <ModulePanel name="A" groups={GROUPS} />
        <ModuleMeter source={() => 0} />
        <ModulePanel name="B" groups={GROUPS} />
      </ModuleChain>,
    )
    expect(container.querySelectorAll('[role="listitem"]')).toHaveLength(3)
    expect(container.querySelector('[role="listitem"]:nth-child(2) [data-slot="module-meter"]')).toBeTruthy()
  })
})
