import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { FitText } from '../src/react/fit-text'

// jsdom does no layout: give the row a width and each neighbour a size, then read the verdict.
function layout(rowWidth: number, neighbourWidth: number, textWidth = 0) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function (this: Element) {
    return (this as HTMLElement).dataset?.row !== undefined ? rowWidth : 0
  })
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) {
    return (this as HTMLElement).dataset?.slot === 'fit-text' ? textWidth : 0
  })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const width = (this as HTMLElement).dataset?.neighbour !== undefined ? neighbourWidth : 0
    return { width, height: 20, top: 0, left: 0, right: width, bottom: 20, x: 0, y: 0, toJSON: () => ({}) }
  })
}

function Row() {
  return (
    <div data-row="" style={{ display: 'flex', columnGap: 8 }}>
      <span data-neighbour="">Orbiter Studio</span>
      <FitText>sky-sounds-1</FitText>
      <span data-neighbour="">undo</span>
    </div>
  )
}

const label = () => document.querySelector('[data-slot="fit-text"]') as HTMLElement

describe('FitText', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows while at least minWidth is free in its row', () => {
    layout(300, 100) // 300 - 2×100 - 2×8 = 84 free
    render(<Row />)
    expect(label().hasAttribute('data-hidden')).toBe(false)
    expect(label().title).toBe('sky-sounds-1')
  })

  it('hides once less than minWidth is left', () => {
    layout(250, 100) // 250 - 200 - gaps: under 64 free either way
    render(<Row />)
    expect(label().hasAttribute('data-hidden')).toBe(true)
    expect(label().className).toContain('hidden')
  })

  it('keeps a short name that fits whole, even under minWidth of room', () => {
    layout(250, 100, 20) // under 64 free, but the text is only 20 wide
    render(<Row />)
    expect(label().hasAttribute('data-hidden')).toBe(false)
  })

  it("keeps hiding when the caller passes its own display class", () => {
    layout(250, 100)
    render(
      <div data-row="" style={{ display: 'flex' }}>
        <span data-neighbour="">a</span>
        <FitText className="block">sky-sounds-1</FitText>
        <span data-neighbour="">b</span>
      </div>
    )
    expect(label().className).toMatch(/(^| )hidden( |$)/)
    expect(label().className).not.toMatch(/(^| )block( |$)/)
  })
})
