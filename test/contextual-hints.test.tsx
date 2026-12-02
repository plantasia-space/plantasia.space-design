import * as React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ControlHint } from '../src/react/control-hint'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../src/react/tooltip'

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
function pointer(node: Element, type: string, pointerType = 'mouse') {
  const eventType = node.getAttribute('data-slot') === 'tooltip-trigger' && type === 'pointerleave' ? 'pointerout' : type
  const event = new MouseEvent(eventType, { bubbles: true })
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  fireEvent(node, event)
}
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const hint = () => document.querySelector('[role="tooltip"]')

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function Sample({ enabled = true }: { enabled?: boolean }) {
  return <TooltipProvider><Tooltip enabled={enabled}><TooltipTrigger asChild><button>Play</button></TooltipTrigger><TooltipContent>Start playback</TooltipContent></Tooltip></TooltipProvider>
}

describe('React contextual hints', () => {
  it('waits 1000ms on hover, dismisses on Escape, and requires leaving before reopening', () => {
    render(<Sample />)
    const button = screen.getByRole('button')
    pointer(button, 'pointermove')
    advance(999)
    expect(hint()).toBeNull()
    advance(1)
    expect(hint()?.textContent).toContain('Start playback')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(hint()).toBeNull()
    pointer(button, 'pointermove')
    advance(1000)
    expect(hint()).toBeNull()
    pointer(button, 'pointerleave')
    pointer(button, 'pointermove')
    advance(1000)
    expect(hint()).not.toBeNull()
  })

  it('cancels pending hover on activation, Escape, and disable/re-enable', () => {
    const view = render(<Sample />)
    const button = screen.getByRole('button')
    for (const cancel of [() => pointer(button, 'pointerdown'), () => fireEvent.keyDown(document, { key: 'Escape' }), () => { view.rerender(<Sample enabled={false} />); view.rerender(<Sample />) }]) {
      pointer(button, 'pointerleave')
      pointer(button, 'pointermove')
      advance(100)
      cancel()
      advance(1000)
      expect(hint()).toBeNull()
    }
  })

  it('opens immediately on keyboard focus and leaves the action available on touch', () => {
    const onClick = vi.fn()
    render(<TooltipProvider><Tooltip><TooltipTrigger asChild><button onClick={onClick}>Play</button></TooltipTrigger><TooltipContent>Start playback</TooltipContent></Tooltip></TooltipProvider>)
    const button = screen.getByRole('button')
    act(() => button.focus())
    expect(hint()).not.toBeNull()
    expect(document.activeElement).toBe(button)
    fireEvent.keyDown(button, { key: 'Escape' })
    expect(hint()).toBeNull()
    fireEvent.blur(button)
    pointer(button, 'pointerdown', 'touch')
    pointer(button, 'pointermove', 'touch')
    fireEvent.click(button)
    advance(1000)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(hint()).toBeNull()
  })

  it('does not open while a pointer drag passes across the trigger', () => {
    render(<Sample />)
    const event = new MouseEvent('pointermove', { bubbles: true, buttons: 1 })
    Object.defineProperty(event, 'pointerType', { value: 'mouse' })
    fireEvent(screen.getByRole('button'), event)
    advance(1000)
    expect(hint()).toBeNull()
  })

  it('allows the first hover after enabling previously untouched controls', () => {
    const view = render(<Sample enabled={false} />)
    view.rerender(<Sample />)
    pointer(screen.getByRole('button'), 'pointermove')
    advance(1000)
    expect(hint()).not.toBeNull()
  })

  it('cancels hover on leave and unmount', () => {
    const view = render(<Sample />)
    const button = screen.getByRole('button')
    pointer(button, 'pointermove'); pointer(button, 'pointerleave'); advance(1000)
    expect(hint()).toBeNull()
    pointer(button, 'pointermove'); view.unmount(); advance(1000)
    expect(hint()).toBeNull()
  })
})

describe('existing DOM and canvas controls', () => {
  const bindings: ControlHint[] = []
  afterEach(() => { bindings.splice(0).forEach(binding => binding.dispose()); document.body.innerHTML = '' })
  function control(text = 'Play') {
    const button = document.createElement('button')
    button.setAttribute('aria-label', text)
    document.body.appendChild(button)
    const binding = new ControlHint(button, { getText: () => button.getAttribute('aria-label') ?? '' })
    bindings.push(binding)
    return { button, binding }
  }

  it('delays hover and preserves existing aria-describedby relationships', () => {
    const { button, binding } = control()
    button.setAttribute('aria-describedby', 'existing-description')
    pointer(button, 'pointerenter'); advance(999)
    expect(hint()).toBeNull()
    advance(1)
    expect(hint()?.textContent).toBe('Play')
    expect(button.getAttribute('aria-describedby')).toContain('existing-description')
    advance(10000)
    expect(hint()).not.toBeNull()
    button.setAttribute('aria-label', 'Pause'); binding.refresh()
    expect(hint()?.textContent).toBe('Pause')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(hint()).toBeNull()
    expect(button.getAttribute('aria-describedby')).toBe('existing-description')
  })

  it('cancels pending hints on press, Escape, leave, disable and disposal', () => {
    for (const cancel of ['press', 'escape', 'leave', 'disable', 'dispose']) {
      const { button, binding } = control()
      pointer(button, 'pointerenter'); advance(100)
      if (cancel === 'press') pointer(button, 'pointerdown')
      if (cancel === 'escape') fireEvent.keyDown(document, { key: 'Escape' })
      if (cancel === 'leave') pointer(button, 'pointerleave')
      if (cancel === 'disable') { binding.setEnabled(false); binding.setEnabled(true) }
      if (cancel === 'dispose') binding.dispose()
      advance(1000)
      expect(hint()).toBeNull()
    }
  })

  it('shows focus immediately, with only one hint at a time across DOM and React hints', () => {
    const a = control('Play'); const b = control('Pause')
    fireEvent.focusIn(a.button)
    expect(hint()?.textContent).toBe('Play')
    fireEvent.focusIn(b.button)
    expect(document.querySelectorAll('[role="tooltip"]')).toHaveLength(1)
    expect(hint()?.textContent).toBe('Pause')
    document.dispatchEvent(new CustomEvent('tooltip.open'))
    expect(hint()).toBeNull()
  })

  it('does not reveal help or intercept actions on touch or while dragging', () => {
    const { button } = control()
    const click = vi.fn(); button.addEventListener('click', click)
    pointer(button, 'pointerenter', 'touch'); pointer(button, 'pointerdown', 'touch'); fireEvent.focusIn(button); fireEvent.click(button); advance(1000)
    expect(hint()).toBeNull(); expect(click).toHaveBeenCalledTimes(1)
    pointer(button, 'pointerleave')
    const drag = new MouseEvent('pointerenter', { buttons: 1 }); Object.defineProperty(drag, 'pointerType', { value: 'mouse' }); fireEvent(button, drag); advance(1000)
    expect(hint()).toBeNull()
  })

  it('keeps native-title controls named and removes duplicate browser tips after label updates', () => {
    const button = document.createElement('button')
    button.title = 'Play'
    document.body.appendChild(button)
    const binding = new ControlHint(button, { getText: () => button.getAttribute('aria-label') ?? '' })
    bindings.push(binding)
    expect(button.getAttribute('aria-label')).toBe('Play')
    expect(button.hasAttribute('title')).toBe(false)
    button.title = 'Pause'; binding.refresh()
    expect(button.getAttribute('aria-label')).toBe('Pause')
    expect(button.hasAttribute('title')).toBe(false)
    binding.setEnabled(false)
    expect(button.getAttribute('aria-label')).toBe('Pause')
    binding.dispose()
    expect(button.title).toBe('Pause')
  })

  it('enables untouched controls without requiring a first leave/re-enter', () => {
    const { button, binding } = control()
    binding.setEnabled(false); binding.setEnabled(true)
    pointer(button, 'pointerenter'); advance(1000)
    expect(hint()).not.toBeNull()
  })

  it('allows the pointer to cross the gap and read the hint, then hides on departure', () => {
    const { button } = control()
    button.getBoundingClientRect = () => ({ left: 20, right: 60, top: 60, bottom: 80, width: 40, height: 20 } as DOMRect)
    pointer(button, 'pointerenter'); advance(1000)
    const node = hint() as HTMLElement
    node.getBoundingClientRect = () => ({ left: 10, right: 80, top: 20, bottom: 50, width: 70, height: 30 } as DOMRect)
    pointer(button, 'pointerleave')
    fireEvent(document, new MouseEvent('pointermove', { clientX: 40, clientY: 55 }))
    expect(hint()).not.toBeNull()
    fireEvent(document, new MouseEvent('pointermove', { clientX: 40, clientY: 30 }))
    advance(10000)
    expect(hint()).not.toBeNull()
    fireEvent(document, new MouseEvent('pointermove', { clientX: 100, clientY: 100 }))
    expect(hint()).toBeNull()
  })
})
