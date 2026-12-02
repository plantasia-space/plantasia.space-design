import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Param } from '../src/react/arrow'
import { NumericKeyboardProvider } from '../src/react/numeric-keyboard'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

const display = (container: HTMLElement) => container.querySelector('[data-slot="param-display"]') as HTMLElement

describe('Param: typing on the numeric keypad', () => {
  it('opens the keypad, never the inline input, where a provider is mounted', () => {
    const { container } = render(
      <NumericKeyboardProvider>
        <Param keypad label="Cutoff" value={40} min={0} max={100} step={1} precision={0} />
      </NumericKeyboardProvider>,
    )
    fireEvent.click(display(container))
    expect(container.querySelector('input')).toBeNull()
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('keeps the inline input without a provider, and without the prop', () => {
    const alone = render(<Param keypad label="Cutoff" value={40} min={0} max={100} step={1} precision={0} />)
    fireEvent.click(display(alone.container))
    expect(alone.container.querySelector('input')).not.toBeNull()
    alone.unmount()

    const plain = render(
      <NumericKeyboardProvider>
        <Param label="Cutoff" value={40} min={0} max={100} step={1} precision={0} />
      </NumericKeyboardProvider>,
    )
    fireEvent.click(display(plain.container))
    expect(plain.container.querySelector('input')).not.toBeNull()
  })

  it('leaves a locked value alone, and an onRequestEdit wins', () => {
    const onRequestEdit = vi.fn()
    const { container } = render(
      <NumericKeyboardProvider>
        <Param keypad locked label="A" value={1} />
        <Param keypad label="B" value={1} onRequestEdit={onRequestEdit} />
      </NumericKeyboardProvider>,
    )
    const [a, b] = Array.from(container.querySelectorAll('[data-slot="param-display"]')) as HTMLElement[]
    fireEvent.click(a)
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(b)
    expect(onRequestEdit).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
