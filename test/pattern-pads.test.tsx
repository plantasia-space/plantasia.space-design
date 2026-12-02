import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render } from '@testing-library/react'
import {
  PATTERN_NAME_HOLD_MS, PATTERN_OPEN_MS, PatternPad, PatternPads, PatternRing, SHIFT_TAP_MS, ShiftButton, StepLanes, drumEuclid, euclidRhythm, mutateOnsets, patternPadName,
  type PatternPadData, type StepEuclid,
} from '../src/react/module-components'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

const steps = (n: number) => Array.from({ length: n }, (_, i) => ({ on: i % 2 === 0, level: i / n }))
const pads: PatternPadData[] = Array.from({ length: 16 }, (_, k): PatternPadData => {
  const number = k + 1
  if (number === 3) return { number, name: 'Walk up', state: 'playing', edited: true, steps: steps(16) }
  if (number === 5) return { number, name: 'Night bass', state: 'queued', steps: steps(7) }
  if (number === 1) return { number, state: 'idle', steps: steps(32) }
  return { number, state: 'empty', steps: [] }
})

describe('a row of steps as a rhythm', () => {
  it('spreads onsets as evenly as they go, turned later by rotate, under both names', () => {
    expect(euclidRhythm(5, 16, 0).map((on, i) => (on ? i : -1)).filter(i => i >= 0)).toEqual([0, 4, 7, 10, 13])
    expect(euclidRhythm(5, 16, 2).map((on, i) => (on ? i : -1)).filter(i => i >= 0)).toEqual([2, 6, 9, 12, 15])
    expect(euclidRhythm(0, 8, 0).some(Boolean)).toBe(false)
    expect(euclidRhythm(9, 8, 3).every(Boolean)).toBe(true)
    for (let n = 1; n <= 32; n += 1) for (let hits = 0; hits <= n; hits += 1) expect(euclidRhythm(hits, n, 3).filter(Boolean)).toHaveLength(hits)
    expect(drumEuclid).toBe(euclidRhythm)
  })

  it('nudges a row by its amount: nothing at 0, an onset a step either way, a new one now and then', () => {
    const row = euclidRhythm(4, 16, 0)
    expect(mutateOnsets(row, 0)).toEqual(row)
    // Only moves (the draw never reaches the odds of a new onset): as many onsets, each at most a step away.
    let seed = 7
    const random = () => { seed = (seed * 16807) % 2147483647; return 0.07 + 0.9 * (seed / 2147483647) }
    const moved = mutateOnsets(row, 1, random)
    expect(moved.filter(Boolean)).toHaveLength(4)
    expect(moved).not.toEqual(row)
    moved.forEach((on, i) => { if (on) expect(row[i] || row[(i + 15) % 16] || row[(i + 1) % 16]).toBe(true) })
    // A draw under the odds everywhere: every empty step it reaches gains an onset.
    expect(mutateOnsets([false, false, false], 1, () => 0.01)).toEqual([true, true, true])
    // An onset never lands on a taken step.
    expect(mutateOnsets([true, true], 1, () => 0)).toEqual([true, true])
  })
})

describe('PatternPads', () => {
  it('draws each pattern in its state, with its name, its tag and a spoke per step', () => {
    const { container, getByRole } = render(<PatternPads pads={pads} selected={3} />)
    const cells = [...container.querySelectorAll('[data-slot="pattern-pad"]')]
    expect(cells).toHaveLength(16)
    expect(cells.map(cell => cell.getAttribute('data-state')).slice(0, 6)).toEqual(['idle', 'empty', 'playing', 'empty', 'queued', 'empty'])
    expect(cells[2].textContent).toBe('edited3Walk up')
    expect(cells[4].textContent).toBe('next5Night bass')
    expect(cells[0].textContent).toBe('1Pattern 1')
    expect(cells[1].textContent).toBe('2Empty')
    expect(getByRole('button', { name: 'Walk up, plays, edited' }).getAttribute('aria-pressed')).toBe('true')
    // The one waiting blinks; an empty one is dashed and draws no spokes.
    expect(getByRole('button', { name: 'Night bass, waiting' }).className).toContain('animate-pulse')
    expect(getByRole('button', { name: 'Pattern 2, empty' }).style.border).toContain('dashed')
    expect(cells[1].querySelectorAll('path')).toHaveLength(0)
    // On and off spokes: two paths, one move-line per step between them.
    const [off, on] = [...cells[4].querySelectorAll('path')].map(path => (path.getAttribute('d') ?? '').split('M').length - 1)
    expect([off, on]).toEqual([3, 4])
    expect(patternPadName({ number: 7 })).toBe('Pattern 7')
  })

  it('a circle sizes to its cell and never grows past its ring, in any number of columns', () => {
    const { container, rerender } = render(<PatternPads pads={pads} columns={8} ring={104} />)
    const grid = container.querySelector<HTMLElement>('[data-slot="pattern-pads"]')!
    expect(grid.style.gridTemplateColumns).toBe('repeat(8, minmax(0, 1fr))')
    const ring = () => container.querySelector<HTMLElement>('[data-slot="pattern-pad"] > button')!
    expect(ring().style.maxWidth).toBe('104px')
    expect(ring().className).toContain('aspect-square')
    expect(ring().className).toContain('w-full')
    rerender(<PatternPads pads={pads} columns={4} text={false} />)
    expect(grid.style.gridTemplateColumns).toBe('repeat(4, minmax(0, 1fr))')
    expect(ring().style.maxWidth).toBe('48px')
    // A module's screen: rings and numbers, the name on hover.
    expect(container.querySelector('[data-slot="pattern-pad"]')!.textContent).toBe('1')
    expect(ring().getAttribute('data-hint')).toBe('Pattern 1')
  })

  it('a tap picks a pad; a double click names it, up to 12 characters, in one commit', () => {
    const onPick = vi.fn()
    const onRename = vi.fn()
    const { getByRole, queryByRole } = render(<PatternPads pads={pads} selected={3} onPick={onPick} onRename={onRename} />)
    fireEvent.click(getByRole('button', { name: 'Night bass, waiting' }))
    expect(onPick).toHaveBeenCalledWith(5)
    // The name is no way in any more: it is text, not a button.
    expect(queryByRole('button', { name: /Name pattern/ })).toBeNull()
    fireEvent.doubleClick(getByRole('button', { name: 'Walk up, plays, edited' }))
    const field = getByRole('textbox', { name: 'Name of pattern 3' }) as HTMLInputElement
    expect(field.maxLength).toBe(12)
    fireEvent.change(field, { target: { value: '  Seven-eight in the night ' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    // Leaving the field after Enter says nothing more.
    fireEvent.blur(field)
    expect(onRename.mock.calls).toEqual([[3, 'Seven-eight']])
    expect(queryByRole('textbox')).toBeNull()
  })

  it('with onOpen, two quick clicks open a pad without picking it; one click picks it after the moment; a double click on its name names it', () => {
    vi.useFakeTimers()
    try {
      const onOpen = vi.fn()
      const onPick = vi.fn()
      const onRename = vi.fn()
      const { getByRole, getByText, queryByRole } = render(<PatternPads pads={pads} onPick={onPick} onOpen={onOpen} onRename={onRename} />)
      const pad = getByRole('button', { name: 'Walk up, plays, edited' })
      fireEvent.click(pad, { detail: 1 })
      fireEvent.click(pad, { detail: 2 })
      act(() => { vi.advanceTimersByTime(PATTERN_OPEN_MS * 2) })
      expect(onOpen).toHaveBeenCalledWith(3)
      expect(onPick).not.toHaveBeenCalled()
      expect(queryByRole('textbox')).toBeNull()
      // One click picks, once the double click's moment has passed.
      fireEvent.click(pad, { detail: 1 })
      expect(onPick).not.toHaveBeenCalled()
      act(() => { vi.advanceTimersByTime(PATTERN_OPEN_MS) })
      expect(onPick).toHaveBeenCalledWith(3)
      // A key's press picks at once.
      fireEvent.click(pad, { detail: 0 })
      expect(onPick).toHaveBeenCalledTimes(2)
      // An empty pad opens too (the host makes what it opens).
      const empty = getByRole('button', { name: 'Pattern 2, empty' })
      fireEvent.click(empty, { detail: 1 })
      fireEvent.click(empty, { detail: 2 })
      expect(onOpen).toHaveBeenLastCalledWith(2)
      // A third click opens nothing more and presses nothing.
      fireEvent.click(empty, { detail: 3 })
      act(() => { vi.advanceTimersByTime(PATTERN_OPEN_MS * 2) })
      expect(onOpen).toHaveBeenCalledTimes(2)
      expect(onPick).toHaveBeenCalledTimes(2)
      fireEvent.doubleClick(getByText('Walk up'))
      const field = getByRole('textbox', { name: 'Name of pattern 3' }) as HTMLInputElement
      fireEvent.change(field, { target: { value: 'Verse' } })
      fireEvent.keyDown(field, { key: 'Enter' })
      expect(onRename.mock.calls).toEqual([[3, 'Verse']])
    } finally {
      vi.useRealTimers()
    }
  })

  it('without its number, and with a sweep: an arc going round once a loop, from where it plays now', () => {
    const pad = { number: 2, state: 'playing' as const, steps: [] }
    const { container, rerender } = render(<PatternPad pad={pad} numbered={false} sweep={{ key: 'a', seconds: 2, phase: 0.25 }} />)
    expect(container.querySelector('button')!.textContent).toBe('')
    const arc = container.querySelector('[data-slot="pattern-pad-sweep"]') as HTMLElement
    expect(arc.style.animationDuration).toBe('2s')
    expect(arc.style.animationDelay).toBe('-0.5s')
    // The same run keeps its start: a later phase does not move it.
    rerender(<PatternPad pad={pad} numbered={false} sweep={{ key: 'a', seconds: 2, phase: 0.75 }} />)
    expect((container.querySelector('[data-slot="pattern-pad-sweep"]') as HTMLElement).style.animationDelay).toBe('-0.5s')
    // A new run starts from its phase.
    rerender(<PatternPad pad={pad} numbered={false} sweep={{ key: 'b', seconds: 2, phase: 0.75 }} />)
    expect((container.querySelector('[data-slot="pattern-pad-sweep"]') as HTMLElement).style.animationDelay).toBe('-1.5s')
    rerender(<PatternPad pad={pad} numbered={false} sweep={null} />)
    expect(container.querySelector('[data-slot="pattern-pad-sweep"]')).toBeNull()
  })

  it('an empty pad as a stop: a square in place of its number, no name, said as a stop', () => {
    const onPress = vi.fn()
    const { getByRole, queryByText } = render(<PatternPad pad={{ number: 4, state: 'empty', steps: [] }} stop onPress={onPress} />)
    const button = getByRole('button', { name: 'Stop (Pattern 4)' })
    expect(button.textContent).toBe('')
    expect(queryByText('Empty')).toBeNull()
    fireEvent.click(button)
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('a finger held on a pad names it and never picks it; a short touch picks on lift', () => {
    vi.useFakeTimers()
    try {
      const onPick = vi.fn()
      const { getByRole, queryByRole } = render(<PatternPads pads={pads} onPick={onPick} onRename={() => {}} />)
      const pad = getByRole('button', { name: 'Night bass, waiting' })
      // Short: nothing while the finger is down, the pick when it lifts.
      fireEvent.pointerDown(pad, { pointerType: 'touch' })
      act(() => { vi.advanceTimersByTime(PATTERN_NAME_HOLD_MS - 50) })
      expect(onPick).not.toHaveBeenCalled()
      fireEvent.pointerUp(pad, { pointerType: 'touch' })
      fireEvent.click(pad)
      expect(onPick).toHaveBeenCalledTimes(1)
      expect(queryByRole('textbox')).toBeNull()
      // Held: the name opens, and the lift is no pick.
      fireEvent.pointerDown(pad, { pointerType: 'touch' })
      act(() => { vi.advanceTimersByTime(PATTERN_NAME_HOLD_MS + 10) })
      expect(getByRole('textbox', { name: 'Name of pattern 5' })).not.toBeNull()
      fireEvent.pointerUp(pad, { pointerType: 'touch' })
      fireEvent.click(pad)
      expect(onPick).toHaveBeenCalledTimes(1)
      // A mouse held as long names nothing: its way in is the double click.
      fireEvent.keyDown(getByRole('textbox'), { key: 'Escape' })
      const other = getByRole('button', { name: 'Walk up, plays, edited' })
      fireEvent.pointerDown(other, { pointerType: 'mouse' })
      act(() => { vi.advanceTimersByTime(PATTERN_NAME_HOLD_MS + 10) })
      expect(queryByRole('textbox')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('Ctrl+R or F2 names the pad picked last, without reloading; Escape leaves the name as it was', () => {
    const onRename = vi.fn()
    const { getByRole, queryByRole } = render(<PatternPads pads={pads} selected={5} onPick={() => {}} onRename={onRename} />)
    const pad = getByRole('button', { name: 'Walk up, plays, edited' })
    // The browser's reload is held back: the key was taken.
    expect(fireEvent.keyDown(pad, { key: 'r', ctrlKey: true })).toBe(false)
    const field = getByRole('textbox', { name: 'Name of pattern 5' }) as HTMLInputElement
    fireEvent.change(field, { target: { value: 'Other' } })
    fireEvent.keyDown(field, { key: 'Escape' })
    expect(onRename).not.toHaveBeenCalled()
    expect(queryByRole('textbox')).toBeNull()
    fireEvent.keyDown(pad, { key: 'F2' })
    fireEvent.change(getByRole('textbox', { name: 'Name of pattern 5' }), { target: { value: 'Bass two' } })
    fireEvent.keyDown(getByRole('textbox'), { key: 'Enter' })
    expect(onRename.mock.calls).toEqual([[5, 'Bass two']])
    // While a name is typed, Ctrl+R still reloads nothing.
    fireEvent.keyDown(pad, { key: 'F2' })
    expect(fireEvent.keyDown(getByRole('textbox'), { key: 'r', ctrlKey: true })).toBe(false)
    fireEvent.keyDown(getByRole('textbox'), { key: 'Escape' })
    // ⌘R is the browser's, and a plain r is a letter.
    expect(fireEvent.keyDown(pad, { key: 'r', metaKey: true })).toBe(true)
    expect(fireEvent.keyDown(pad, { key: 'r' })).toBe(true)
    expect(queryByRole('textbox')).toBeNull()
  })

  it('with no pad picked yet, Ctrl+R names nothing and reloads nothing', () => {
    const { getByRole, queryByRole } = render(<PatternPads pads={pads} onPick={() => {}} onRename={() => {}} />)
    expect(fireEvent.keyDown(getByRole('button', { name: 'Walk up, plays, edited' }), { key: 'r', ctrlKey: true })).toBe(false)
    expect(queryByRole('textbox')).toBeNull()
  })

  it('without a rename the pads take no name, by any gesture', () => {
    const { getByRole, queryByRole } = render(<PatternPads pads={pads} selected={3} onPick={() => {}} />)
    const pad = getByRole('button', { name: 'Walk up, plays, edited' })
    fireEvent.doubleClick(pad)
    fireEvent.keyDown(pad, { key: 'F2' })
    expect(queryByRole('textbox')).toBeNull()
  })

  it('a ring keeps its spokes apart at 32 steps', () => {
    const { container } = render(<PatternRing steps={steps(32)} />)
    const width = Number(container.querySelector('path')!.getAttribute('stroke-width'))
    expect(width).toBeLessThan((2 * Math.PI * 22) / 32)
    expect(width).toBeGreaterThan(2)
  })
})

describe('StepLanes with Euclid', () => {
  const euclid = (patch: Partial<StepEuclid> = {}): StepEuclid => ({ on: false, row: euclidRhythm(5, 8, 0), hits: 5, rotate: 0, mutate: 30, ...patch })
  const lane = (id: string, onEuclid?: () => void) => ({ id, label: id, values: Array.from({ length: 8 }, () => 50), min: 0, max: 100, length: null, onRandomize: () => {}, onEuclid })
  const lanes = (e: StepEuclid, patch: Partial<React.ComponentProps<typeof StepLanes>> = {}) => (
    <StepLanes steps={8} loop={{ start: 0, length: 8 }} on={[true, false, false, false, true, false, false, false]} onOnChange={() => {}} lanes={[]} euclid={e} {...patch} />
  )

  it('keeps its settings on a line of their own, above the lanes, never among the rows', () => {
    const { container, getByRole } = render(lanes(euclid({ onToggle: () => {} }), { lanes: [lane('Pitch'), lane('Velocity')] }))
    const bar = container.querySelector('[data-slot="step-lanes-euclid-bar"]')!
    expect(bar.parentElement!.getAttribute('data-slot')).toBe('step-lanes-header')
    // Everything of Euclid's but the rows' own buttons sits on that line, before the ruler.
    expect(bar.compareDocumentPosition(container.querySelector('[data-slot="step-lanes-ruler"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    for (const name of ['Euclid', 'Mutate', 'Undo']) expect(bar.contains(getByRole('button', { name }))).toBe(true)
    expect(bar.querySelectorAll('[data-slot="knob"]').length + bar.querySelectorAll('[role="slider"]').length).toBeGreaterThanOrEqual(2)
    expect(container.querySelector('[data-slot="step-lanes-euclid-tools"]')).toBeNull()
  })

  it('gives each row a Euclid button beside its dice, which writes the rhythm into that row', () => {
    const onEuclidOn = vi.fn()
    const pitch = vi.fn()
    const { getByRole, queryByRole } = render(lanes(euclid(), { onEuclidOn, onRandomizeOn: () => {}, lanes: [lane('Pitch', pitch), lane('Velocity')] }))
    fireEvent.click(getByRole('button', { name: 'Euclid: write the rhythm into On' }))
    fireEvent.click(getByRole('button', { name: 'Euclid: write the rhythm into Pitch · again for the next shape' }))
    expect([onEuclidOn.mock.calls.length, pitch.mock.calls.length]).toEqual([1, 1])
    // A lane without the action has no button.
    expect(queryByRole('button', { name: /write the rhythm into Velocity/ })).toBeNull()
  })

  it('live on the On row: the stored row dims and the rhythm shows under it; Mutate rests meanwhile', () => {
    const onToggle = vi.fn()
    const onMutate = vi.fn()
    const { container, getByRole, queryByText, rerender } = render(lanes(euclid({ onToggle, onMutate })))
    expect(container.querySelector('[data-slot="step-lanes-euclid"]')).toBeNull()
    fireEvent.click(getByRole('button', { name: 'Euclid' }))
    expect(onToggle).toHaveBeenCalledWith(true)
    fireEvent.click(getByRole('button', { name: 'Mutate' }))
    expect(onMutate).toHaveBeenCalledTimes(1)
    rerender(lanes(euclid({ on: true, onToggle, onMutate })))
    expect(queryByText('On, stored')).not.toBeNull()
    expect(queryByText('Euclid plays')).not.toBeNull()
    // Its row keeps the other rows' places: the same side column, nothing of its own beside it.
    expect(container.querySelectorAll('[data-slot="step-lanes-side"]').length).toBeGreaterThanOrEqual(2)
    expect(container.querySelector<HTMLElement>('[data-slot="step-lanes-on"]')!.style.opacity).toBe('0.4')
    expect(container.querySelectorAll('[data-slot="step-lanes-euclid"] > span')).toHaveLength(8)
    expect(getByRole('button', { name: 'Euclid on' }).getAttribute('aria-pressed')).toBe('true')
    expect((getByRole('button', { name: 'Mutate' }) as HTMLButtonElement).disabled).toBe(true)
    expect((getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('shows a header over the lanes, and a body in their place with the footer kept', () => {
    const { container, queryByText } = render(
      <StepLanes steps={8} loop={{ start: 0, length: 8 }} on={[]} lanes={[]} header={<span>head</span>} body={<span>pads</span>} footer={<span>foot</span>} />,
    )
    expect(queryByText('head')).not.toBeNull()
    expect(queryByText('pads')).not.toBeNull()
    expect(queryByText('foot')).not.toBeNull()
    expect(container.querySelector('[data-slot="step-lanes-ruler"]')).toBeNull()
  })
})

describe('ShiftButton', () => {
  const setup = () => {
    const held = vi.fn()
    const latch = vi.fn()
    const view = render(<ShiftButton on={false} onHeldChange={held} onLatch={latch} />)
    return { held, latch, button: view.getByRole('button', { name: 'Shift' }), ...view }
  }
  it('is held while it is pressed, and let go when the press is cancelled or its capture lost', () => {
    const { held, latch, button } = setup()
    const now = vi.spyOn(performance, 'now')
    now.mockReturnValue(1000)
    fireEvent.pointerDown(button)
    expect(held).toHaveBeenLastCalledWith(true)
    now.mockReturnValue(1000 + SHIFT_TAP_MS + 200)
    fireEvent.pointerUp(button)
    expect(held).toHaveBeenLastCalledWith(false)
    // Held that long, it was no tap: nothing latches.
    expect(latch).not.toHaveBeenCalled()
    fireEvent.pointerDown(button)
    fireEvent.pointerCancel(button)
    expect(held).toHaveBeenLastCalledWith(false)
    fireEvent.pointerDown(button)
    fireEvent.lostPointerCapture(button)
    expect(held).toHaveBeenLastCalledWith(false)
    expect(latch).not.toHaveBeenCalled()
    now.mockRestore()
  })
  it('latches on a short tap, and on Enter or Space from the keyboard', () => {
    const { latch, button } = setup()
    const now = vi.spyOn(performance, 'now')
    now.mockReturnValue(1000)
    fireEvent.pointerDown(button)
    now.mockReturnValue(1000 + SHIFT_TAP_MS - 100)
    fireEvent.pointerUp(button)
    expect(latch).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(button, { key: 'Enter' })
    fireEvent.keyDown(button, { key: ' ' })
    expect(latch).toHaveBeenCalledTimes(3)
    fireEvent.keyDown(button, { key: 'a' })
    expect(latch).toHaveBeenCalledTimes(3)
    now.mockRestore()
  })
  it('a key held down flips the latch once, and a button taken away under the finger lets go', () => {
    const { held, latch, button, unmount } = setup()
    fireEvent.keyDown(button, { key: 'Enter' })
    fireEvent.keyDown(button, { key: 'Enter', repeat: true })
    fireEvent.keyDown(button, { key: 'Enter', repeat: true })
    expect(latch).toHaveBeenCalledTimes(1)
    fireEvent.pointerDown(button)
    expect(held).toHaveBeenLastCalledWith(true)
    unmount()
    expect(held).toHaveBeenLastCalledWith(false)
    // One never held says nothing when it goes.
    const other = setup()
    other.unmount()
    expect(other.held).not.toHaveBeenCalled()
  })
  it('a right click is no press: nothing held, nothing latched', () => {
    const { held, latch, button } = setup()
    fireEvent.pointerDown(button, { button: 2 })
    fireEvent.pointerUp(button, { button: 2 })
    expect(held).not.toHaveBeenCalled()
    expect(latch).not.toHaveBeenCalled()
  })
  it('is lit while Shift is on, wherever it is held', () => {
    const { rerender, getByRole } = render(<ShiftButton on={false} onHeldChange={() => {}} onLatch={() => {}} />)
    expect(getByRole('button', { name: 'Shift' }).getAttribute('aria-pressed')).toBe('false')
    rerender(<ShiftButton on onHeldChange={() => {}} onLatch={() => {}} />)
    expect(getByRole('button', { name: 'Shift' }).getAttribute('aria-pressed')).toBe('true')
  })
})
