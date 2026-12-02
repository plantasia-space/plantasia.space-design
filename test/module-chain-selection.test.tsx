import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { ModuleChain, ModulePanel, type ModulePanelGroup } from '../src/react/module-components'
import { nextSelection } from '../src/react/module-components/module-chain-selection'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

const GROUPS: ModulePanelGroup[] = [
  { id: 'main', title: 'Main', controls: [{ id: 'mix', label: 'Mix', value: 100, min: 0, max: 100, step: 1, precision: 0 }] },
]

const ids = ['a', 'b', 'c']
const panel = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`[data-selection-id="${id}"]`)!
const header = (container: HTMLElement, id: string) => panel(container, id).querySelector<HTMLElement>('[data-slot="module-panel-header"]')!
const selected = (container: HTMLElement) => ids.filter((id) => panel(container, id).hasAttribute('data-focused'))

function Rack(props: Partial<React.ComponentProps<typeof ModuleChain>>) {
  return (
    <ModuleChain selectable aria-label="Rack" {...props}>
      {/* One stage holding all three, as a rack laid out in a row of its own. */}
      <div key="row" style={{ display: 'flex' }}>
        {ids.map((id) => <ModulePanel key={id} selectionId={id} name={id.toUpperCase()} groups={GROUPS} />)}
      </div>
    </ModuleChain>
  )
}

describe('nextSelection', () => {
  it('selects one on a plain press, adds and removes on an additive one', () => {
    expect(nextSelection(['a', 'b'], 'c', false)).toEqual(['c'])
    expect(nextSelection(['a'], 'b', true)).toEqual(['a', 'b'])
    expect(nextSelection(['a', 'b'], 'a', true)).toEqual(['b'])
  })
})

describe('ModuleChain selection', () => {
  it('selects a module alone on a press, at any depth in the chain', () => {
    const { container } = render(<Rack />)
    expect(selected(container)).toEqual([])
    fireEvent.pointerDown(header(container, 'b'))
    expect(selected(container)).toEqual(['b'])
    fireEvent.pointerDown(panel(container, 'c'))
    expect(selected(container)).toEqual(['c'])
  })

  it('adds and removes with Shift on a header, and leaves the selection alone with Shift on a control', () => {
    const { container } = render(<Rack />)
    fireEvent.pointerDown(header(container, 'a'))
    fireEvent.pointerDown(header(container, 'c'), { shiftKey: true })
    expect(selected(container)).toEqual(['a', 'c'])
    fireEvent.pointerDown(header(container, 'a'), { shiftKey: true })
    expect(selected(container)).toEqual(['c'])
    // Shift on the body (a fine knob drag): no change.
    fireEvent.pointerDown(panel(container, 'b'), { shiftKey: true })
    expect(selected(container)).toEqual(['c'])
  })

  it('reports to a host that keeps the selection', () => {
    const onSelectionChange = vi.fn()
    const { container } = render(<Rack selection={['a']} onSelectionChange={onSelectionChange} />)
    expect(selected(container)).toEqual(['a'])
    fireEvent.pointerDown(header(container, 'b'), { shiftKey: true })
    expect(onSelectionChange).toHaveBeenLastCalledWith(['a', 'b'])
    // Kept by the host: nothing changes until it passes the new selection.
    expect(selected(container)).toEqual(['a'])
  })

  it('steps to the neighbour with the arrows on a header', () => {
    const { container } = render(<Rack />)
    fireEvent.pointerDown(header(container, 'a'))
    fireEvent.keyDown(header(container, 'a'), { key: 'ArrowRight' })
    expect(selected(container)).toEqual(['b'])
    fireEvent.keyDown(header(container, 'b'), { key: 'ArrowLeft' })
    expect(selected(container)).toEqual(['a'])
  })

  it('folds any module on a double-click on its header, and opens it again', () => {
    const { container } = render(<Rack />)
    fireEvent.doubleClick(header(container, 'b'))
    expect(panel(container, 'b').hasAttribute('data-folded')).toBe(true)
    fireEvent.doubleClick(panel(container, 'b'))
    expect(panel(container, 'b').hasAttribute('data-folded')).toBe(false)
  })

  it('leaves a host-kept fold to the host', () => {
    const onToggle = vi.fn()
    const { container } = render(
      <ModuleChain selectable aria-label="Rack">
        <ModulePanel key="x" selectionId="x" fold={{ folded: false, onToggle }} name="X" groups={GROUPS} />
      </ModuleChain>,
    )
    fireEvent.doubleClick(container.querySelector('[data-slot="module-panel-header"]')!)
    expect(onToggle).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[data-folded]')).toBeNull()
  })

  it('keeps the selection on a right-click', () => {
    const { container } = render(<Rack />)
    fireEvent.pointerDown(header(container, 'a'))
    fireEvent.pointerDown(header(container, 'b'), { shiftKey: true })
    fireEvent.pointerDown(panel(container, 'c'), { button: 2 })
    expect(selected(container)).toEqual(['a', 'b'])
  })

  it('reports folds to a host that keeps them', () => {
    const onFoldedChange = vi.fn()
    const { container } = render(<Rack folded={['c']} onFoldedChange={onFoldedChange} />)
    expect(panel(container, 'c').hasAttribute('data-folded')).toBe(true)
    fireEvent.doubleClick(header(container, 'a'))
    expect(onFoldedChange).toHaveBeenLastCalledWith(['c', 'a'])
  })

  it('leaves panels alone in a chain that is not selectable', () => {
    const { container } = render(<Rack selectable={false} />)
    expect(container.querySelector('[data-selection-id]')).toBeNull()
  })

  it('keeps an explicit focused over the chain', () => {
    const { container } = render(
      <ModuleChain selectable aria-label="Rack">
        <ModulePanel key="x" selectionId="x" focused name="X" groups={GROUPS} />
      </ModuleChain>,
    )
    expect(container.querySelector('[data-selection-id="x"]')!.hasAttribute('data-focused')).toBe(true)
  })
})
