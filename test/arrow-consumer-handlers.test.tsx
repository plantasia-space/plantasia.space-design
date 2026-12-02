import * as React from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { Knob } from '../src/react/arrow/arrow-knob'
import { Slider } from '../src/react/arrow/arrow-slider'
import { Param } from '../src/react/arrow/arrow-param'
import { Switch } from '../src/react/arrow/arrow-switch'
import { Multislider } from '../src/react/arrow/arrow-multislider'

beforeAll(() => {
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

type Make = (props: {
  onChange: (...a: unknown[]) => void
  onKeyDown?: React.KeyboardEventHandler
  onPointerDown?: React.PointerEventHandler
}) => React.ReactElement

// A handler the app passes runs alongside the control's own; it no longer replaces it.
// The app's runs first and can opt out of the control's with preventDefault().
const cases: [string, Make, string, string][] = [
  ['Knob', (p) => <Knob aria-label="k" defaultValue={50} {...p} />, '[role="slider"]', 'ArrowUp'],
  ['Slider', (p) => <Slider aria-label="s" defaultValue={50} {...p} />, '[role="slider"]', 'ArrowUp'],
  [
    'Param',
    (p) => <Param label="p" min={0} max={100} step={1} defaultValue={50} {...p} />,
    '[role="spinbutton"]',
    'ArrowUp',
  ],
  [
    'Switch',
    ({ onChange, ...p }) => <Switch aria-label="w" defaultValue={0} onValueChange={onChange} {...p} />,
    '[role="switch"]',
    'Enter',
  ],
  [
    'Multislider',
    ({ onChange, ...p }) => <Multislider aria-label="m" defaultValue={[0.5, 0.5]} onValueChange={onChange} {...p} />,
    '[role="slider"]',
    'ArrowUp',
  ],
]

describe('consumer handlers on the arrow controls', () => {
  for (const [name, make, selector, key] of cases) {
    it(`${name} keeps its keys when the app passes onKeyDown`, () => {
      const onChange = vi.fn()
      const onKeyDown = vi.fn()
      const { container } = render(make({ onChange, onKeyDown }))
      fireEvent.keyDown(container.querySelector(selector)!, { key })
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(onChange).toHaveBeenCalled()
    })

    it(`${name} skips its own key handling when the app prevents default`, () => {
      const onChange = vi.fn()
      const { container } = render(make({ onChange, onKeyDown: (e) => e.preventDefault() }))
      fireEvent.keyDown(container.querySelector(selector)!, { key })
      expect(onChange).not.toHaveBeenCalled()
    })
  }

  it('Knob still starts a drag when the app passes onPointerDown', () => {
    const onPointerDown = vi.fn()
    const onChange = vi.fn()
    const { container } = render(<Knob aria-label="k" defaultValue={50} onChange={onChange} onPointerDown={onPointerDown} />)
    const el = container.querySelector('[role="slider"]')!
    fireEvent.pointerDown(el, { button: 0, clientX: 0, clientY: 0, pointerId: 1 })
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: -40, pointerId: 1 }))
    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalled()
  })
})

describe('who prevented the event', () => {
  it('a Knob still steps when something else prevented the key before the app handler', () => {
    const onChange = vi.fn()
    const onKeyDown = vi.fn()
    const { container } = render(
      <div onKeyDownCapture={(e) => e.preventDefault()}>
        <Knob aria-label="k" defaultValue={50} onChange={onChange} onKeyDown={onKeyDown} />
      </div>
    )
    fireEvent.keyDown(container.querySelector('[role="slider"]')!, { key: 'ArrowUp' })
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalled()
  })
})

describe('Param press and click', () => {
  const make = (p: { onChange?: () => void; onPointerDown?: React.PointerEventHandler; onClick?: React.MouseEventHandler }) =>
    render(<Param label="p" min={0} max={100} step={1} defaultValue={50} {...p} />)

  it('the app handler runs once, before the drag, and can stop it', () => {
    const onChange = vi.fn()
    const onPointerDown = vi.fn((e: React.PointerEvent) => e.preventDefault())
    const { container } = make({ onChange, onPointerDown })
    const display = container.querySelector('[data-slot="param-display"]')!
    fireEvent.pointerDown(display, { button: 0, clientX: 0, clientY: 0, pointerId: 1 })
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: -80, pointerId: 1 }))
    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('the app click runs once on the display and once on the label', () => {
    const onClick = vi.fn()
    const { container } = make({ onClick })
    fireEvent.click(container.querySelector('[data-slot="param-display"]')!)
    expect(onClick).toHaveBeenCalledTimes(1)
    fireEvent.click(container.querySelector('.font-title')!)
    expect(onClick).toHaveBeenCalledTimes(2)
  })
})
