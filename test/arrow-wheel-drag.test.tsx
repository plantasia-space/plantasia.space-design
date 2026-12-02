import * as React from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render } from '@testing-library/react'
import { Knob } from '../src/react/arrow/arrow-knob'
import { Slider } from '../src/react/arrow/arrow-slider'
import { Param } from '../src/react/arrow/arrow-param'

beforeAll(() => {
  // jsdom has no ResizeObserver; the canvas controls only need it to exist.
  if (!('ResizeObserver' in globalThis)) {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    )
  }
})

// React binds onWheel as a passive listener, where preventDefault() does nothing: the page would
// scroll under a control while it turns. The controls bind their own non-passive listener.
describe('wheel on the arrow controls', () => {
  const cases: [string, (onChange: (v: number) => void) => React.ReactElement][] = [
    ['Knob', (onChange) => <Knob aria-label="k" defaultValue={50} onChange={onChange} />],
    ['Slider', (onChange) => <Slider aria-label="s" defaultValue={50} onChange={onChange} />],
    ['Param', (onChange) => <Param label="p" min={0} max={100} step={1} defaultValue={50} onChange={onChange} />],
  ]
  for (const [name, make] of cases) {
    it(`${name} turns and keeps the page from scrolling`, () => {
      const onChange = vi.fn()
      const { container } = render(make(onChange))
      const el = container.querySelector<HTMLElement>('[role="slider"], [role="spinbutton"]')!
      const wheel = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true })
      act(() => {
        el.dispatchEvent(wheel)
      })
      expect(onChange).toHaveBeenCalledTimes(1)
      expect(onChange.mock.calls[0][0]).toBeGreaterThan(50)
      expect(wheel.defaultPrevented).toBe(true)
    })
  }
})

// A drag binds its window listeners once; a handler passed mid-drag must still be the one called.
describe('a drag follows the latest props', () => {
  const drag = (el: Element) => {
    fireEvent.pointerDown(el, { button: 0, clientX: 0, clientY: 0, pointerId: 1 })
    return (x: number) =>
      act(() => {
        window.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: 0, pointerId: 1 }))
      })
  }
  for (const [name, El] of [['Knob', Knob], ['Slider', Slider]] as const) {
    it(`${name} calls the onChange of the current render`, () => {
      const first = vi.fn()
      const second = vi.fn()
      const { container, rerender } = render(<El aria-label="c" value={10} onChange={first} />)
      const move = drag(container.querySelector('[role="slider"]')!)
      rerender(<El aria-label="c" value={10} onChange={second} />)
      move(40)
      expect(first).not.toHaveBeenCalled()
      expect(second).toHaveBeenCalled()
      act(() => {
        window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }))
      })
    })
  }
})
