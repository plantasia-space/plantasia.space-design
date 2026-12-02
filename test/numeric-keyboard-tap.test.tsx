import * as React from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { NumericKeyboard, TAP_RESET_MS } from '../src/react/numeric-keyboard/numeric-keyboard'

beforeAll(() => {
  if (!('ResizeObserver' in globalThis)) {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  }
})

const tempo = { id: 'tap', label: 'Tap', tap: (ms: number) => 60000 / ms }

function renderTap(onSubmit = vi.fn()) {
  render(
    <NumericKeyboard
      value={100}
      min={20}
      max={300}
      valueSources={[tempo]}
      initialRows={{ value: { id: 'tap', option: null, overridden: false } }}
      onSubmit={onSubmit}
      onCancel={() => {}}
    />,
  )
  return onSubmit
}

let now = 0
const tapAt = (ms: number) => {
  now = ms
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Tap' }), { button: 0 })
}
const shown = () => document.querySelector('output')?.textContent

describe('NumericKeyboard: a tap source', () => {
  afterEach(() => vi.restoreAllMocks())

  it('sets the value from the average gap between taps', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    renderTap()
    tapAt(0)
    expect(shown()).toBe('100')
    tapAt(500)
    expect(shown()).toBe('120')
    tapAt(1100)
    tapAt(1600)
    // Gaps 500, 600, 500: 1600 / 3 ms → 112.5 BPM.
    expect(shown()).toBe('112.5')
  })

  it('starts over after a pause, and clamps to the range', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const onSubmit = renderTap()
    tapAt(0)
    tapAt(500)
    tapAt(500 + TAP_RESET_MS + 1)
    expect(shown()).toBe('120')
    tapAt(500 + TAP_RESET_MS + 101)
    // 100 ms → 600 BPM, held at the max.
    expect(shown()).toBe('300')
    fireEvent.click(screen.getByRole('button', { name: '↵' }))
    expect(onSubmit.mock.calls[0][0].targetValue).toBe(300)
  })

  it('shows the first source on a first open, and opening sets no number', () => {
    render(<NumericKeyboard value={100} min={20} max={300} valueSources={[tempo]} onSubmit={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole('button', { name: 'Tap' })).toBeTruthy()
    expect(shown()).toBe('100')
  })

  it('a first source only on show: unmarked, not remembered, until it gives a number', () => {
    const body = { id: 'body', label: 'Moon', resolve: () => 64 }
    const onSubmit = vi.fn()
    render(<NumericKeyboard value={100} min={20} max={300} valueSources={[body]} onSubmit={onSubmit} onCancel={() => {}} />)
    expect(screen.getByRole('button', { name: 'Moon' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '3' }))
    expect(screen.getByRole('button', { name: 'Moon' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '↵' }))
    expect(onSubmit.mock.calls[0][0].rows.value).toEqual({ id: null, option: null, overridden: false })
  })

  it('applies the shown source when tapped, and remembers it then', () => {
    const body = { id: 'body', label: 'Moon', resolve: () => 64 }
    const onSubmit = vi.fn()
    render(<NumericKeyboard value={100} min={20} max={300} valueSources={[body]} onSubmit={onSubmit} onCancel={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Moon' }))
    expect(shown()).toBe('64')
    fireEvent.click(screen.getByRole('button', { name: '↵' }))
    expect(onSubmit.mock.calls[0][0].rows.value).toEqual({ id: 'body', option: null, overridden: false })
  })

  it('typed keys still reach the keypad from the tap pad; Enter there taps, not ↵', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const onSubmit = renderTap()
    const pad = screen.getByRole('button', { name: 'Tap' })
    fireEvent.keyDown(pad, { key: '7' })
    expect(shown()).toBe('7')
    fireEvent.keyDown(pad, { key: 'Enter' })
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
