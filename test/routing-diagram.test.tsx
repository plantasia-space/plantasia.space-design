import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import {
  OrbitOverview,
  RoutingDiagram,
  RoutingPartCard,
  RoutingPreset,
  SystemDiagram,
  routingSummary,
  type RoutingBody,
  type RoutingDimension,
} from '../src/react/module-components'

const DIMS: RoutingDimension[] = [
  { label: 'I', summary: 'Player → Delay', tag: 'instrument' },
  { label: 'II', summary: 'Reverb' },
  { label: 'III', summary: 'Filter' },
]

const nodes = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('[data-slot="routing-diagram-node"]')]
const joints = (container: HTMLElement) => container.querySelectorAll('[data-slot="routing-diagram"] span.absolute.size-1\\.5')
const hints = (container: HTMLElement) => [...container.querySelectorAll('[data-slot="routing-diagram-hint"]')].map((n) => n.textContent)

describe('routingSummary', () => {
  it.each([
    [[[0]], 'I'],
    [[[0], [1]], 'I → II'],
    [[[0, 1]], 'I + II'],
    [[[0], [1], [2]], 'I → II → III'],
    [[[0], [1, 2]], 'I → II + III'],
    [[[0, 1], [2]], 'I + II → III'],
    [[[0, 1, 2]], 'I + II + III'],
  ])('%j reads %s', (stages, text) => {
    expect(routingSummary(stages, DIMS)).toBe(text)
  })
})

describe('RoutingDiagram', () => {
  it('draws one ring per part the stages name, with its summary; the tag only when the ring has room', () => {
    const { container, getByText, rerender } = render(<RoutingDiagram stages={[[0], [1]]} dimensions={DIMS} height={240} />)
    expect(nodes(container).map((n) => n.textContent)).toEqual(['Iinstrument', 'II'])
    expect(getByText('Player → Delay')).toBeTruthy()
    expect(container.textContent).not.toContain('Filter')
    // A short box draws smaller rings: no room for the tag.
    rerender(<RoutingDiagram stages={[[0], [1]]} dimensions={DIMS} height={160} />)
    expect(nodes(container).map((n) => n.textContent)).toEqual(['I', 'II'])
  })

  it('fits its box: rings grow with the height, between 14 and 26 px across the radius', () => {
    const ring = (height: number) => {
      const { container, unmount } = render(<RoutingDiagram stages={[[0]]} dimensions={DIMS} width={600} height={height} />)
      const size = nodes(container)[0].style.width
      unmount()
      return size
    }
    expect([ring(100), ring(184), ring(400)]).toEqual(['28px', '40px', '52px'])
  })

  it('marks only a parallel stage with a dot at each end, and hints each branch', () => {
    const hint = (count: number) => `${count}×`
    const serial = render(<RoutingDiagram stages={[[0], [1], [2]]} dimensions={DIMS} parallelHint={hint} />)
    expect(joints(serial.container)).toHaveLength(0)
    expect(hints(serial.container)).toEqual([])
    serial.unmount()

    const split = render(<RoutingDiagram stages={[[0], [1, 2]]} dimensions={DIMS} parallelHint={hint} />)
    expect(joints(split.container)).toHaveLength(2)
    expect(hints(split.container)).toEqual(['2×', '2×'])
  })

  it('selects a part on press, and takes no press when disabled', () => {
    const onSelect = vi.fn()
    const { container, rerender } = render(<RoutingDiagram stages={[[0, 1]]} dimensions={DIMS} selected={1} onSelect={onSelect} />)
    expect(nodes(container).map((n) => n.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    fireEvent.click(nodes(container)[0])
    expect(onSelect).toHaveBeenCalledWith(0)

    onSelect.mockClear()
    rerender(<RoutingDiagram stages={[[0, 1]]} dimensions={DIMS} onSelect={onSelect} disabled />)
    fireEvent.click(nodes(container)[0])
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('opens a part on a double press (two presses of the same ring, as a tap or a key gives them)', () => {
    const onOpen = vi.fn()
    const { container } = render(<RoutingDiagram stages={[[0], [1]]} dimensions={DIMS} onOpen={onOpen} />)
    fireEvent.click(nodes(container)[0])
    fireEvent.click(nodes(container)[1])
    expect(onOpen).not.toHaveBeenCalled()
    fireEvent.click(nodes(container)[1])
    expect(onOpen).toHaveBeenCalledWith(1)
  })

  it('keeps its edge captions off the rings in a narrow box', () => {
    const { getByText } = render(<RoutingDiagram stages={[[0], [1], [2]]} dimensions={DIMS} inLabel="MIDI in" outLabel="to the Star" width={380} height={200} />)
    // Three stages at 380 px: the first ring's left edge is at 0.24 × 380 − 22 ≈ 69 px.
    const left = getByText('MIDI in') as HTMLElement
    expect(parseFloat(left.style.left) + parseFloat(left.style.width)).toBeLessThanOrEqual(69)
  })

  it('shows the edge captions', () => {
    const { getByText } = render(<RoutingDiagram stages={[[0]]} dimensions={DIMS} inLabel="MIDI in" outLabel="out" />)
    expect(getByText('MIDI in')).toBeTruthy()
    expect(getByText('out')).toBeTruthy()
  })
})

const body = (label: string, stages: number[][]): RoutingBody => ({ label, accent: 'red', stages, dimensions: DIMS })

describe('SystemDiagram and OrbitOverview', () => {
  const bodies = { source: body('World', [[0, 1], [2]]), aux: body('Moon', [[0]]), main: body('Star', [[0], [1]]) }

  it('opens a body from its block, and shows its wiring', () => {
    const onOpen = vi.fn()
    const { getByText, getByLabelText } = render(<SystemDiagram {...bodies} onOpen={onOpen} width={1100} height={290} />)
    fireEvent.click(getByLabelText('Moon: I'))
    expect(onOpen).toHaveBeenLastCalledWith('aux')
    expect(getByText('I + II → III')).toBeTruthy()
  })

  it('draws each send from its source part to its aux part, in place of the one send', () => {
    const moon = body('Moon', [[0, 1]])
    const { container, queryByText } = render(
      <SystemDiagram {...bodies} aux={moon} sends={[{ from: 2, to: 0, label: '−6' }, { from: 0, to: 0, label: '0', live: false }]} sendsUnit="dB" width={1100} height={290} />,
    )
    // A tab per source part that sends, a value where each send drops into its aux part, the unit once.
    expect(container.querySelectorAll('[data-slot="routing-system-port"]')).toHaveLength(2)
    expect([...container.querySelectorAll('[data-slot="routing-system-send"]')].map((p) => p.textContent)).toEqual(['0', '−6'])
    expect(queryByText('dB')).toBeTruthy()
    // The silenced send (its lane and its drop) is dashed.
    expect(container.querySelectorAll('path[stroke-dasharray="3 4"]')).toHaveLength(2)
    expect(queryByText('send')).toBeNull()
  })

  it('drops a send into a later aux stage straight down to its ring', () => {
    const moon = body('Moon', [[0], [1]])
    const { container } = render(<SystemDiagram {...bodies} aux={moon} sends={[{ from: 0, to: 1, label: '−6' }]} width={1100} height={290} />)
    expect([...container.querySelectorAll('[data-slot="routing-system-send"]')].map((p) => p.textContent)).toEqual(['−6'])
    // Down from its lane, then across into the ring: a vertical leg, then a horizontal one.
    const wires = [...container.querySelectorAll('path')].map((p) => p.getAttribute('d') ?? '')
    expect(wires.some((d) => /^M(\S+) (\S+) L\1 (\S+) L(\S+) \3$/.test(d))).toBe(true)
  })

  it('has no shared input into the aux body: each of its parts is fed by its own sends', () => {
    const wires = (sendsSide?: 'in') => {
      const { container } = render(<RoutingDiagram stages={[[0, 1]]} dimensions={DIMS} sendsSide={sendsSide} width={800} height={240} />)
      return container.querySelectorAll('svg')[0].querySelectorAll('path').length
    }
    // Two branches: a line in and a line out each, or the lines out only.
    expect(wires()).toBe(4)
    expect(wires('in')).toBe(2)
  })

  it("draws a ring's sends in a box by it, a tab filled for Post and hollow for Pre", () => {
    const dims: RoutingDimension[] = [
      { label: 'I', sends: [{ label: '→ I', value: '−6 dB' }, { label: '→ II', value: '0 dB', pre: true, live: false }] },
      { label: 'II' },
    ]
    const { container } = render(<RoutingDiagram stages={[[0], [1]]} dimensions={dims} sendsSide="out" width={800} height={240} />)
    const box = container.querySelector('[data-slot="routing-send-box"]')!
    expect(box.textContent).toBe('→ I −6 dB→ II 0 dB · pre')
    expect(container.querySelectorAll('[data-slot="routing-send-box"]')).toHaveLength(1)
  })

  it('marks a ring that is soloed, silenced or empty, and draws the direct line of a Solo', () => {
    const dims: RoutingDimension[] = [{ label: 'I', solo: true, caption: '0 dB' }, { label: 'II', state: 'muted', caption: 'silenced' }, { label: 'III', state: 'empty', passes: true }]
    const { container, getByText } = render(<RoutingDiagram stages={[[0], [1], [2]]} dimensions={dims} soloDirect={[0]} directLabel="direct" width={800} height={240} />)
    expect(getByText('direct')).toBeTruthy()
    expect(getByText('silenced')).toBeTruthy()
    const rings = nodes(container)
    expect(rings[0].textContent).toContain('S')
    expect(rings[1].style.borderStyle === 'dashed' || rings[1].style.border.includes('dashed')).toBe(true)
  })

  it('shows an absent aux body empty, its sends kept and dashed; and a silent one with its return dashed', () => {
    const sends = [{ from: 0, to: 0, label: '−6' }]
    const absent = render(<SystemDiagram {...bodies} aux={{ ...body('Moon', []), absent: true }} sends={sends} labels={{ absent: 'no Moon' }} width={1100} height={290} />)
    expect(absent.getByText('no Moon')).toBeTruthy()
    expect(absent.getByText('kept · goes nowhere')).toBeTruthy()
    absent.unmount()
    // A Moon that holds nothing still takes the send: it stays solid; only the return is dashed.
    const silent = render(<SystemDiagram {...bodies} aux={{ ...body('Moon', [[0]]), silent: true }} sends={sends} width={1100} height={290} />)
    const dashed = [...silent.container.querySelectorAll('path[stroke-dasharray="3 4"]')]
    expect(dashed).toHaveLength(1)
  })

  it("draws the main body's mixer at its head: the return into M above, the dry path into W below", () => {
    const main = { ...bodies.main, mix: { label: 'Main mix', source: '+6 dB', aux: '−3 dB' } }
    const { getByText } = render(<SystemDiagram {...bodies} main={main} width={1100} height={290} />)
    expect(getByText('Main mix')).toBeTruthy()
    expect(getByText('M')).toBeTruthy()
    expect(getByText('W')).toBeTruthy()
    expect(getByText('+6 dB')).toBeTruthy()
    expect(getByText('−3 dB')).toBeTruthy()
  })

  it('shows which parts of each body are on', () => {
    const onOpen = vi.fn()
    const { container, getByText } = render(<OrbitOverview {...bodies} onOpen={onOpen} />)
    const moon = [...container.querySelectorAll<HTMLElement>('[data-slot="orbit-overview-node"]')].find((n) => n.textContent?.startsWith('Moon'))!
    expect([...moon.querySelectorAll('[data-on]')].map((p) => p.textContent)).toEqual(['I'])
    fireEvent.click(getByText('Star'))
    expect(onOpen).toHaveBeenLastCalledWith('main')
  })
})

describe('RoutingPreset', () => {
  it('applies its shape on press, unless it is the current one', () => {
    const onClick = vi.fn()
    const { getByRole, rerender } = render(<RoutingPreset stages={[[0], [1, 2]]} label="I → II + III" onClick={onClick} />)
    fireEvent.click(getByRole('button'))
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(<RoutingPreset stages={[[0], [1, 2]]} label="I → II + III" onClick={onClick} selected />)
    expect(getByRole('button').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(getByRole('button'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('RoutingPartCard', () => {
  it('selects on press and switches without selecting; a fixed switch takes no press', () => {
    const onSelect = vi.fn()
    const onToggle = vi.fn()
    const { getByRole, rerender } = render(<RoutingPartCard label="II" on onToggle={onToggle} onSelect={onSelect} switchLabel="Dimension II" />)
    fireEvent.click(getByRole('switch', { name: 'Dimension II' }))
    expect(onToggle).toHaveBeenCalledWith(false)
    expect(onSelect).not.toHaveBeenCalled()
    fireEvent.click(getByRole('button', { name: 'II' }))
    expect(onSelect).toHaveBeenCalledTimes(1)
    rerender(<RoutingPartCard label="I" on note="always on" onSelect={onSelect} switchLabel="Dimension I" />)
    expect((getByRole('switch', { name: 'Dimension I' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
