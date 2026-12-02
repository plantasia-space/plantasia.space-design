import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { ModuleChain, ModulePanel } from '../src/react/module-components'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

// jsdom has no layout: give the chain a 400 px box and say how wide its content is.
let contentWidth = 1200
const proto = HTMLElement.prototype
const saved = {
  scrollWidth: Object.getOwnPropertyDescriptor(proto, 'scrollWidth'),
  clientWidth: Object.getOwnPropertyDescriptor(proto, 'clientWidth'),
}

beforeEach(() => {
  contentWidth = 1200
  Object.defineProperty(proto, 'scrollWidth', { configurable: true, get() { return this.dataset.slot === 'module-chain' ? contentWidth : 0 } })
  Object.defineProperty(proto, 'clientWidth', { configurable: true, get() { return this.dataset.slot === 'module-chain' ? 400 : 0 } })
  proto.scrollTo = vi.fn() as unknown as typeof proto.scrollTo
})

afterEach(() => {
  if (saved.scrollWidth) Object.defineProperty(proto, 'scrollWidth', saved.scrollWidth)
  if (saved.clientWidth) Object.defineProperty(proto, 'clientWidth', saved.clientWidth)
})

const Stage = ({ name }: { name: string }) => <div style={{ width: 300 }}>{name}</div>

const chain = (props: React.ComponentProps<typeof ModuleChain>) => (
  <ModuleChain aria-label="Chain" {...props}>
    <Stage key="a" name="A" />
    <Stage key="b" name="B" />
    <Stage key="c" name="C" />
    <Stage key="d" name="D" />
  </ModuleChain>
)

describe('ModuleChain overview', () => {
  it('is off unless asked for', () => {
    const { container } = render(chain({}))
    expect(container.querySelector('[data-slot="module-chain-overview"]')).toBeNull()
  })

  it('draws a strip with a block per stage while the stages overflow, and reports its height', () => {
    const onScrollbarHeight = vi.fn()
    const { container } = render(chain({ overview: true, onScrollbarHeight }))
    const strip = container.querySelector('[data-slot="module-chain-overview"]')!
    expect(strip).toBeTruthy()
    expect(strip.getAttribute('role')).toBe('scrollbar')
    const scroller = container.querySelector('[data-slot="module-chain"]')!
    expect(strip.getAttribute('aria-controls')).toBe(scroller.id)
    expect((scroller as HTMLElement).style.scrollbarWidth).toBe('none')
    expect(container.querySelectorAll('[data-slot="module-chain-overview-block"]')).toHaveLength(4)
    expect(container.querySelector('[data-slot="module-chain-overview-window"]')).toBeTruthy()
    expect(onScrollbarHeight).toHaveBeenLastCalledWith(20)
  })

  it('marks a selected module block', () => {
    const { container } = render(
      <ModuleChain overview aria-label="Chain">
        <Stage key="a" name="A" />
        <div key="b" data-focused="true"><Stage name="B" /></div>
        <Stage key="c" name="C" />
      </ModuleChain>,
    )
    const blocks = container.querySelectorAll('[data-slot="module-chain-overview-block"]')
    expect([...blocks].map((b) => b.hasAttribute('data-selected'))).toEqual([false, true, false])
  })

  it('draws a block per module even when the modules share one stage', () => {
    const groups = [{ id: 'g', title: 'G', controls: [{ id: 'mix', label: 'Mix', value: 1, min: 0, max: 1, step: 0.1, precision: 1 }] }]
    const { container } = render(
      <ModuleChain overview aria-label="Rack">
        <div key="row" style={{ display: 'flex' }}>
          <ModulePanel name="A" groups={groups} />
          <ModulePanel name="B" groups={groups} />
          <ModulePanel name="C" groups={groups} />
        </div>
      </ModuleChain>,
    )
    expect(container.querySelectorAll('[data-slot="module-chain-overview-block"]')).toHaveLength(3)
  })

  it('stays away while the stages fit', () => {
    contentWidth = 400
    const onScrollbarHeight = vi.fn()
    const { container } = render(chain({ overview: true, onScrollbarHeight }))
    expect(container.querySelector('[data-slot="module-chain-overview"]')).toBeNull()
    expect(onScrollbarHeight).toHaveBeenLastCalledWith(0)
  })

  it('goes to the chain ends from the keyboard', () => {
    const { container } = render(chain({ overview: true }))
    const strip = container.querySelector('[data-slot="module-chain-overview"]')!
    fireEvent.keyDown(strip, { key: 'End' })
    expect(proto.scrollTo).toHaveBeenLastCalledWith({ left: 1200, behavior: 'smooth' })
    fireEvent.keyDown(strip, { key: 'Home' })
    expect(proto.scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' })
  })

  it('scrolls sideways under a vertical wheel', () => {
    const { container } = render(chain({ overview: true }))
    const strip = container.querySelector('[data-slot="module-chain-overview"]')!
    const scroller = container.querySelector<HTMLElement>('[data-slot="module-chain"]')!
    const e = new WheelEvent('wheel', { deltaY: 120, cancelable: true })
    strip.dispatchEvent(e)
    expect(scroller.scrollLeft).toBe(120)
    expect(e.defaultPrevented).toBe(true)
  })
})
