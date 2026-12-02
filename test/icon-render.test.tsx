import * as React from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { Icon } from '../src/react/icons/Icon'

afterEach(() => {
  vi.unstubAllGlobals()
})

// A re-render with the same icon keeps the same SVG node: re-inserting it would restyle (and
// re-lay out) around the icon on every render of whatever holds it.
it('keeps its SVG node across re-renders', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>')))
  const Holder = ({ tick }: { tick: number }) => <span data-tick={tick}><Icon name="entangled-world" /></span>
  const { container, rerender } = render(<Holder tick={0} />)
  await act(async () => {})
  const svg = container.querySelector('svg')
  expect(svg).toBeTruthy()
  for (let tick = 1; tick <= 3; tick++) rerender(<Holder tick={tick} />)
  expect(container.querySelector('svg')).toBe(svg)
})

// A name that resolves nowhere is an empty placeholder, even right after a known icon.
it('drops the previous SVG when the name stops resolving', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('<svg viewBox="0 0 24 24"><path d="M1 1h2v2H1z"/></svg>')))
  const { container, rerender } = render(<Icon name="entangled-world" />)
  await act(async () => {})
  expect(container.querySelector('svg')).toBeTruthy()
  rerender(<Icon name="no-such-icon-anywhere" />)
  await act(async () => {})
  expect(container.querySelector('svg')).toBeNull()
})
