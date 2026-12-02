/**
 * BottomDock behaviour — open/collapse, keyboard and pointer resizing with clamping, controlled
 * mode, and the exposed size variable. jsdom does no layout, so the parent-height cap is
 * exercised by stubbing clientHeight on the parent.
 */
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { BottomDock, BottomDockTrigger } from '../src/react/bottom-dock'

const root = () => document.querySelector('[data-slot="bottom-dock"]') as HTMLElement
const handle = () => screen.getByRole('separator')
const body = () => document.querySelector('[data-slot="bottom-dock-body"]') as HTMLElement

function Dock(props: React.ComponentProps<typeof BottomDock>) {
  return (
    <BottomDock bar={<BottomDockTrigger>Studio</BottomDockTrigger>} {...props}>
      <p>rack</p>
    </BottomDock>
  )
}

describe('BottomDock', () => {
  it('renders open at the default size and exposes it as a CSS variable', () => {
    render(<Dock defaultSize={300} />)
    expect(root().dataset.state).toBe('open')
    expect(body().hidden).toBe(false)
    expect(body().style.height).toBe('300px')
    expect(root().style.getPropertyValue('--bottom-dock-size')).toBe('300px')
    expect(handle().getAttribute('aria-valuenow')).toBe('300')
  })

  it('the trigger collapses and expands the body', () => {
    const onOpenChange = vi.fn()
    render(<Dock onOpenChange={onOpenChange} />)
    const trigger = screen.getByRole('button', { name: 'Studio' })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(trigger)
    expect(root().dataset.state).toBe('closed')
    expect(body().hidden).toBe(true)
    expect(root().style.getPropertyValue('--bottom-dock-size')).toBe('0px')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(trigger)
    expect(root().dataset.state).toBe('open')
    expect(onOpenChange.mock.calls).toEqual([[false], [true]])
  })

  it('Enter and a tap on the handle open and close the dock', async () => {
    const onOpenChange = vi.fn()
    render(<Dock onOpenChange={onOpenChange} />)
    fireEvent.keyDown(handle(), { key: 'Enter' })
    expect(root().dataset.state).toBe('closed')
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 498, pointerId: 1 }) // under the tap slop
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(root().dataset.state).toBe('open')
    await new Promise((r) => setTimeout(r, 400)) // past the double-click window
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(root().dataset.state).toBe('closed')
    expect(onOpenChange.mock.calls).toEqual([[false], [true], [false]])
  })

  it('a double-click on the handle toggles once', () => {
    render(<Dock />)
    for (let i = 0; i < 2; i++) {
      fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
      fireEvent.pointerUp(handle(), { pointerId: 1 })
    }
    expect(root().dataset.state).toBe('closed')
  })

  it('a drag down on a closed dock changes nothing', () => {
    const onSizeChange = vi.fn()
    const onResizeEnd = vi.fn()
    render(<Dock defaultOpen={false} defaultSize={300} stops={[310]} onSizeChange={onSizeChange} onResizeEnd={onResizeEnd} />)
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 510, pointerId: 1 })
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(root().dataset.state).toBe('closed')
    expect(onSizeChange).not.toHaveBeenCalled()
    expect(onResizeEnd).not.toHaveBeenCalled()
  })

  it('a cancel past the close threshold neither closes nor reports a size', () => {
    const onResizeEnd = vi.fn()
    render(<Dock defaultSize={300} minSize={256} onResizeEnd={onResizeEnd} />)
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 700, pointerId: 1 })
    fireEvent.pointerCancel(handle(), { pointerId: 1 })
    expect(root().dataset.state).toBe('open')
    expect(onResizeEnd).not.toHaveBeenCalled()
  })

  it('arrow keys resize in steps and clamp at minSize; Home jumps to min', () => {
    const onResizeEnd = vi.fn()
    render(<Dock defaultSize={200} minSize={160} onResizeEnd={onResizeEnd} />)
    fireEvent.keyDown(handle(), { key: 'ArrowUp' })
    expect(body().style.height).toBe('216px')
    fireEvent.keyDown(handle(), { key: 'ArrowDown', shiftKey: true })
    expect(body().style.height).toBe('160px') // 216 - 64 = 152 → clamped
    fireEvent.keyDown(handle(), { key: 'ArrowUp', shiftKey: true })
    fireEvent.keyDown(handle(), { key: 'Home' })
    expect(body().style.height).toBe('160px')
    expect(onResizeEnd.mock.calls.map((c) => c[0])).toEqual([216, 160, 224, 160])
  })

  it('a resize key on a collapsed dock expands it', () => {
    render(<Dock defaultOpen={false} />)
    fireEvent.keyDown(handle(), { key: 'ArrowUp' })
    expect(root().dataset.state).toBe('open')
  })

  it('dragging the handle up grows the dock, capped by maxFraction of the parent', () => {
    const onSizeChange = vi.fn()
    const onResizeEnd = vi.fn()
    const { container } = render(
      <Dock defaultSize={200} maxFraction={0.5} onSizeChange={onSizeChange} onResizeEnd={onResizeEnd} />
    )
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 600 })
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 450, pointerId: 1 })
    expect(body().style.height).toBe('250px')
    fireEvent.pointerMove(handle(), { clientY: 0, pointerId: 1 })
    expect(body().style.height).toBe('300px') // 600 * 0.5
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(onSizeChange.mock.calls.map((c) => c[0])).toEqual([250, 300])
    expect(onResizeEnd.mock.calls).toEqual([[300]])
  })

  it('maxSize caps the body in px; the fraction still wins when smaller, minSize wins over both', () => {
    const { container, rerender } = render(<Dock defaultSize={336} minSize={336} maxSize={416} />)
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 1000 })
    fireEvent.keyDown(handle(), { key: 'End' })
    expect(body().style.height).toBe('416px') // 1000 * 0.72 = 720, capped at 416
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 500 })
    rerender(<Dock defaultSize={336} minSize={336} maxSize={416} />)
    fireEvent.keyDown(handle(), { key: 'End' })
    expect(body().style.height).toBe('360px') // 500 * 0.72
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 300 })
    rerender(<Dock defaultSize={336} minSize={336} maxSize={416} />)
    fireEvent.keyDown(handle(), { key: 'End' })
    expect(body().style.height).toBe('336px') // 300 * 0.72 = 216 < minSize
  })

  it('stops: arrows move stop to stop between min and max; a drag released near a stop settles on it', () => {
    const onResizeEnd = vi.fn()
    render(<Dock defaultSize={384} minSize={256} maxSize={416} stops={[256, 344, 384]} onResizeEnd={onResizeEnd} />)
    fireEvent.keyDown(handle(), { key: 'ArrowDown' })
    expect(body().style.height).toBe('344px')
    fireEvent.keyDown(handle(), { key: 'ArrowDown' })
    expect(body().style.height).toBe('256px')
    fireEvent.keyDown(handle(), { key: 'ArrowDown' })
    expect(body().style.height).toBe('256px') // already at the bottom stop
    fireEvent.keyDown(handle(), { key: 'ArrowUp' })
    fireEvent.keyDown(handle(), { key: 'ArrowUp' })
    fireEvent.keyDown(handle(), { key: 'ArrowUp' })
    expect(body().style.height).toBe('416px') // max is the top end
    fireEvent.keyDown(handle(), { key: 'ArrowDown', shiftKey: true })
    expect(body().style.height).toBe('352px') // shift keeps the free step

    onResizeEnd.mockClear()
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 530, pointerId: 1 }) // 352 → 322, not near a stop
    fireEvent.pointerMove(handle(), { clientY: 510, pointerId: 1 }) // …342, within 16 of 344
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(body().style.height).toBe('344px')
    expect(onResizeEnd.mock.calls).toEqual([[344]])

    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 470, pointerId: 1 }) // 374: 10 from 384 → settles there
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(body().style.height).toBe('384px')
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 520, pointerId: 1 }) // 364: 20 from both → stays free
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(body().style.height).toBe('364px')
  })

  it('a tap on the handle (no drag) never resizes or snaps to a stop', () => {
    const onResizeEnd = vi.fn()
    render(<Dock defaultSize={352} minSize={256} maxSize={416} stops={[344]} onResizeEnd={onResizeEnd} />)
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(body().style.height).toBe('352px')
    expect(onResizeEnd).not.toHaveBeenCalled()
  })

  it('dragging well below the minimum closes the dock on release', () => {
    const onOpenChange = vi.fn()
    const onResizeEnd = vi.fn()
    render(<Dock defaultSize={300} minSize={256} onOpenChange={onOpenChange} onResizeEnd={onResizeEnd} />)
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 600, pointerId: 1 }) // 200: below min, not past the threshold
    expect(body().style.height).toBe('256px')
    expect(root().dataset.closing).toBeUndefined()
    fireEvent.pointerMove(handle(), { clientY: 640, pointerId: 1 }) // 160 = 256 - 96
    expect(root().dataset.closing).toBe('true')
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(root().dataset.state).toBe('closed')
    expect(root().dataset.closing).toBeUndefined()
    expect(onOpenChange.mock.calls).toEqual([[false]])
    expect(onResizeEnd).not.toHaveBeenCalled()
    fireEvent.keyDown(handle(), { key: 'Enter' })
    expect(body().style.height).toBe('256px') // reopens where the drag left it
  })

  it('barWhenClosed={false} folds a closed dock to its handle alone', () => {
    render(<Dock barWhenClosed={false} />)
    const bar = () => document.querySelector('[data-slot="bottom-dock-bar"]')
    expect(bar()).not.toBeNull()
    fireEvent.keyDown(handle(), { key: 'Enter' })
    expect(bar()).toBeNull()
    expect(root().dataset.handleOnly).toBe('true')
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(bar()).not.toBeNull()
    expect(root().dataset.handleOnly).toBeUndefined()
  })

  it('a refused close (controlled open) leaves the dock where the drag left it, without a jump', () => {
    const onSizeChange = vi.fn()
    render(<Dock open onOpenChange={() => {}} defaultSize={300} minSize={256} onSizeChange={onSizeChange} />)
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 700, pointerId: 1 })
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(root().dataset.state).toBe('open')
    expect(body().style.height).toBe('256px')
    expect(onSizeChange.mock.calls).toEqual([[256]])
  })

  it('a drag back above the threshold before release only resizes', () => {
    render(<Dock defaultSize={300} minSize={256} />)
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 700, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 560, pointerId: 1 })
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(root().dataset.state).toBe('open')
    expect(body().style.height).toBe('256px')
  })

  it('closeThreshold={false} keeps the drag a resize only', () => {
    render(<Dock defaultSize={300} minSize={256} closeThreshold={false} />)
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 900, pointerId: 1 })
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(root().dataset.state).toBe('open')
  })

  it('dragging up on a closed dock opens it at its minimum and grows with the finger', () => {
    const onResizeEnd = vi.fn()
    render(<Dock defaultOpen={false} defaultSize={300} minSize={256} onResizeEnd={onResizeEnd} />)
    fireEvent.pointerDown(handle(), { button: 0, clientY: 500, pointerId: 1 })
    fireEvent.pointerMove(handle(), { clientY: 520, pointerId: 1 }) // down: stays closed
    expect(root().dataset.state).toBe('closed')
    fireEvent.pointerMove(handle(), { clientY: 490, pointerId: 1 })
    expect(root().dataset.state).toBe('open')
    expect(body().style.height).toBe('256px')
    fireEvent.pointerMove(handle(), { clientY: 450, pointerId: 1 })
    expect(body().style.height).toBe('296px')
    fireEvent.pointerUp(handle(), { pointerId: 1 })
    expect(onResizeEnd.mock.calls).toEqual([[296]])
  })

  it('controlled size and open follow the props', () => {
    const onSizeChange = vi.fn()
    const { rerender } = render(<Dock size={240} open onSizeChange={onSizeChange} />)
    fireEvent.keyDown(handle(), { key: 'ArrowUp' })
    expect(onSizeChange).toHaveBeenCalledWith(256)
    expect(body().style.height).toBe('240px') // parent owns the value
    rerender(<Dock size={256} open={false} onSizeChange={onSizeChange} />)
    expect(root().dataset.state).toBe('closed')
  })
})

describe('BottomDock refs', () => {
  it('forwards the root to a consumer ref while still measuring the parent for the cap', () => {
    const ref = React.createRef<HTMLElement>()
    const { container } = render(<Dock ref={ref} defaultSize={200} maxFraction={0.5} />)
    expect(ref.current).toBe(root())
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 300 })
    fireEvent.keyDown(handle(), { key: 'End' })
    expect(body().style.height).toBe('160px') // min 160 wins over 300 * 0.5 = 150
  })
})
