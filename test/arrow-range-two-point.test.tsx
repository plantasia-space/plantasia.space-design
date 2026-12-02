import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { ArrowRange } from '../src/react/arrow'
import { positionOf, shiftRange, valueAt } from '../src/react/arrow/range-model'
import { ModuleRows, moduleRowsControls, type ModulePanelControl } from '../src/react/module-components'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

describe('the range model on a log track', () => {
  const log = { lo: 0.25, hi: 16, log: true }
  it('spreads values by ratio: the middle of 1/4 … 16 is 2', () => {
    expect(valueAt(0.5, log)).toBeCloseTo(2)
    expect(positionOf(2, log)).toBeCloseTo(0.5)
    expect(positionOf(0.25, log)).toBe(0)
    expect(positionOf(16, log)).toBe(1)
  })
  it('moves a whole range keeping its ratios, and stops at the bounds', () => {
    const moved = shiftRange({ min: 0.5, eq: 1, max: 2 }, (16 - 0.25) / 6, log)
    expect(moved.max / moved.min).toBeCloseTo(4)
    const far = shiftRange({ min: 0.5, eq: 1, max: 2 }, 1000, log)
    expect(far.max).toBeCloseTo(16)
  })
  it('stays linear without log', () => {
    expect(valueAt(0.5, { lo: 0, hi: 100 })).toBe(50)
  })
})

describe('ArrowRange, two points', () => {
  it('draws low and high facing each other and no equilibrium handle', () => {
    const { container } = render(<ArrowRange points={2} value={{ min: 20, eq: 50, max: 80 }} />)
    const handles = [...container.querySelectorAll('[data-handle]')].map((el) => el.getAttribute('data-handle'))
    expect(handles).toEqual(['min', 'max'])
    expect(container.querySelector('[aria-label="low"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="high"]')).not.toBeNull()
  })
  it('shows a live tick with its word where the driven value stands, and none without one', () => {
    const { container, rerender } = render(<ArrowRange points={2} value={{ min: 0, eq: 50, max: 100 }} live={25} liveText="E4" />)
    const tick = container.querySelector('[data-slot=arrow-range-live]') as HTMLElement
    expect(tick.textContent).toBe('E4')
    expect(tick.style.left).toBe('25%')
    rerender(<ArrowRange points={2} value={{ min: 0, eq: 50, max: 100 }} />)
    expect(container.querySelector('[data-slot=arrow-range-live]')).toBeNull()
  })
})

describe('a ModuleRows range cell', () => {
  const box = (id: string, value: number, extra: Partial<ModulePanelControl> = {}): ModulePanelControl =>
    ({ id, label: id, value, min: 1, max: 127, step: 1, precision: 0, ...extra })
  it('holds a box at each end of a two-point slider, both at one fixed width, and lists both controls', () => {
    const low = box('velLow', 7)
    const high = box('velHigh', 110)
    const table = { columns: [{ caption: 'Low · High', width: 196 }], rows: [{ label: 'Velocity', cells: [{ kind: 'range' as const, low, high, live: 60 }] }] }
    const { container } = render(<ModuleRows table={table} />)
    const boxes = [...container.querySelectorAll('[data-kind=range] [data-slot=param-display]')] as HTMLElement[]
    expect(boxes.map((el) => el.textContent)).toEqual(['7', '110'])
    const widths = [...container.querySelectorAll('[data-kind=range] [role=spinbutton]')].map((el) => (el as HTMLElement).style.width)
    expect(new Set(widths).size).toBe(1)
    expect(container.querySelector('[data-kind=range] [data-slot=arrow-range]')).not.toBeNull()
    expect(container.querySelector('[data-kind=range] [data-slot=arrow-range-live]')).not.toBeNull()
    expect(moduleRowsControls(table).map((c) => c.id)).toEqual(['velLow', 'velHigh'])
  })
  it('writes each end through its own control', () => {
    const onLow = vi.fn()
    const onHigh = vi.fn()
    const table = { columns: [{ caption: 'Range', width: 196 }], rows: [{ label: 'Notes', cells: [{ kind: 'range' as const, low: box('low', 60, { onValueChange: onLow }), high: box('high', 84, { onValueChange: onHigh }) }] }] }
    const { container } = render(<ModuleRows table={table} />)
    const low = container.querySelector('[data-handle=min]') as HTMLElement
    low.focus()
    low.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(onLow).toHaveBeenCalledWith(61)
    expect(onHigh).not.toHaveBeenCalled()
  })
})

describe('a range cell commits a drag', () => {
  it('commits the ends that moved since the drag began, though live writes already moved the values', () => {
    const commits: [string, number][] = []
    const Harness = () => {
      const [lowV, setLow] = React.useState(10)
      const [highV, setHigh] = React.useState(20)
      const box = (id: string, value: number, set: (v: number) => void): ModulePanelControl =>
        ({ id, label: id, value, min: 0, max: 100, step: 1, precision: 0, onValueChange: set, onValueCommit: (v) => commits.push([id, v]) })
      const table = { columns: [{ caption: 'R', width: 196 }], rows: [{ label: 'R', cells: [{ kind: 'range' as const, low: box('low', lowV, setLow), high: box('high', highV, setHigh) }] }] }
      return <ModuleRows table={table} />
    }
    const { container } = render(<Harness />)
    const low = container.querySelector('[data-handle=min]') as HTMLElement
    // A key press is a live write and a commit at once, as a drag's end is.
    React.act(() => { low.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })) })
    expect(commits).toEqual([['low', 11]])
  })
})

describe('ModuleScreen markers made from its frame', () => {
  it('draws a handle the function gives for the measured frame', async () => {
    const { ModuleScreen } = await import('../src/react/module-components')
    const seen: number[] = []
    const markers = (frame: { half: number }) => {
      seen.push(frame.half)
      return [{ id: 'range', axis: 'xy' as const, label: 'move the range', x: { value: 0.5, min: 0, max: 1 }, y: { value: 50, min: 0, max: 100 } }]
    }
    const { container } = render(<ModuleScreen label="x" range={{ min: 0, max: 100 }} layers={[]} markers={markers} />)
    expect(seen.length).toBeGreaterThan(0)
    expect(container.querySelector('[aria-label="move the range"]')).not.toBeNull()
  })
})
