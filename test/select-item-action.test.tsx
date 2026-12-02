import * as React from 'react'
import { describe, expect, it, vi, beforeAll } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../src/react/select'

beforeAll(() => {
  // jsdom lacks what Radix Select calls on open.
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
  Element.prototype.scrollIntoView ??= () => {}
})

function Voices({ onValue, onPlay }: { onValue: (v: string) => void; onPlay: (v: string) => void }) {
  return (
    <Select defaultOpen value="marin" onValueChange={onValue}>
      <SelectTrigger aria-label="Voice"><SelectValue /></SelectTrigger>
      <SelectContent>
        {['marin', 'cedar'].map((v) => (
          <SelectItem key={v} value={v} action={<button type="button" aria-label={`Play ${v}`} onClick={() => onPlay(v)}>▶</button>}>
            {v}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

describe('SelectItem action', () => {
  it('runs its own control without picking the row or closing the list', () => {
    const onValue = vi.fn()
    const onPlay = vi.fn()
    render(<Voices onValue={onValue} onPlay={onPlay} />)
    const play = screen.getByRole('button', { name: 'Play cedar' })
    fireEvent.pointerDown(play, { pointerType: 'mouse' })
    fireEvent.pointerUp(play, { pointerType: 'mouse' })
    fireEvent.click(play)
    expect(onPlay).toHaveBeenCalledWith('cedar')
    expect(onValue).not.toHaveBeenCalled()
    expect(screen.getByRole('listbox')).toBeTruthy()
  })

  it('keeps Enter and Space for its control, and lets the list keys through to the row', async () => {
    const onValue = vi.fn()
    const seen: string[] = []
    render(
      <Select defaultOpen value="marin" onValueChange={onValue}>
        <SelectTrigger aria-label="Voice"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="cedar" onKeyDown={(e) => seen.push(e.key)} action={<button type="button" aria-label="Play cedar">▶</button>}>cedar</SelectItem>
        </SelectContent>
      </Select>,
    )
    const play = screen.getByRole('button', { name: 'Play cedar' })
    for (const key of ['Enter', ' ', 'ArrowDown', 'c']) fireEvent.keyDown(play, { key })
    expect(seen).toEqual(['ArrowDown', 'c'])
    expect(onValue).not.toHaveBeenCalled()
    // The letter key starts the list's type-ahead, which focuses the matching row on a timer.
    // Let it fire while the list is still mounted, or it throws after the test has ended.
    await new Promise((resolve) => setTimeout(resolve))
  })

  it('is never copied into the closed picker: only the row text is', () => {
    render(<Voices onValue={() => {}} onPlay={() => {}} />)
    const trigger = screen.getByRole('combobox', { name: 'Voice', hidden: true })
    expect(trigger.textContent).toContain('marin')
    expect(trigger.querySelector('[data-slot="select-item-action"]')).toBeNull()
    expect(trigger.textContent).not.toContain('▶')
  })
})
