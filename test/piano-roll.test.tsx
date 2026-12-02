import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render } from '@testing-library/react'
import {
  AutomationLane,
  PianoRoll,
  applyNoteAction,
  barBeatSixteenth,
  barsBeatsLength,
  clipExtent,
  duplicateAfter,
  insertLaneShape,
  laneValueAt,
  shapeRange,
  stepsToNotes,
  visibleRows,
  type AutomationLaneValue,
  type ClipNote,
} from '../src/react/timeline'
import { ActionButtonGroup } from '../src/react/action-button-group'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

const note = (id: string, pitch: number, start: number, length = 1, velocity = 100): ClipNote => ({ id, pitch, start, length, velocity })

/** jsdom does no layout: give an element a box so pointer maths has something to read. */
function box(el: Element, width: number, height: number) {
  ;(el as HTMLElement).getBoundingClientRect = () => ({ left: 0, top: 0, right: width, bottom: height, width, height, x: 0, y: 0, toJSON() {} }) as DOMRect
}
const down = (el: Element, x: number, y: number, init: PointerEventInit = {}) => fireEvent.pointerDown(el, { clientX: x, clientY: y, button: 0, pointerId: 1, ...init })
const move = (x: number, y: number, init: PointerEventInit = {}) => act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerId: 1, ...init })) })
const up = (x = 0, y = 0) => act(() => { window.dispatchEvent(new PointerEvent('pointerup', { clientX: x, clientY: y, pointerId: 1 })) })

describe('note model', () => {
  it('formats positions and lengths in bars', () => {
    expect(barBeatSixteenth(0)).toBe('1.1.1')
    expect(barBeatSixteenth(5.25)).toBe('2.2.2')
    expect(barsBeatsLength(16)).toBe('4.0.0')
    expect(barsBeatsLength(6.5)).toBe('1.2.2')
  })

  it('grows the extent to whole bars past the loop or the last note, never past the ceiling', () => {
    expect(clipExtent([], { start: 0, length: 16 })).toBe(16)
    expect(clipExtent([note('a', 60, 17, 2)], { start: 0, length: 16 })).toBe(20)
    expect(clipExtent([], { start: 4000, length: 500 })).toBe(4096)
  })

  it('runs the edit actions on the targets only', () => {
    const notes = [note('a', 60, 0, 1), note('b', 64, 2, 1), note('c', 67, 4, 1)]
    expect(applyNoteAction(notes, ['a', 'b'], 'up').map((n) => n.pitch)).toEqual([61, 65, 67])
    expect(applyNoteAction(notes, ['a', 'b', 'c'], 'invert').map((n) => n.pitch)).toEqual([67, 63, 60])
    expect(applyNoteAction(notes, ['a', 'b', 'c'], 'reverse').map((n) => n.start)).toEqual([4, 2, 0])
    expect(applyNoteAction(notes, ['a', 'b'], 'legato').map((n) => n.length)).toEqual([2, 1, 1])
    expect(applyNoteAction([note('a', 60, 0.3)], ['a'], 'quantize', { step: 0.25 })[0].start).toBe(0.25)
    expect(applyNoteAction(notes, ['a'], 'humanize', { random: () => 1 })[0].velocity).toBe(112)
  })

  it('duplicates after the span, folds rows, reads steps', () => {
    let i = 0
    const copies = duplicateAfter([note('a', 60, 0, 1), note('b', 62, 1, 1)], ['a', 'b'], { makeId: () => `x${i++}` })
    expect(copies.map((n) => n.start)).toEqual([2, 3])
    expect(visibleRows([note('a', 60, 0), note('b', 64, 1)], [50, 70], true)).toEqual([64, 60])
    expect(visibleRows([], [60, 62], false)).toEqual([62, 61, 60])
    expect(stepsToNotes([{ pitch: 60 }, { pitch: 62, active: false }, { pitch: 64, duration: 2 }], 0.25, () => 'n').map((n) => [n.start, n.length])).toEqual([[0, 0.25], [0.5, 0.5]])
  })
})

describe('PianoRoll', () => {
  const setup = (props: Partial<React.ComponentProps<typeof PianoRoll>> = {}) => {
    const onNotesChange = vi.fn()
    const onNotesCommit = vi.fn()
    const utils = render(<PianoRoll notes={[note('a', 60, 0, 1)]} loop={{ start: 0, length: 16 }} onNotesChange={onNotesChange} onNotesCommit={onNotesCommit} compact={false} makeNoteId={() => 'new'} {...props} />)
    const grid = utils.container.querySelector('[data-slot="piano-roll-grid"]')!
    box(grid, 800, 288) // 16 beats → 50 px a beat; rows 50 … 73 → 24 rows of 12 px
    return { ...utils, grid, onNotesChange, onNotesCommit }
  }

  it('draws a note one grid step long and commits it on release', () => {
    const { grid, onNotesChange, onNotesCommit } = setup({ defaultMode: 'draw' })
    down(grid, 101, 6) // beat 2.02, row 0 = 73
    expect(onNotesChange).toHaveBeenLastCalledWith(expect.arrayContaining([expect.objectContaining({ id: 'new', pitch: 73, start: 2, length: 0.25 })]), 'add')
    move(200, 6) // drag to beat 4: the length follows, snapped up
    expect(onNotesChange.mock.lastCall![0].find((n: ClipNote) => n.id === 'new').length).toBe(2)
    up()
    expect(onNotesCommit).toHaveBeenCalledTimes(1)
  })

  it('moves a note by grid steps and rows, then commits once', () => {
    const { grid, onNotesChange, onNotesCommit } = setup()
    down(grid, 20, 13 * 12 + 6) // the note at C4 (row 13), beat 0.4
    move(70, 12 * 12 + 6) // one beat right, one row up
    expect(onNotesChange).toHaveBeenLastCalledWith([expect.objectContaining({ id: 'a', pitch: 61, start: 1 })], 'move')
    up()
    expect(onNotesCommit).toHaveBeenCalledTimes(1)
  })

  it('deletes a note on a double press', () => {
    const { grid, onNotesCommit } = setup()
    down(grid, 20, 13 * 12 + 6)
    up()
    down(grid, 20, 13 * 12 + 6)
    expect(onNotesCommit).toHaveBeenLastCalledWith([], 'delete')
  })

  it('transposes the selection from the keyboard, and B switches the mode', () => {
    const { container, onNotesCommit } = setup({ selection: ['a'] })
    const root = container.querySelector('[data-slot="piano-roll"]')!
    fireEvent.keyDown(root, { key: 'ArrowUp', shiftKey: true })
    expect(onNotesCommit).toHaveBeenLastCalledWith([expect.objectContaining({ pitch: 72 })], 'move')
    fireEvent.keyDown(root, { key: 'b' })
    expect(container.querySelector('[aria-label="Draw notes (B)"]')?.getAttribute('aria-pressed')).toBe('true')
  })

  it('opens on Select: a single press on empty space adds nothing, a double press adds a note', () => {
    const { grid, onNotesChange, onNotesCommit } = setup()
    down(grid, 101, 6)
    up(101, 6)
    expect(onNotesChange).not.toHaveBeenCalled()
    down(grid, 101, 6)
    expect(onNotesChange).toHaveBeenLastCalledWith(expect.arrayContaining([expect.objectContaining({ id: 'new', pitch: 73, start: 2, length: 0.25 })]), 'add')
    up(101, 6)
    expect(onNotesCommit).toHaveBeenCalledTimes(1)
  })

  it('in Draw, a press on a note removes it instead of moving it', () => {
    const { grid, onNotesCommit } = setup({ defaultMode: 'draw' })
    down(grid, 20, 13 * 12 + 6)
    expect(onNotesCommit).toHaveBeenLastCalledWith([], 'delete')
  })

  it('drags either edge for the length: the left one keeps the end where it is', () => {
    const { grid, onNotesChange } = setup({ notes: [note('a', 60, 1, 2)] }) // beats 1 … 3 → 50 … 150 px
    down(grid, 52, 13 * 12 + 6) // the start edge
    move(77, 13 * 12 + 6) // half a beat later
    expect(onNotesChange).toHaveBeenLastCalledWith([expect.objectContaining({ start: 1.5, length: 1.5 })], 'length')
    up()
    down(grid, 600, 6) // elsewhere first: two quick presses on one note are a double-click (delete)
    up(600, 6)
    down(grid, 148, 13 * 12 + 6) // the end edge
    move(198, 13 * 12 + 6) // a beat later
    expect(onNotesChange).toHaveBeenLastCalledWith([expect.objectContaining({ start: 1, length: 3 })], 'length')
    up()
  })

  it('shows what a press would do in the cursor', () => {
    const { grid } = setup({ notes: [note('a', 60, 1, 2)] })
    const hover = (x: number) => {
      fireEvent.pointerMove(grid, { clientX: x, clientY: 13 * 12 + 6, buttons: 0 })
      return (grid as HTMLElement).style.cursor
    }
    expect(hover(100)).toBe('grab')
    expect(hover(52)).toBe('ew-resize')
    expect(hover(148)).toBe('ew-resize')
    expect(hover(400)).toBe('default')
  })

  it('Shift + arrows change the length, 0 mutes, Cmd + C / V paste at the insert point', () => {
    const { container, grid, onNotesCommit } = setup({ selection: ['a'] })
    const root = container.querySelector('[data-slot="piano-roll"]')!
    fireEvent.keyDown(root, { key: 'ArrowRight', shiftKey: true })
    expect(onNotesCommit).toHaveBeenLastCalledWith([expect.objectContaining({ start: 0, length: 1.25 })], 'length')
    fireEvent.keyDown(root, { key: '0' })
    expect(onNotesCommit).toHaveBeenLastCalledWith([expect.objectContaining({ muted: true })], 'action')
    fireEvent.keyDown(root, { key: 'c', metaKey: true })
    down(grid, 400, 200) // a click on empty space after the copy: the insert point, beat 8
    up(400, 200)
    fireEvent.keyDown(root, { key: 'v', metaKey: true })
    expect(onNotesCommit).toHaveBeenLastCalledWith([expect.objectContaining({ id: 'a' }), expect.objectContaining({ id: 'new', pitch: 60, start: 8 })], 'add')
  })

  it('moves the playhead from readPosition without rendering the notes again', () => {
    let beat = 4
    const { container } = setup({ readPosition: () => beat, playing: false })
    const head = container.querySelector('[data-slot="piano-roll-grid"] [data-slot="piano-roll-playhead"]') as HTMLElement
    expect(head.style.left).toBe('25%')
    expect(head.style.visibility).toBe('visible')
    beat = 40 // past the clip: hidden
    // Any render places it again: a drag down the ruler zooms in.
    const ruler = container.querySelector('[data-slot="piano-roll-zoom-row"]')!
    box(ruler, 800, 16)
    down(ruler, 400, 0)
    move(400, 40)
    up()
    expect(head.style.visibility).toBe('hidden')
  })

  it('moves the playhead on a seek while stopped, with no render from the host', async () => {
    let beat = 4
    const { container } = setup({ readPosition: () => beat, onSeek: (b) => { beat = b } })
    const row = container.querySelector('[data-slot="piano-roll-seek-row"]')!
    box(row, 800, 28)
    down(row, 400, 10)
    up(400, 10)
    await act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))))
    const head = container.querySelector('[data-slot="piano-roll-grid"] [data-slot="piano-roll-playhead"]') as HTMLElement
    expect(head.style.left).toBe('50%')
  })

  it('a marquee does not move the insert point: paste goes right after what was copied', () => {
    const { container, grid, onNotesCommit } = setup({ selection: ['a'] })
    const root = container.querySelector('[data-slot="piano-roll"]')!
    down(grid, 400, 200) // a marquee from beat 8
    move(500, 250)
    up(500, 250)
    fireEvent.keyDown(root, { key: 'c', metaKey: true })
    fireEvent.keyDown(root, { key: 'v', metaKey: true })
    expect(onNotesCommit.mock.lastCall![0].find((n: ClipNote) => n.id === 'new').start).toBe(1)
  })

  it('shows the note lane only when its toolbar button asks for it: the grid keeps the room', () => {
    const { container } = setup({ notes: [note('a', 60, 0, 4, 100)] })
    expect(container.querySelector('[data-slot="piano-roll-lane"]')).toBeNull()
    fireEvent.click(container.querySelector('[aria-label^="Show the lane"]')!)
    expect(container.querySelector('[data-slot="piano-roll-lane"]')).not.toBeNull()
    fireEvent.click(container.querySelector('[role="tab"][aria-selected="false"]')!)
    expect(container.querySelector('[role="tab"][aria-selected="true"]')!.textContent).toBe('Release')
  })

  it('the lane grabs a note anywhere along its length, as its arrow is drawn', () => {
    const { container, onNotesChange } = setup({ notes: [note('a', 60, 0, 4, 100)] })
    fireEvent.click(container.querySelector('[aria-label^="Show the lane"]')!)
    const lane = container.querySelector('[data-slot="piano-roll-lane"]')!
    box(lane, 800, 72)
    down(lane, 175, 36) // beat 3.5, half way up
    expect(onNotesChange).toHaveBeenLastCalledWith([expect.objectContaining({ velocity: 64 })], 'lane')
  })

  it('follows readPosition while stopped too, on a timer and without a render', () => {
    vi.useFakeTimers()
    try {
      let beat = 4
      const { container } = setup({ readPosition: () => beat })
      const head = container.querySelector('[data-slot="piano-roll-grid"] [data-slot="piano-roll-playhead"]') as HTMLElement
      expect(head.style.left).toBe('25%')
      beat = 12 // moved from elsewhere (a room)
      act(() => { vi.advanceTimersByTime(150) })
      expect(head.style.left).toBe('75%')
    } finally {
      vi.useRealTimers()
    }
  })

  it('0 and Cmd + U act on every note with nothing selected, as their Edit buttons do; Alt + arrows move a bar', () => {
    const { container, onNotesCommit } = setup({ notes: [note('a', 60, 0.3, 1), note('b', 62, 2, 1)] })
    const root = container.querySelector('[data-slot="piano-roll"]')!
    fireEvent.keyDown(root, { key: '0' })
    expect(onNotesCommit.mock.lastCall![0].every((n: ClipNote) => n.muted)).toBe(true)
    fireEvent.keyDown(root, { key: 'u', metaKey: true })
    expect(onNotesCommit.mock.lastCall![0][0].start).toBe(0.25)
    const one = setup({ selection: ['a'] })
    const root2 = one.container.querySelector('[data-slot="piano-roll"]')!
    fireEvent.keyDown(root2, { key: 'ArrowRight', altKey: true })
    expect(one.onNotesCommit).toHaveBeenLastCalledWith([expect.objectContaining({ start: 4 })], 'move')
  })

  it('two quick drags on an edge stay two resizes; a double-click on the body still deletes', () => {
    const { grid, onNotesCommit } = setup({ notes: [note('a', 60, 1, 2)] })
    down(grid, 148, 13 * 12 + 6)
    up()
    down(grid, 148, 13 * 12 + 6)
    expect(onNotesCommit).not.toHaveBeenCalledWith([], 'delete')
    up()
  })

  it('a new copy pastes right after itself, not at an old click', () => {
    const { container, grid, onNotesCommit } = setup({ selection: ['a'] })
    const root = container.querySelector('[data-slot="piano-roll"]')!
    down(grid, 400, 200) // an old click at beat 8
    up(400, 200)
    fireEvent.keyDown(root, { key: 'c', metaKey: true })
    fireEvent.keyDown(root, { key: 'v', metaKey: true })
    expect(onNotesCommit.mock.lastCall![0].find((n: ClipNote) => n.id === 'new').start).toBe(1)
  })

  it('lights the notes under the playhead while playing', () => {
    const { container } = setup({ position: 0.5, playing: true })
    const n = container.querySelector('[data-note-id="a"]') as HTMLElement
    expect(n.style.getPropertyValue('--pr-sound')).toBe('var(--foreground)')
  })

  it('asks the host to toggle the loop on a tap of the band, and seeks on the seek row', () => {
    const onLoopToggle = vi.fn()
    const onSeek = vi.fn()
    const { container } = setup({ onLoopToggle, onSeek })
    const row = container.querySelector('[data-slot="piano-roll-loop-row"]')!
    box(row, 800, 28)
    const band = container.querySelector('[data-slot="piano-roll-loop"]')!
    down(band, 300, 10)
    up(300, 10)
    expect(onLoopToggle).toHaveBeenCalledTimes(1)
    down(row, 400, 10) // a tap on the loop row's empty space: no seek there any more
    up(400, 10)
    expect(onSeek).not.toHaveBeenCalled()
    const seekRow = container.querySelector('[data-slot="piano-roll-seek-row"]')!
    box(seekRow, 800, 24)
    down(seekRow, 400, 10)
    up(400, 10)
    expect(onSeek).toHaveBeenCalledWith(8)
  })

  it('zooms time by dragging the zoom row down, and fits on a double-click', () => {
    const { container } = setup()
    const zoom = container.querySelector('[data-slot="piano-roll-zoom-row"]')!
    box(zoom, 800, 16)
    expect(container.querySelector('[data-slot="piano-roll-scrollbar"]')).toBeNull()
    down(zoom, 400, 8)
    move(400, 108) // down: in
    up(400, 108)
    expect(container.querySelector('[data-slot="piano-roll-scrollbar"]')).not.toBeNull()
    fireEvent.doubleClick(zoom)
    expect(container.querySelector('[data-slot="piano-roll-scrollbar"]')).toBeNull()
  })

  it("opens on a track's whole length, zoomed out, and fits again when the length changes", () => {
    const { container } = setup({ length: 64 })
    const scrollbar = (c: Element) => c.querySelector('[data-slot="piano-roll-scrollbar"]')
    expect(scrollbar(container)).toBeNull()
    // Compact opens on 8 beats of 16; a placeholder length before the track loads, then the real one,
    // then a zoom in by hand and a longer track: each new length shows all of it.
    const props = { notes: [note('a', 60, 0, 1)], loop: { start: 0, length: 16 }, makeNoteId: () => 'new' }
    const late = render(<PianoRoll {...props} compact length={0} />)
    expect(scrollbar(late.container)).not.toBeNull()
    late.rerender(<PianoRoll {...props} compact length={0.002} />)
    late.rerender(<PianoRoll {...props} compact length={64} />)
    expect(scrollbar(late.container)).toBeNull()
    // A phone has no zoom buttons: dragging the ruler down zooms in.
    const ruler = late.container.querySelector('[data-slot="piano-roll-zoom-row"]') as HTMLElement
    fireEvent.pointerDown(ruler, { button: 0, clientX: 40, clientY: 10, pointerId: 1 })
    fireEvent.pointerMove(ruler, { clientX: 40, clientY: 70, pointerId: 1 })
    fireEvent.pointerUp(ruler, { clientX: 40, clientY: 70, pointerId: 1 })
    expect(scrollbar(late.container)).not.toBeNull()
    late.rerender(<PianoRoll {...props} compact length={400} />)
    expect(scrollbar(late.container)).toBeNull()
  })

  it('accepts no edits when read-only or disabled', () => {
    const { grid, onNotesChange } = setup({ readOnly: true })
    down(grid, 101, 6)
    expect(onNotesChange).not.toHaveBeenCalled()
  })

  it('pans with its scrollbar once zoomed in, and shows none while everything fits', () => {
    const { container } = setup()
    expect(container.querySelector('[data-slot="piano-roll-scrollbar"]')).toBeNull()
    // Zoom in by dragging the ruler down (16 → ~7 beats in view of 16).
    const ruler = container.querySelector('[data-slot="piano-roll-zoom-row"]')!
    box(ruler, 800, 16)
    down(ruler, 400, 0)
    move(400, 70)
    up()
    const bar = container.querySelector('[data-slot="piano-roll-scrollbar"]')!
    expect(bar).not.toBeNull()
    box(bar, 800, 10)
    const before = Number(bar.getAttribute('aria-valuenow'))
    down(bar, 790, 5) // press the track's far end: the view jumps there
    up()
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThan(before)
  })

  it('ends every note it lets you hear: a drawn note, a pressed note, a tapped key', () => {
    const onAudition = vi.fn()
    const { grid, container } = setup({ onAudition })
    const balanced = () => {
      const on = onAudition.mock.calls.filter(([, , o]) => o).map(([p]) => p)
      const off = onAudition.mock.calls.filter(([, , o]) => !o).map(([p]) => p)
      expect(off.sort()).toEqual(on.sort())
    }
    down(grid, 101, 6) // draw
    move(200, 6)
    up()
    balanced()
    down(grid, 20, 13 * 12 + 6) // press and drag the C4 note up two rows
    move(20, 11 * 12 + 6)
    up()
    balanced()
    const keys = container.querySelector('[data-slot="piano-roll-keys"]')!
    box(keys, 56, 288)
    down(keys, 10, 6)
    up(10, 6)
    balanced()
    expect(onAudition.mock.calls.length).toBeGreaterThanOrEqual(6)
  })

  it('lets the stage show through below a solid surface', () => {
    const { container } = setup({ surface: 'glass' })
    const root = container.querySelector('[data-slot="piano-roll"]') as HTMLElement
    expect(root.className).toContain('surface-glass')
    expect(root.style.background).toBe('')
  })

  it('hides the Envelopes tab with nothing to automate', () => {
    const { queryByText } = setup()
    expect(queryByText('Envelopes')).toBeNull()
  })
})

describe('AutomationLane', () => {
  const lane = (patch: Partial<AutomationLaneValue> = {}): AutomationLaneValue => ({ keyframes: [], shape: 'line', linked: true, ...patch })
  const mount = (props: Partial<React.ComponentProps<typeof AutomationLane>> = {}) => {
    const onChange = vi.fn()
    const onCommit = vi.fn()
    const utils = render(<AutomationLane value={lane()} onChange={onChange} onCommit={onCommit} origin={0} view={16} extent={16} gridStep={0.25} height={200} {...props} />)
    const plot = utils.container.querySelector('[data-slot="automation-lane-plot"]')!
    box(plot, 800, 200)
    return { ...utils, plot, onChange, onCommit }
  }

  it('adds a point on empty space, snapped, and commits on release', () => {
    const { plot, onChange, onCommit } = mount()
    down(plot, 103, 50) // beat 2.06 → 2, value 0.75
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ keyframes: [{ t: 2, value: 0.75 }] }))
    up()
    expect(onCommit).toHaveBeenCalledTimes(1)
  })

  it('snaps a toggle lane to on and off', () => {
    const { plot, onChange } = mount({ control: { id: 't', label: 'Toggle X', group: 'Toggles', binary: true } })
    down(plot, 100, 80) // value 0.6 → on
    expect(onChange.mock.lastCall![0].keyframes[0].value).toBe(1)
  })

  it('bends a segment by its midpoint handle', () => {
    const { plot, onChange } = mount({ value: lane({ keyframes: [{ t: 0, value: 0 }, { t: 8, value: 1 }] }) })
    down(plot, 200, 100) // the midpoint of the line: beat 4, value 0.5
    move(200, 150) // pull it down: a slow start
    expect(onChange.mock.lastCall![0].keyframes[0].curve).toBeGreaterThan(0)
  })

  it('reads values through its own length when unlinked, and fills shapes over the right range', () => {
    const own = lane({ linked: false, lengthBeats: 4, keyframes: [{ t: 0, value: 0 }, { t: 2, value: 1 }] })
    expect(laneValueAt(own, 6)).toBe(1)
    expect(shapeRange(own, null, { start: 0, length: 16 })).toEqual({ from: 0, to: 4, source: 'lane' })
    expect(shapeRange(lane(), null, { start: 4, length: 8 })).toEqual({ from: 4, to: 12, source: 'loop' })
    expect(insertLaneShape(lane(), 'sawUp', { from: 0, to: 4 }, 2).keyframes).toHaveLength(4)
  })
})

describe('ActionButtonGroup, labeled', () => {
  it('puts the short word under each icon and a glyph in place of an icon', () => {
    const { getByLabelText } = render(
      <ActionButtonGroup labeled expandable options={[{ value: 'draw', label: 'Draw notes', short: 'Draw' }, { value: 'x2', label: 'Twice as long', short: 'Longer', glyph: '×2', kind: 'action' }]} />,
    )
    expect(getByLabelText('Draw notes').textContent).toBe('Draw')
    expect(getByLabelText('Twice as long').textContent).toBe('×2Longer')
  })

  it('shows the caption and the value on a collapsed trigger', () => {
    const { container } = render(<ActionButtonGroup labeled caption="Grid" triggerText="1/16" options={[{ value: '1/16', label: '1/16' }]} />)
    expect(container.querySelector('[data-slot="action-button-group-trigger"]')?.textContent).toBe('1/16Grid')
  })
})

describe('PianoRoll caption', () => {
  it('names what it edits in the middle of its first row, with the host icon in place of the dot', () => {
    const { container } = render(
      <PianoRoll notes={[]} loop={{ start: 0, length: 16 }} compact={false} caption="EW:I · Clip 1" captionIcon={<svg data-testid="glyph" />}
        surfaces={{ options: [{ value: 'roll', label: 'Piano roll' }, { value: 'steps', label: 'Steps' }], value: 'roll', onChange: () => {} }} />,
    )
    const centre = container.querySelector('[data-slot="piano-roll-head-center"]')!
    expect(centre.querySelector('[data-slot="surface-caption"]')?.textContent).toBe('EW:I · Clip 1')
    expect(centre.querySelector('[data-slot="surface-caption-icon"] [data-testid="glyph"]')).not.toBeNull()
  })
})
