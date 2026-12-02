/**
 * DataList — the composed detail view.
 *
 * What is under test is the behaviour a consumer would otherwise re-invent and get subtly wrong:
 * which direction a header click sorts, what a shift-click actually covers once the list has been
 * re-sorted (the visible order, not the source order), that a collapsed group takes its rows out of
 * range selection with it, and that a destructive bulk action cannot fire without a confirmation.
 */
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'

import { DataList, type DataListColumn } from '../src/react/data-list'

type File = { id: string; name: string; collection: string; mb: number }

const FILES: File[] = [
  { id: 'a', name: 'river-mouth-dawn.wav', collection: 'Slow water', mb: 48.2 },
  { id: 'b', name: 'reeds-shallow.aiff', collection: 'Slow water', mb: 31.7 },
  { id: 'c', name: 'hydrophone-noon.wav', collection: 'Slow water', mb: 96.4 },
  { id: 'd', name: 'ember-crackle.wav', collection: 'Fireside', mb: 12.4 },
  { id: 'e', name: 'night-chorus.flac', collection: 'Fireside', mb: 71.3 },
]

const COLUMNS: DataListColumn<File>[] = [
  { key: 'name', header: 'Name', cell: (f) => f.name, sortValue: (f) => f.name },
  { key: 'collection', header: 'Collection', cell: (f) => f.collection },
  { key: 'mb', header: 'Size', align: 'end', cell: (f) => `${f.mb} MB`, sortValue: (f) => f.mb },
]

function renderList(
  props: Partial<React.ComponentProps<typeof DataList<File>>> = {},
  /** Mount inside this element instead of a fresh one — for asserting what the list inherits. */
  container?: HTMLElement,
) {
  return render(
    <DataList<File>
      rows={FILES}
      columns={COLUMNS}
      rowId={(f) => f.id}
      layout="table"
      selectionMode="multiple"
      defaultSort={{ key: 'name', direction: 'asc' }}
      aria-label="Local files"
      {...props}
    />,
    container ? { container } : undefined,
  )
}

/** Row names in the order they are painted. */
function renderedNames(): string[] {
  return screen
    .queryAllByRole('row')
    .filter((row) => row.dataset.slot === 'data-list-row')
    .map((row) => row.textContent ?? '')
    .map((text) => text.replace(/\s+/g, ' ').trim())
}

const header = (label: string) => screen.getByRole('button', { name: new RegExp(label) })

/** The id of the row the keyboard cursor starts on — first row in painted order. */
function navigableFirstId(): string {
  const first = screen
    .getAllByRole('row')
    .filter((row) => row.dataset.slot === 'data-list-row')[0]
  const name = first.textContent ?? ''
  return FILES.find((f) => name.includes(f.name))!.id
}

describe('DataList sorting', () => {
  it('leaves rows in the order they were given when no sort is asked for', () => {
    // A consumer that ordered its own rows (recency, a server ranking) keeps that order.
    renderList({ defaultSort: undefined })
    expect(renderedNames()[0]).toContain('river-mouth-dawn.wav')
    fireEvent.click(header('Name'))
    expect(renderedNames()[0]).toContain('ember-crackle.wav')
  })

  it('opens on defaultSort when one is given', () => {
    renderList()
    expect(renderedNames()[0]).toContain('ember-crackle.wav')
  })

  it('empty cells sort last in both directions', () => {
    const rows: File[] = [
      { id: 'x', name: 'has-one.wav', collection: 'Slow water', mb: 1 },
      { id: 'y', name: 'blank.wav', collection: '', mb: 2 },
    ]
    const columns: DataListColumn<File>[] = [
      { key: 'name', header: 'Name', cell: (f) => f.name },
      {
        key: 'collection',
        header: 'Collection',
        cell: (f) => f.collection,
        // An absent value, not an empty string — the blank is not the smallest value, it is missing.
        sortValue: (f) => f.collection || null,
      },
    ]
    renderList({ rows, columns, defaultSort: { key: 'collection', direction: 'asc' } })
    expect(renderedNames().at(-1)).toContain('blank.wav')
    fireEvent.click(header('Collection'))
    expect(renderedNames().at(-1)).toContain('blank.wav')
  })

  it('reverses only when the same header is clicked again', () => {
    renderList()
    fireEvent.click(header('Size'))
    expect(renderedNames()[0]).toContain('ember-crackle.wav') // 12.4 — smallest first
    fireEvent.click(header('Size'))
    expect(renderedNames()[0]).toContain('hydrophone-noon.wav') // 96.4 — largest first
    fireEvent.click(header('Name'))
    // A different column starts ascending rather than inheriting the previous direction.
    expect(renderedNames()[0]).toContain('ember-crackle.wav')
  })

  it('reports the active column and direction through aria-sort', () => {
    renderList()
    fireEvent.click(header('Size'))
    const columns = screen.getAllByRole('columnheader')
    const size = columns.find((c) => c.textContent?.includes('Size'))!
    const name = columns.find((c) => c.textContent?.includes('Name'))!
    expect(size.getAttribute('aria-sort')).toBe('ascending')
    expect(name.getAttribute('aria-sort')).toBe('none')
    fireEvent.click(header('Size'))
    expect(size.getAttribute('aria-sort')).toBe('descending')
  })

  it('leaves a column with no sortValue as plain text, not a button', () => {
    renderList()
    expect(screen.queryByRole('button', { name: /Collection/ })).toBeNull()
  })
})

describe('DataList selection', () => {
  it('shift-click takes the range in the order on screen, not the source order', () => {
    const onSelectedChange = vi.fn()
    renderList({ onSelectedChange })
    fireEvent.click(header('Size')) // 12.4, 31.7, 48.2, 71.3, 96.4 → d, b, a, e, c
    const rows = screen.getAllByRole('row').filter((r) => r.dataset.slot === 'data-list-row')
    fireEvent.click(rows[0])
    fireEvent.click(rows[2], { shiftKey: true })
    expect(onSelectedChange).toHaveBeenLastCalledWith(expect.arrayContaining(['d', 'b', 'a']))
    expect(onSelectedChange.mock.calls.at(-1)![0]).toHaveLength(3)
  })

  it('a collapsed group takes its rows out of a range with it', () => {
    const onSelectedChange = vi.fn()
    renderList({
      grouping: {
        groupOf: (f) => ({ key: f.collection, label: f.collection }),
        defaultCollapsed: ['Slow water'],
      },
      onSelectedChange,
    })
    const rows = screen.getAllByRole('row').filter((r) => r.dataset.slot === 'data-list-row')
    expect(rows).toHaveLength(2) // only Fireside is open
    fireEvent.click(rows[0])
    fireEvent.click(rows[1], { shiftKey: true })
    expect(onSelectedChange.mock.calls.at(-1)![0].sort()).toEqual(['d', 'e'])
  })

  it('single means single even when the ids handed in say otherwise', () => {
    renderList({ selectionMode: 'single', defaultSelected: ['a', 'b'] })
    const selected = screen
      .getAllByRole('row')
      .filter((row) => row.getAttribute('aria-selected') === 'true')
    expect(selected).toHaveLength(1)
  })

  it('a double click opens a row and leaves it selected', () => {
    const onRowActivate = vi.fn()
    const onSelectedChange = vi.fn()
    renderList({ onRowActivate, onSelectedChange })
    const row = screen.getAllByRole('row').filter((r) => r.dataset.slot === 'data-list-row')[0]
    // The browser sends click(detail 1), click(detail 2), dblclick. The second click must not
    // undo what the first one selected.
    fireEvent.click(row, { detail: 1 })
    fireEvent.click(row, { detail: 2 })
    fireEvent.doubleClick(row)
    expect(onRowActivate).toHaveBeenCalledTimes(1)
    expect(onSelectedChange.mock.calls.at(-1)![0]).toHaveLength(1)
  })

  it('single selection replaces rather than accumulates', () => {
    const onSelectedChange = vi.fn()
    renderList({ selectionMode: 'single', onSelectedChange })
    const rows = screen.getAllByRole('row').filter((r) => r.dataset.slot === 'data-list-row')
    fireEvent.click(rows[0])
    fireEvent.click(rows[1])
    expect(onSelectedChange.mock.calls.at(-1)![0]).toHaveLength(1)
  })

  it('the header checkbox covers every row, including rows inside collapsed groups', () => {
    const onSelectedChange = vi.fn()
    renderList({
      grouping: {
        groupOf: (f) => ({ key: f.collection, label: f.collection }),
        defaultCollapsed: ['Slow water'],
      },
      onSelectedChange,
    })
    fireEvent.click(screen.getByLabelText('Select all'))
    expect(onSelectedChange.mock.calls.at(-1)![0]).toHaveLength(FILES.length)
  })

  it('space selects the row under the keyboard cursor and arrows move it', () => {
    const onSelectedChange = vi.fn()
    renderList({ onSelectedChange })
    const body = screen.getByRole('rowgroup')
    fireEvent.keyDown(body, { key: 'ArrowDown' })
    fireEvent.keyDown(body, { key: ' ' })
    // Ascending by name: ember, hydrophone, night, reeds, river → index 1 is hydrophone (id c).
    expect(onSelectedChange.mock.calls.at(-1)![0]).toEqual(['c'])
  })
})

describe('DataList compact selection', () => {
  const compactList = (props = {}) =>
    renderList({
      layout: 'compact',
      compact: { primary: (f: File) => f.name, secondary: (f: File) => f.collection },
      ...props,
    })

  const boxes = () => screen.queryAllByLabelText('Select row')

  it('shows checkboxes with nothing to discover by default', () => {
    compactList()
    expect(boxes()).toHaveLength(FILES.length)
    expect(screen.queryByRole('button', { name: 'Select' })).toBeNull()
  })

  it('"button" hides them behind Select, and Done puts them away again', () => {
    compactList({ compactSelection: 'button' })
    expect(boxes()).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Select' }))
    expect(boxes()).toHaveLength(FILES.length)
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(boxes()).toHaveLength(0)
  })

  it('"long-press" starts selecting on a held press, with that row picked', () => {
    vi.useFakeTimers()
    try {
      const onSelectedChange = vi.fn()
      compactList({ compactSelection: 'long-press', onSelectedChange })
      expect(boxes()).toHaveLength(0)
      // No way in and no way out is advertised until the press actually lands.
      expect(screen.queryByRole('button', { name: 'Select' })).toBeNull()

      const row = screen.getAllByRole('row').filter((r) => r.dataset.slot === 'data-list-row')[0]
      fireEvent.pointerDown(row, { clientX: 10, clientY: 10 })
      act(() => {
        vi.advanceTimersByTime(500)
      })
      expect(boxes()).toHaveLength(FILES.length)
      expect(onSelectedChange.mock.calls.at(-1)![0]).toHaveLength(1)
      expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })

  it('holding a row that is already selected keeps it selected', () => {
    vi.useFakeTimers()
    try {
      const onSelectedChange = vi.fn()
      compactList({
        compactSelection: 'long-press',
        defaultSelected: [FILES[0].id],
        onSelectedChange,
      })
      const row = screen
        .getAllByRole('row')
        .filter((r) => r.dataset.slot === 'data-list-row')
        .find((r) => r.textContent?.includes(FILES[0].name))!
      fireEvent.pointerDown(row, { clientX: 10, clientY: 10 })
      act(() => {
        vi.advanceTimersByTime(500)
      })
      // Entering selection mode must not deselect the very row that was held to get there.
      expect(row.getAttribute('aria-selected')).toBe('true')
    } finally {
      vi.useRealTimers()
    }
  })

  it('a press that becomes a drag disarms the long-press timer', () => {
    vi.useFakeTimers()
    try {
      const onSelectedChange = vi.fn()
      const drag = { onDragStart: vi.fn() }
      compactList({
        compactSelection: 'long-press',
        defaultSelected: [FILES[0].id],
        onSelectedChange,
        drag,
      })
      const row = screen
        .getAllByRole('row')
        .filter((r) => r.dataset.slot === 'data-list-row')
        .find((r) => !r.textContent?.includes(FILES[0].name))!
      // 9px is past the 8px drag activation but short of the 10px that cancels a long press.
      fireEvent.pointerDown(row, { button: 0, clientX: 100, clientY: 100, pointerId: 1 })
      fireEvent.pointerMove(row, { clientX: 109, clientY: 100, pointerId: 1 })
      expect(drag.onDragStart).toHaveBeenCalledTimes(1)
      const afterStart = onSelectedChange.mock.calls.length

      act(() => {
        vi.advanceTimersByTime(600)
      })
      // The timer must not fire: it holds a stale closure and would widen the selection under a
      // drag that has already told the consumer which rows it carries.
      expect(onSelectedChange.mock.calls.length).toBe(afterStart)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a press that turns into a scroll selects nothing', () => {
    vi.useFakeTimers()
    try {
      const onSelectedChange = vi.fn()
      compactList({ compactSelection: 'long-press', onSelectedChange })
      const row = screen.getAllByRole('row').filter((r) => r.dataset.slot === 'data-list-row')[0]
      fireEvent.pointerDown(row, { clientX: 10, clientY: 10 })
      fireEvent.pointerMove(row, { clientX: 10, clientY: 60 })
      act(() => {
        vi.advanceTimersByTime(500)
      })
      expect(boxes()).toHaveLength(0)
      expect(onSelectedChange).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('a row tap opens rather than selects when the consumer gave it somewhere to go', () => {
    const onRowActivate = vi.fn()
    const onSelectedChange = vi.fn()
    compactList({ onRowActivate, onSelectedChange })
    const row = screen.getAllByRole('row').filter((r) => r.dataset.slot === 'data-list-row')[0]
    fireEvent.click(row)
    expect(onRowActivate).toHaveBeenCalledTimes(1)
    expect(onSelectedChange).not.toHaveBeenCalled()
    // The checkbox is still the way to select it.
    fireEvent.click(boxes()[0])
    expect(onSelectedChange.mock.calls.at(-1)![0]).toHaveLength(1)
  })
})

describe('DataList keyboard ownership', () => {
  const grouped = (props = {}) =>
    renderList({
      grouping: {
        groupOf: (f: File) => ({ key: f.collection, label: f.collection }),
      },
      ...props,
    })

  it('Enter on a group header collapses it instead of selecting a row', () => {
    const onSelectedChange = vi.fn()
    grouped({ onSelectedChange })
    const toggle = screen.getByRole('button', { name: /Fireside/ })
    toggle.focus()
    fireEvent.keyDown(toggle, { key: 'Enter' })
    // fireEvent.keyDown does not synthesise the browser's click, so assert the list did NOT hijack it.
    expect(onSelectedChange).not.toHaveBeenCalled()
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(onSelectedChange).not.toHaveBeenCalled()
  })

  it('Space aimed at a row checkbox is left to the checkbox, not stolen by the list', () => {
    const onSelectedChange = vi.fn()
    grouped({ onSelectedChange })
    const box = screen.getAllByLabelText('Select row')[2]
    box.focus()
    // A real key event, bubbling from the checkbox. If the body handler ever stops guarding on
    // event.target it will preventDefault this and select the cursor row instead — which is
    // exactly the regression, and it has to fail here.
    fireEvent.keyDown(box, { key: ' ', bubbles: true })
    expect(onSelectedChange).not.toHaveBeenCalled()

    // The same key aimed at the body itself IS the list's, so the guard is not simply off.
    const body = screen.getByRole('rowgroup')
    fireEvent.keyDown(body, { key: ' ' })
    expect(onSelectedChange.mock.calls.at(-1)![0][0]).toBe(navigableFirstId())
  })

  it('Enter aimed at a group disclosure is left to the button', () => {
    const onSelectedChange = vi.fn()
    grouped({ onSelectedChange })
    const toggle = screen.getByRole('button', { name: /Fireside/ })
    toggle.focus()
    fireEvent.keyDown(toggle, { key: 'Enter', bubbles: true })
    expect(onSelectedChange).not.toHaveBeenCalled()
  })

  it('the cursor follows the row, not its position, when a sort reorders the list', () => {
    const onSelectedChange = vi.fn()
    renderList({ onSelectedChange })
    const body = screen.getByRole('rowgroup')
    fireEvent.keyDown(body, { key: 'ArrowDown' })
    // Ascending by name the cursor lands on hydrophone-noon.wav (id c).
    fireEvent.keyDown(body, { key: ' ' })
    expect(onSelectedChange.mock.calls.at(-1)![0]).toEqual(['c'])

    // Reverse the sort: same number of rows, every position now holds a different record.
    fireEvent.click(header('Name'))
    fireEvent.keyDown(body, { key: ' ' })
    // Still the row it was on — an index-based cursor would have hit reeds-shallow instead.
    expect(onSelectedChange.mock.calls.at(-1)![0]).toEqual([])
  })

  it('every rendered row has a unique index inside the count it claims', () => {
    grouped()
    const grid = screen.getByRole('grid')
    const count = Number(grid.getAttribute('aria-rowcount'))
    // Group headers carry role="row", so they are rows to a reader and must be counted as rows.
    const indices = screen
      .getAllByRole('row')
      .map((row) => Number(row.getAttribute('aria-rowindex')))
    // 5 rows + 2 group headers + 1 column-header row.
    expect(count).toBe(FILES.length + 2 + 1)
    expect(indices).toHaveLength(count)
    expect(Math.max(...indices)).toBe(count)
    expect(Math.min(...indices)).toBe(1)
    expect(new Set(indices).size).toBe(indices.length)
  })
})

describe('DataList groups', () => {
  it('collapsing a group hides its rows and keeps its header', () => {
    renderList({
      grouping: {
        groupOf: (f) => ({ key: f.collection, label: f.collection }),
        summary: (rows) => `${rows.length} files`,
      },
    })
    expect(renderedNames()).toHaveLength(5)
    fireEvent.click(screen.getByRole('button', { name: /Slow water/ }))
    expect(renderedNames()).toHaveLength(2)
    expect(screen.getByRole('button', { name: /Slow water/ }).getAttribute('aria-expanded')).toBe(
      'false',
    )
  })

  it('a real group named like the reserved ungrouped key stays its own group', () => {
    renderList({
      grouping: {
        groupOf: (f: File) =>
          f.collection === 'Fireside'
            ? { key: '__data-list-ungrouped__', label: 'Fireside' }
            : null,
        ungroupedLabel: 'No collection',
      },
    })
    const groups = Array.from(
      screen.getByRole('grid').querySelectorAll<HTMLElement>('[data-slot="data-list-group"]'),
    ).map((el) => el.textContent)
    // Two buckets, not one merged bucket wearing whichever label arrived first.
    expect(groups).toHaveLength(2)
    expect(groups.some((g) => g?.includes('Fireside'))).toBe(true)
    expect(groups.some((g) => g?.includes('No collection'))).toBe(true)
  })

  it('puts rows with no group in their own bucket, last', () => {
    renderList({
      grouping: {
        groupOf: (f) => (f.collection === 'Fireside' ? null : { key: f.collection, label: f.collection }),
        ungroupedLabel: 'No collection',
      },
    })
    const groups = screen
      .getAllByRole('row')
      .filter((row) => row.dataset.slot === 'data-list-group')
      .map((row) => row.textContent)
    expect(groups.at(-1)).toContain('No collection')
  })
})

describe('DataList actions', () => {
  const remove = (onAction: () => void, withConfirm = true) => ({
    key: 'remove',
    label: 'Remove from device',
    destructive: true,
    strip: true,
    onAction,
    ...(withConfirm
      ? { confirm: (rows: File[]) => ({ title: `Remove ${rows.length} files?` }) }
      : {}),
  })
  const action = (onAction: () => void, withConfirm = true) => [remove(onAction, withConfirm)]

  it('stays hidden until something is selected', () => {
    renderList({ actions: action(() => {}) })
    expect(screen.queryByText(/selected/)).toBeNull()
  })

  it('does not fire until the confirmation is accepted', () => {
    const onAction = vi.fn()
    renderList({ actions: action(onAction), defaultSelected: ['a', 'b'] })
    fireEvent.click(screen.getByRole('button', { name: 'Remove from device' }))
    expect(onAction).not.toHaveBeenCalled()
    const dialog = screen.getByRole('alertdialog')
    expect(dialog.textContent).toContain('Remove 2 files?')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(onAction).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Remove from device' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove from device' }),
    )
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(onAction.mock.calls[0][0].map((f: File) => f.id)).toEqual(['a', 'b'])
  })

  it('Escape closes the confirmation without acting', () => {
    const onAction = vi.fn()
    renderList({ actions: action(onAction), defaultSelected: ['a', 'b'] })
    fireEvent.click(screen.getByRole('button', { name: 'Remove from device' }))
    const dialog = screen.getByRole('alertdialog')
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(onAction).not.toHaveBeenCalled()
  })

  it('the list stops answering keys while the confirmation is up', () => {
    const onAction = vi.fn()
    const onSelectedChange = vi.fn()
    renderList({ actions: action(onAction), defaultSelected: ['a'], onSelectedChange })
    fireEvent.click(screen.getByRole('button', { name: 'Remove from device' }))
    const body = screen.getByRole('rowgroup')
    fireEvent.keyDown(body, { key: 'ArrowDown' })
    fireEvent.keyDown(body, { key: ' ' })
    // The selection the dialog is describing must not move under it.
    expect(onSelectedChange).not.toHaveBeenCalled()
  })

  it('fires immediately when the action declares no confirmation', () => {
    const onAction = vi.fn()
    renderList({ actions: action(onAction, false), defaultSelected: ['a'] })
    fireEvent.click(screen.getByRole('button', { name: 'Remove from device' }))
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('the strip shows the actions marked for it, not whichever came first', () => {
    renderList({
      defaultSelected: ['a'],
      actions: [
        { key: 'add', label: 'Add to collection', onAction: () => {} },
        { key: 'remove', label: 'Remove from device', destructive: true, strip: true, onAction: () => {} },
      ],
    })
    const strip = document.querySelector('[data-slot="data-list-selection"]')!
    expect(strip.textContent).toContain('Remove from device')
    expect(strip.textContent).not.toContain('Add to collection')
  })

  it('an action a selection disallows never reaches the strip', () => {
    const actions = [
      {
        key: 'rename',
        label: 'Rename',
        strip: true,
        // Renaming two things at once is meaningless, so it declines this selection.
        disabled: (rows: File[]) => rows.length !== 1,
        onAction: () => {},
      },
      { key: 'remove', label: 'Remove from device', destructive: true, onAction: () => {} },
    ]
    renderList({ defaultSelected: ['a', 'b'], actions })
    // Nothing else asked for the strip, so there is no strip — not a substitute button.
    expect(document.querySelector('[data-slot="data-list-selection"]')).toBeNull()

    cleanup()
    renderList({ defaultSelected: ['a'], actions })
    const strip = document.querySelector('[data-slot="data-list-selection"]')!
    expect(strip.textContent).toContain('Rename')
  })

  it('marking nothing for the strip means no strip, not a default one', () => {
    renderList({
      defaultSelected: ['a'],
      actions: [
        { key: 'add', label: 'Add to collection', onAction: () => {} },
        { key: 'remove', label: 'Remove from device', destructive: true, onAction: () => {} },
      ],
    })
    // A consumer with its own bar gets the right-click menu and nothing underneath it.
    expect(document.querySelector('[data-slot="data-list-selection"]')).toBeNull()
  })
})

describe('DataList drag', () => {
  const handlers = () => ({
    onDragStart: vi.fn(),
    onDragMove: vi.fn(),
    onDragEnd: vi.fn(),
    onDragCancel: vi.fn(),
  })

  const rows = () => screen.getAllByRole('row').filter((r) => r.dataset.slot === 'data-list-row')

  /**
   * A press on the row, a move that decides the axis, and optionally a release.
   *
   * The release goes to the WINDOW, not the row: once a drag is under way the gesture is followed
   * there, so that a row unmounted by the windowed body, a lost pointer capture, or a release
   * outside the list all still end it.
   */
  function gesture(row: HTMLElement, dx: number, dy: number, release = true) {
    fireEvent.pointerDown(row, { button: 0, clientX: 100, clientY: 100, pointerId: 1 })
    fireEvent.pointerMove(row, { clientX: 100 + dx, clientY: 100 + dy, pointerId: 1 })
    if (release) fireEvent.pointerUp(window, { clientX: 100 + dx, clientY: 100 + dy, pointerId: 1 })
  }

  it('a vertical gesture is the scroller\'s and never becomes a drag', () => {
    const drag = handlers()
    renderList({ drag })
    const row = rows()[0]
    fireEvent.pointerDown(row, { button: 0, clientX: 100, clientY: 100, pointerId: 1 })
    fireEvent.pointerMove(row, { clientX: 100, clientY: 160, pointerId: 1 })
    // Having chosen vertical, a later horizontal excursion must not turn it into a drag —
    // that is the difference between a scrollable list and one that fights the thumb.
    fireEvent.pointerMove(row, { clientX: 260, clientY: 160, pointerId: 1 })
    expect(drag.onDragStart).not.toHaveBeenCalled()
  })

  it('a horizontal gesture past the activation distance starts a drag', () => {
    const drag = handlers()
    renderList({ drag })
    gesture(rows()[0], 40, 2, false)
    expect(drag.onDragStart).toHaveBeenCalledTimes(1)
    // Moves after the start arrive from the window, so the drag survives losing the row.
    fireEvent.pointerMove(window, { clientX: 160, clientY: 102, pointerId: 1 })
    expect(drag.onDragMove).toHaveBeenCalled()
  })

  it('is followed on the window, so a release outside the list still ends it', () => {
    const drag = handlers()
    renderList({ drag })
    gesture(rows()[0], 40, 0, false)
    // Nothing here touches a row: the pointer left the list entirely and was let go elsewhere.
    fireEvent.pointerMove(window, { clientX: 900, clientY: 900, pointerId: 1 })
    fireEvent.pointerUp(window, { clientX: 900, clientY: 900, pointerId: 1 })
    expect(drag.onDragEnd).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-slot="data-list-drag-preview"]')).toBeNull()
  })

  it('ends even when the release arrives before React has committed the drag', () => {
    // Everything in one synchronous burst: press, activate, release. An implementation that waited
    // for an effect to attach its listeners would find none in time and strand the gesture.
    const drag = handlers()
    renderList({ drag })
    const row = rows()[0]
    fireEvent.pointerDown(row, { button: 0, clientX: 100, clientY: 100, pointerId: 1 })
    fireEvent.pointerMove(row, { clientX: 140, clientY: 100, pointerId: 1 })
    fireEvent.pointerUp(window, { clientX: 140, clientY: 100, pointerId: 1 })
    expect(drag.onDragStart).toHaveBeenCalledTimes(1)
    expect(drag.onDragEnd).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-slot="data-list-drag-preview"]')).toBeNull()
    expect(document.querySelector('[data-slot="data-list"]')!.hasAttribute('data-dragging')).toBe(
      false,
    )
  })

  it('a second pointer cannot take a live drag away from the first', () => {
    const drag = handlers()
    renderList({ drag })
    gesture(rows()[0], 40, 0, false)
    expect(drag.onDragStart).toHaveBeenCalledTimes(1)

    // A second finger lands on another row and lifts without moving.
    fireEvent.pointerDown(rows()[1], { button: 0, clientX: 300, clientY: 300, pointerId: 2 })
    fireEvent.pointerUp(window, { clientX: 300, clientY: 300, pointerId: 2 })
    // The first drag is untouched — not ended, and certainly not stranded.
    expect(drag.onDragEnd).not.toHaveBeenCalled()
    expect(drag.onDragCancel).not.toHaveBeenCalled()
    expect(document.querySelector('[data-slot="data-list-drag-preview"]')).toBeTruthy()

    fireEvent.pointerUp(window, { clientX: 140, clientY: 100, pointerId: 1 })
    expect(drag.onDragEnd).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-slot="data-list-drag-preview"]')).toBeNull()
  })

  it('the click after a drop does not also toggle the row', () => {
    const drag = handlers()
    const onSelectedChange = vi.fn()
    renderList({ drag, onSelectedChange })
    const row = rows()[0]
    gesture(row, 40, 0) // drag selects the row it started on
    expect(onSelectedChange.mock.calls.at(-1)![0]).toEqual(['d'])
    // The browser's click arrives after the release; without a guard it would deselect it again.
    fireEvent.click(row, { detail: 1 })
    expect(onSelectedChange.mock.calls.at(-1)![0]).toEqual(['d'])
  })

  it('a press that never became a drag still clicks normally', () => {
    const drag = handlers()
    const onSelectedChange = vi.fn()
    renderList({ drag, onSelectedChange })
    const row = rows()[0]
    fireEvent.pointerDown(row, { button: 0, clientX: 100, clientY: 100, pointerId: 1 })
    fireEvent.pointerUp(row, { clientX: 100, clientY: 100, pointerId: 1 })
    fireEvent.click(row, { detail: 1 })
    expect(onSelectedChange).toHaveBeenCalledTimes(1)
  })

  it('a changed drag prop mid-gesture does not cancel the drag under the finger', () => {
    const drag = handlers()
    const { rerender } = renderList({ drag })
    gesture(rows()[0], 40, 0, false)
    expect(drag.onDragStart).toHaveBeenCalledTimes(1)

    // A parent that updates state from onDragStart re-renders with a NEW inline object.
    rerender(
      <DataList<File>
        rows={FILES}
        columns={COLUMNS}
        rowId={(f) => f.id}
        layout="table"
        selectionMode="multiple"
        defaultSort={{ key: 'name', direction: 'asc' }}
        aria-label="Local files"
        drag={{ ...drag }}
      />,
    )
    expect(drag.onDragCancel).not.toHaveBeenCalled()
    expect(document.querySelector('[data-slot="data-list-drag-preview"]')).toBeTruthy()

    fireEvent.pointerUp(window, { clientX: 140, clientY: 100, pointerId: 1 })
    expect(drag.onDragEnd).toHaveBeenCalledTimes(1)
  })

  it('a small horizontal twitch is not a drag', () => {
    const drag = handlers()
    renderList({ drag })
    gesture(rows()[0], 4, 0)
    expect(drag.onDragStart).not.toHaveBeenCalled()
  })

  it('dragging an unselected row selects it and carries it alone', () => {
    const drag = handlers()
    const onSelectedChange = vi.fn()
    renderList({ drag, onSelectedChange, defaultSelected: ['a'] })
    // Row 0 ascending by name is ember-crackle (id d), which is not selected.
    gesture(rows()[0], 40, 0, false)
    expect(drag.onDragStart.mock.calls[0][0]).toEqual(['d'])
    expect(onSelectedChange.mock.calls.at(-1)![0]).toEqual(['d'])
  })

  it('dragging a row inside the selection carries the whole selection', () => {
    const drag = handlers()
    renderList({ drag, defaultSelected: ['d', 'e'] })
    gesture(rows()[0], 40, 0, false) // ember-crackle, id d — inside the selection
    expect(drag.onDragStart.mock.calls[0][0].sort()).toEqual(['d', 'e'])
  })

  it('reports the end with the same ids it started with', () => {
    const drag = handlers()
    renderList({ drag, defaultSelected: ['d', 'e'] })
    gesture(rows()[0], 40, 0)
    expect(drag.onDragEnd).toHaveBeenCalledTimes(1)
    expect(drag.onDragEnd.mock.calls[0][0].sort()).toEqual(['d', 'e'])
    expect(drag.onDragCancel).not.toHaveBeenCalled()
  })

  it('Escape cancels a drag in flight rather than dropping it', () => {
    const drag = handlers()
    renderList({ drag })
    gesture(rows()[0], 40, 0, false)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(drag.onDragCancel).toHaveBeenCalledTimes(1)
    expect(drag.onDragEnd).not.toHaveBeenCalled()
  })

  it('a cancelled pointer cancels, it does not drop', () => {
    const drag = handlers()
    renderList({ drag })
    const row = rows()[0]
    fireEvent.pointerDown(row, { button: 0, clientX: 100, clientY: 100, pointerId: 1 })
    fireEvent.pointerMove(row, { clientX: 140, clientY: 100, pointerId: 1 })
    fireEvent.pointerCancel(window, { pointerId: 1 })
    expect(drag.onDragCancel).toHaveBeenCalledTimes(1)
    expect(drag.onDragEnd).not.toHaveBeenCalled()
  })

  it('a press on the checkbox is a tick, not the start of a drag', () => {
    const drag = handlers()
    renderList({ drag })
    const box = screen.getAllByLabelText('Select row')[0]
    fireEvent.pointerDown(box, { button: 0, clientX: 100, clientY: 100, pointerId: 1 })
    fireEvent.pointerMove(box, { clientX: 140, clientY: 100, pointerId: 1 })
    expect(drag.onDragStart).not.toHaveBeenCalled()
  })

  it('mounts an inert preview while dragging, and marks the list', () => {
    const drag = handlers()
    renderList({ drag })
    expect(document.querySelector('[data-slot="data-list-drag-preview"]')).toBeNull()
    gesture(rows()[0], 40, 0, false)
    const preview = document.querySelector<HTMLElement>('[data-slot="data-list-drag-preview"]')!
    // Inert is load-bearing: a preview under the pointer would answer elementFromPoint with itself.
    expect(preview.className).toContain('pointer-events-none')
    expect(preview.textContent).toContain('1 item')
    expect(document.querySelector('[data-slot="data-list"]')!.hasAttribute('data-dragging')).toBe(true)
    fireEvent.pointerUp(rows()[0], { clientX: 140, clientY: 100, pointerId: 1 })
    expect(document.querySelector('[data-slot="data-list-drag-preview"]')).toBeNull()
  })

  it('mounts the preview outside the list, where no ancestor can capture it', () => {
    renderList({ drag: handlers() })
    gesture(rows()[0], 40, 0, false)
    const preview = document.querySelector<HTMLElement>('[data-slot="data-list-drag-preview"]')!
    const list = document.querySelector('[data-slot="data-list"]')!
    // The preview is positioned in viewport coordinates. Any ancestor with a transform, a filter or
    // a backdrop-filter would become the containing block for a fixed child and offset it by that
    // ancestor's position on screen — a frosted panel is enough, and the preview lands off the edge.
    // Living outside the list is what makes that impossible for every consumer at once.
    expect(list.contains(preview)).toBe(false)
    expect(document.body.contains(preview)).toBe(true)
  })

  it('honours a preview container, so a fullscreen consumer can keep it in the subtree', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    renderList({ drag: { ...handlers(), previewContainer: host } })
    gesture(rows()[0], 40, 0, false)
    const preview = document.querySelector<HTMLElement>('[data-slot="data-list-drag-preview"]')!
    expect(host.contains(preview)).toBe(true)
    host.remove()
  })

  it('carries a dark scope onto the preview, which no longer inherits one', () => {
    const scope = document.createElement('div')
    scope.className = 'dark'
    document.body.appendChild(scope)
    renderList({ drag: handlers() }, scope)
    gesture(rows()[0], 40, 0, false)
    const preview = document.querySelector<HTMLElement>('[data-slot="data-list-drag-preview"]')!
    // Light lives on :root; `dark` is the one theme that can be scoped to a subtree, so it is the
    // one that a preview leaving that subtree would otherwise lose.
    expect(preview.classList.contains('dark')).toBe(true)
    fireEvent.pointerUp(window, { clientX: 140, clientY: 100, pointerId: 1 })
    scope.remove()
  })

  it('a container that has not attached yet still gets the default, not the portal\'s own', () => {
    // `previewContainer={ref.current}` is null on the render before the ref attaches. Passed on as
    // null it is not "no opinion" — the portal answers it with `body`, which in fullscreen is the
    // one place the preview cannot be seen. Only visible in fullscreen: everywhere else `body` is
    // also the right answer, so the two readings agree and the bug hides.
    const stage = document.createElement('div')
    document.body.appendChild(stage)
    Object.defineProperty(document, 'fullscreenElement', { value: stage, configurable: true })
    renderList({ drag: { ...handlers(), previewContainer: null } })
    gesture(rows()[0], 40, 0, false)
    const preview = document.querySelector<HTMLElement>('[data-slot="data-list-drag-preview"]')!
    expect(stage.contains(preview)).toBe(true)
    Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true })
    fireEvent.pointerUp(window, { clientX: 140, clientY: 100, pointerId: 1 })
    stage.remove()
  })

  it('follows the page into fullscreen mid-drag, where body is no longer painted', () => {
    renderList({ drag: handlers() })
    gesture(rows()[0], 40, 0, false)
    const stage = document.createElement('div')
    document.body.appendChild(stage)
    Object.defineProperty(document, 'fullscreenElement', { value: stage, configurable: true })
    fireEvent(document, new Event('fullscreenchange'))
    const preview = document.querySelector<HTMLElement>('[data-slot="data-list-drag-preview"]')!
    // Only the fullscreen element's subtree is painted: a preview left on body is simply not there.
    expect(stage.contains(preview)).toBe(true)
    Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true })
    fireEvent.pointerUp(window, { clientX: 140, clientY: 100, pointerId: 1 })
    stage.remove()
  })

  it('does not move the preview when the container prop changes mid-drag', () => {
    const first = document.createElement('div')
    const second = document.createElement('div')
    document.body.append(first, second)
    const drag = handlers()
    const view = renderList({ drag: { ...drag, previewContainer: first } })
    gesture(rows()[0], 40, 0, false)
    view.rerender(
      <DataList<File>
        rows={FILES}
        columns={COLUMNS}
        rowId={(f) => f.id}
        layout="table"
        selectionMode="multiple"
        defaultSort={{ key: 'name', direction: 'asc' }}
        aria-label="Local files"
        drag={{ ...drag, previewContainer: second }}
      />,
    )
    const preview = document.querySelector<HTMLElement>('[data-slot="data-list-drag-preview"]')!
    // Changing a portal's container remounts everything inside it: a consumer preview that loads or
    // animates would restart in the middle of the gesture. Where it opened is where it stays.
    expect(first.contains(preview)).toBe(true)
    fireEvent.pointerUp(window, { clientX: 140, clientY: 100, pointerId: 1 })
    first.remove()
    second.remove()
  })

  it('attaches nothing at all when drag is not asked for', () => {
    renderList()
    const row = rows()[0]
    expect(row.style.touchAction).toBe('')
    // No throw, no preview, nothing.
    fireEvent.pointerDown(row, { button: 0, clientX: 100, clientY: 100, pointerId: 1 })
    fireEvent.pointerMove(row, { clientX: 200, clientY: 100, pointerId: 1 })
    expect(document.querySelector('[data-slot="data-list-drag-preview"]')).toBeNull()
  })

  it('leaves vertical panning to the browser while claiming the horizontal', () => {
    renderList({ drag: handlers() })
    expect(rows()[0].style.touchAction).toBe('pan-y')
  })
})

describe('DataList strip labels', () => {
  const withIcons = [
    { key: 'add', label: 'Add to a collection', strip: true, icon: <svg data-testid="add" />, onAction: () => {} },
    {
      key: 'remove',
      label: 'Remove from device',
      strip: true,
      destructive: true,
      icon: <svg data-testid="remove" />,
      onAction: () => {},
    },
  ]

  it('keeps the words when there is room', () => {
    renderList({ defaultSelected: ['a'], actions: withIcons, stripLabels: 'show' })
    const strip = document.querySelector('[data-slot="data-list-selection"]')!
    expect(strip.textContent).toContain('Add to a collection')
    expect(strip.textContent).toContain('Remove from device')
  })

  it('drops the words for the icons when there is not', () => {
    renderList({ defaultSelected: ['a'], actions: withIcons, stripLabels: 'hide' })
    const strip = document.querySelector('[data-slot="data-list-selection"]')!
    // The count survives — it is the thing the strip is for.
    expect(strip.textContent).toContain('1 of 5 selected')
    expect(strip.textContent).not.toContain('Add to a collection')
    expect(screen.getByTestId('add')).toBeTruthy()
    expect(screen.getByTestId('remove')).toBeTruthy()
  })

  it('a word dropped from view is still the button\'s name', () => {
    renderList({ defaultSelected: ['a'], actions: withIcons, stripLabels: 'hide' })
    // Nothing is lost to a screen reader, or to anyone who hovers.
    const button = screen.getByRole('button', { name: 'Remove from device' })
    expect(button.getAttribute('title')).toBe('Remove from device')
  })

  it('an action with no icon keeps its label — a blank button is worse than a cramped one', () => {
    renderList({
      defaultSelected: ['a'],
      stripLabels: 'hide',
      actions: [{ key: 'rename', label: 'Rename', strip: true, onAction: () => {} }],
    })
    const strip = document.querySelector('[data-slot="data-list-selection"]')!
    expect(strip.textContent).toContain('Rename')
  })
})

describe('DataList strip labels on resize', () => {
  /**
   * The collapse is driven by a ResizeObserver, and a browser-automation tab is `document.hidden`,
   * where a hidden document delivers no observer callbacks at all — not even the initial one. So
   * this path cannot be verified by driving a real browser, and jsdom is the only place it can be
   * tested at all. The observer is faked so its callback can be fired on demand; the widths are
   * stubbed, since jsdom does no layout.
   */
  class FakeResizeObserver {
    static watching: { cb: (entries: unknown[]) => void; el: Element }[] = []
    constructor(private cb: (entries: unknown[]) => void) {}
    observe(el: Element) {
      FakeResizeObserver.watching.push({ cb: this.cb, el })
    }
    unobserve() {}
    disconnect() {}
  }

  const resizeTo = (width: number) => {
    const strip = document.querySelector<HTMLElement>('[data-slot="data-list-selection"]')!
    Object.defineProperty(strip, 'clientWidth', { configurable: true, get: () => width })
    act(() => {
      // Only the strip's own observer. The list installs others (the layout fold, the windowed
      // body) and firing those here would be testing something this case says nothing about.
      FakeResizeObserver.watching
        .filter((w) => w.el === strip)
        .forEach((w) => w.cb([]))
    })
  }

  const labelsShown = () => {
    const strip = document.querySelector('[data-slot="data-list-selection"]')!
    return strip.textContent!.includes('Remove from device')
  }

  const actions = [
    { key: 'add', label: 'Add to a collection', strip: true, icon: <svg />, onAction: () => {} },
    { key: 'remove', label: 'Remove from device', strip: true, icon: <svg />, onAction: () => {} },
  ]

  it('drops the words when the strip narrows, and takes them back when it widens', () => {
    const original = globalThis.ResizeObserver
    // @ts-expect-error installing a driveable observer for the duration of this test
    globalThis.ResizeObserver = FakeResizeObserver
    FakeResizeObserver.watching = []
    try {
      renderList({ defaultSelected: ['a'], actions })
      // jsdom measures every button at 0, so the requirement is the summary's floor of 96px alone.
      resizeTo(400)
      expect(labelsShown()).toBe(true)

      resizeTo(50)
      expect(labelsShown()).toBe(false)

      // Still under what the labels needed — it must not flicker back the moment it grows a little.
      resizeTo(80)
      expect(labelsShown()).toBe(false)

      resizeTo(400)
      expect(labelsShown()).toBe(true)
    } finally {
      globalThis.ResizeObserver = original
    }
  })

  it('a padding that does not resolve is treated as none, not as a reason to give up', () => {
    // jsdom applies no CSS, so every length here comes back as an empty string. Parsed naively
    // that is NaN, every comparison against it is false, and the strip silently never collapses.
    const original = globalThis.ResizeObserver
    // @ts-expect-error installing a driveable observer for the duration of this test
    globalThis.ResizeObserver = FakeResizeObserver
    FakeResizeObserver.watching = []
    try {
      renderList({ defaultSelected: ['a'], actions })
      resizeTo(10)
      expect(labelsShown()).toBe(false)
    } finally {
      globalThis.ResizeObserver = original
    }
  })
})

describe('DataList right-click menu', () => {
  const actions = (onAdd = vi.fn(), onRemove = vi.fn()) => [
    { key: 'add', label: 'Add to collection', onAction: onAdd },
    {
      key: 'remove',
      label: 'Remove from device',
      destructive: true,
      strip: true,
      onAction: onRemove,
    },
  ]

  const rows = () => screen.getAllByRole('row').filter((r) => r.dataset.slot === 'data-list-row')

  it('offers every action, not just the one in the strip', async () => {
    renderList({ actions: actions() })
    fireEvent.contextMenu(rows()[0])
    const items = await screen.findAllByRole('menuitem')
    expect(items.map((i) => i.textContent)).toEqual([
      'Add to collection',
      'Remove from device',
    ])
  })

  it('right-clicking outside the selection selects that row first', async () => {
    const onAdd = vi.fn()
    renderList({ actions: actions(onAdd), defaultSelected: ['a'] })
    // Row 0 ascending by name is ember-crackle (id d) — not the selected one.
    fireEvent.contextMenu(rows()[0])
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Add to collection' }))
    expect(onAdd.mock.calls[0][0].map((f: File) => f.id)).toEqual(['d'])
  })

  it('right-clicking inside the selection acts on the whole selection', async () => {
    const onAdd = vi.fn()
    renderList({ actions: actions(onAdd), defaultSelected: ['d', 'e'] })
    fireEvent.contextMenu(rows()[0]) // ember-crackle, id d — inside the selection
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Add to collection' }))
    expect(onAdd.mock.calls[0][0].map((f: File) => f.id).sort()).toEqual(['d', 'e'])
  })

  it('a destructive action from the menu is confirmed exactly like one from the strip', async () => {
    const onRemove = vi.fn()
    renderList({
      defaultSelected: ['d'],
      actions: [
        {
          key: 'remove',
          label: 'Remove from device',
          destructive: true,
          confirm: (rows: File[]) => ({ title: `Remove ${rows.length} files?` }),
          onAction: onRemove,
        },
      ],
    })
    fireEvent.contextMenu(rows()[0])
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Remove from device' }))
    expect(onRemove).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Remove 1 files?')
  })

  it('an action that does not apply is not offered — not greyed, absent', async () => {
    // The real case: "add to this collection" on files already in it. Offering it and then
    // refusing it is a contradiction on screen.
    const inCollection = new Set(['d'])
    renderList({
      actions: [
        {
          key: 'add',
          label: 'Add to collection',
          applies: (rows: File[]) => rows.some((r) => !inCollection.has(r.id)),
          onAction: () => {},
        },
        {
          key: 'take-out',
          label: 'Take out of collection',
          applies: (rows: File[]) => rows.some((r) => inCollection.has(r.id)),
          onAction: () => {},
        },
      ],
    })
    const rows = screen.getAllByRole('row').filter((r) => r.dataset.slot === 'data-list-row')
    // Row 0 ascending by name is ember-crackle (id d) — already in the collection.
    fireEvent.contextMenu(rows[0])
    expect((await screen.findAllByRole('menuitem')).map((i) => i.textContent)).toEqual([
      'Take out of collection',
    ])
  })

  it('a mixed selection offers both, because both are true of it', async () => {
    const inCollection = new Set(['d'])
    renderList({
      defaultSelected: ['d', 'e'], // one in, one out
      actions: [
        {
          key: 'add',
          label: 'Add to collection',
          applies: (rows: File[]) => rows.some((r) => !inCollection.has(r.id)),
          onAction: () => {},
        },
        {
          key: 'take-out',
          label: 'Take out of collection',
          applies: (rows: File[]) => rows.some((r) => inCollection.has(r.id)),
          onAction: () => {},
        },
      ],
    })
    const rows = screen.getAllByRole('row').filter((r) => r.dataset.slot === 'data-list-row')
    fireEvent.contextMenu(rows[0])
    expect((await screen.findAllByRole('menuitem')).map((i) => i.textContent)).toEqual([
      'Add to collection',
      'Take out of collection',
    ])
  })

  it('acts on the rows that exist now, not the ones captured when the menu opened', async () => {
    const onAction = vi.fn()
    const { rerender } = renderList({
      defaultSelected: ['d', 'e'],
      actions: [{ key: 'go', label: 'Do it', onAction }],
    })
    fireEvent.contextMenu(rows()[0]) // inside the selection → about d and e
    await screen.findByRole('menuitem', { name: 'Do it' })

    // While the menu is open, a live update removes one of them.
    rerender(
      <DataList<File>
        rows={FILES.filter((f) => f.id !== 'd')}
        columns={COLUMNS}
        rowId={(f) => f.id}
        layout="table"
        selectionMode="multiple"
        defaultSort={{ key: 'name', direction: 'asc' }}
        aria-label="Local files"
        actions={[{ key: 'go', label: 'Do it', onAction }]}
      />,
    )
    fireEvent.click(screen.getByRole('menuitem', { name: 'Do it' }))
    // Only the row that is still there. A snapshot taken at open time would have passed both.
    expect(onAction.mock.calls[0][0].map((f: File) => f.id)).toEqual(['e'])
  })

  it('no actions means no menu at all', () => {
    renderList()
    fireEvent.contextMenu(rows()[0])
    expect(screen.queryAllByRole('menuitem')).toHaveLength(0)
  })
})

describe('DataList states', () => {
  it('shows the empty copy instead of a header when there is nothing to list', () => {
    renderList({ rows: [], empty: { title: 'Nothing here', description: 'Add something.' } })
    expect(screen.getByText('Nothing here')).toBeTruthy()
    expect(screen.queryByRole('columnheader')).toBeNull()
  })

  it('shows the error and a retry, and does not paint rows behind it', () => {
    const onRetry = vi.fn()
    renderList({ error: 'The index could not be read.', onRetry })
    expect(screen.getByRole('alert').textContent).toContain('The index could not be read.')
    expect(renderedNames()).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('error outranks empty — a failed read is not an empty device', () => {
    renderList({ rows: [], error: 'Broken', empty: { title: 'Nothing here' } })
    expect(screen.queryByText('Nothing here')).toBeNull()
    expect(screen.getByRole('alert')).toBeTruthy()
  })
})

describe('DataList long lists', () => {
  const many: File[] = Array.from({ length: 400 }, (_, i) => ({
    id: `r${i}`,
    name: `take-${String(i).padStart(3, '0')}.wav`,
    collection: i % 2 ? 'Fireside' : 'Slow water',
    mb: i,
  }))

  /**
   * jsdom does no layout: the body reports a height of 0 and a scrollTop that never moves. Give it
   * both, or a "virtualisation" test asserts nothing beyond "some rows are missing".
   */
  function measurable(el: HTMLElement, height: number) {
    let top = 0
    Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => height })
    Object.defineProperty(el, 'scrollTop', {
      configurable: true,
      get: () => top,
      set: (next: number) => {
        top = next
      },
    })
  }

  const scrollTo = (body: HTMLElement, top: number) => {
    body.scrollTop = top
    act(() => {
      fireEvent.scroll(body)
    })
  }

  it('mounts a window rather than every row, and counts every row for assistive tech', () => {
    renderList({ rows: many, height: 400 })
    expect(renderedNames().length).toBeLessThan(many.length)
    expect(screen.getByRole('grid').getAttribute('aria-rowcount')).toBe(String(many.length + 1))
  })

  it('scrolling swaps the mounted window for the rows at that offset', () => {
    renderList({ rows: many, height: 400 })
    const body = screen.getByRole('rowgroup')
    measurable(body, 240)
    scrollTo(body, 0)

    const atTop = renderedNames()
    expect(atTop[0]).toContain('take-000.wav')
    // 240px of viewport at a 24px row is ten rows plus overscan — not four hundred.
    expect(atTop.length).toBeLessThan(40)

    scrollTo(body, 200 * 24)
    const lower = renderedNames()
    expect(lower.some((name) => name.includes('take-200.wav'))).toBe(true)
    expect(lower.some((name) => name.includes('take-000.wav'))).toBe(false)

    scrollTo(body, 0)
    expect(renderedNames()[0]).toContain('take-000.wav')
  })

  it("a window opening mid-group still paints that group's header", () => {
    renderList({
      rows: many,
      height: 400,
      // One group holding everything, so any real scroll lands deep inside it and the group's own
      // header is far above the window — the pinned clone is the only thing that can put it back.
      grouping: { groupOf: () => ({ key: 'all', label: 'Every take' }) },
    })
    const body = screen.getByRole('rowgroup')
    measurable(body, 240)
    scrollTo(body, 200 * 24)

    const headers = Array.from(
      body.querySelectorAll<HTMLElement>('[data-slot="data-list-group"]'),
    )
    expect(headers).toHaveLength(1)
    expect(headers[0].textContent).toContain('Every take')
    // It is the same header twice in the tree, so the clone must not be announced again.
    expect(headers[0].getAttribute('aria-hidden')).toBe('true')
  })

  it('the window still tracks scrolling after the body unmounts and comes back', () => {
    const { rerender } = renderList({ rows: many, height: 400 })
    const list = (props: Partial<React.ComponentProps<typeof DataList<File>>>) => (
      <DataList<File>
        rows={many}
        columns={COLUMNS}
        rowId={(f) => f.id}
        layout="table"
        height={400}
        aria-label="Local files"
        {...props}
      />
    )
    measurable(screen.getByRole('rowgroup'), 240)
    scrollTo(screen.getByRole('rowgroup'), 200 * 24)
    expect(renderedNames().some((n) => n.includes('take-200.wav'))).toBe(true)

    // An error tears the body out of the tree; retrying mounts a brand new element.
    rerender(list({ error: 'Broken' }))
    expect(screen.queryByRole('rowgroup')).toBeNull()
    rerender(list({}))

    const body = screen.getByRole('rowgroup')
    measurable(body, 240)
    scrollTo(body, 100 * 24)
    // A listener left behind on the detached element would leave this stuck at the old offset.
    expect(renderedNames().some((n) => n.includes('take-100.wav'))).toBe(true)
  })

  it('renders every row when the list is short enough not to need windowing', () => {
    renderList()
    expect(renderedNames()).toHaveLength(FILES.length)
  })
})

describe('DataList narrow containers', () => {
  it('a header mounting against an already-scrolled body starts in the right place', () => {
    const fixed: DataListColumn<File>[] = [
      { key: 'name', header: 'Name', width: '200px', cell: (f) => f.name },
      { key: 'mb', header: 'Size', width: '200px', cell: (f) => `${f.mb}` },
    ]
    const { rerender } = renderList({
      columns: fixed,
      layout: 'compact',
      compact: { primary: (f: File) => f.name },
    })
    // The compact layout has no header row; the body is the same element either way.
    expect(document.querySelector('[data-slot="data-list-header"]')).toBeNull()
    const body = screen.getByRole('rowgroup')
    Object.defineProperty(body, 'scrollLeft', { configurable: true, get: () => 120 })

    // Swapping to the table layout mounts a header against a body already scrolled sideways.
    rerender(
      <DataList<File>
        rows={FILES}
        columns={fixed}
        rowId={(f) => f.id}
        layout="table"
        selectionMode="multiple"
        aria-label="Local files"
      />,
    )
    const head = document.querySelector<HTMLElement>('[data-slot="data-list-header"]')!
    // Mounted at zero, its columns would sit 120px out of line with the rows underneath.
    expect(head.style.transform).toBe('translateX(-120px)')
  })

  const fixed: DataListColumn<File>[] = [
    { key: 'name', header: 'Name', width: 'minmax(180px,1fr)', cell: (f) => f.name },
    { key: 'collection', header: 'Collection', width: '120px', cell: (f) => f.collection },
    { key: 'mb', header: 'Size', width: '84px', cell: (f) => `${f.mb} MB` },
  ]

  it('rows hold the width their columns asked for, so a narrow body has something to scroll', () => {
    renderList({ columns: fixed, layout: 'table' })
    // 18 checkbox + 180 + 120 + 84 = 402, plus three 10px gutters between four tracks.
    const expected = 18 + 180 + 120 + 84 + 10 * 3
    const row = screen.getAllByRole('row').find((r) => r.dataset.slot === 'data-list-row')!
    const head = screen.getAllByRole('row').find((r) => r.dataset.slot === 'data-list-header')!
    expect(row.style.minWidth).toBe(`${expected}px`)
    // The header has to carry the same minimum or its columns drift out of line when scrolled.
    expect(head.style.minWidth).toBe(`${expected}px`)
  })

  it('a group band spans the full scrollable width, not just the visible part', () => {
    renderList({
      columns: fixed,
      layout: 'table',
      grouping: { groupOf: (f) => ({ key: f.collection, label: f.collection }) },
    })
    const band = document.querySelector<HTMLElement>('[data-slot="data-list-group"]')!
    expect(band.style.minWidth).toBe(`${18 + 180 + 120 + 84 + 10 * 3}px`)
  })

  it('a column may state a minimum for a width no parser can read', () => {
    renderList({
      layout: 'table',
      selectionMode: 'none',
      columns: [
        // `rem` cannot be resolved without laying the grid out, so the column says what it needs.
        { key: 'name', header: 'Name', width: '12rem', minWidth: 192, cell: (f: File) => f.name },
        { key: 'mb', header: 'Size', width: '120px', cell: (f: File) => `${f.mb}` },
      ],
    })
    const row = screen.getAllByRole('row').find((r) => r.dataset.slot === 'data-list-row')!
    expect(row.style.minWidth).toBe(`${192 + 120 + 10}px`)
  })

  it('columns that asked to be flexible demand nothing', () => {
    renderList({
      columns: [
        { key: 'name', header: 'Name', cell: (f: File) => f.name },
        { key: 'collection', header: 'Collection', cell: (f: File) => f.collection },
      ],
      layout: 'table',
      selectionMode: 'none',
    })
    const row = screen.getAllByRole('row').find((r) => r.dataset.slot === 'data-list-row')!
    // Both default to minmax(0,1fr): no fixed width was asked for, so nothing is forced.
    expect(row.style.minWidth).toBe('')
  })

  it('the compact layout wants no minimum — it has one column of rows', () => {
    renderList({
      columns: fixed,
      layout: 'compact',
      grouping: { groupOf: (f) => ({ key: f.collection, label: f.collection }) },
    })
    const band = document.querySelector<HTMLElement>('[data-slot="data-list-group"]')!
    expect(band.style.minWidth).toBe('')
  })
})

describe('DataList columns', () => {
  it('a two-column list keeps both columns when it collapses to two lines', () => {
    renderList({
      layout: 'compact',
      columns: [COLUMNS[0], COLUMNS[2]],
      compact: undefined,
    })
    const rows = screen.getAllByRole('row').filter((r) => r.dataset.slot === 'data-list-row')
    expect(rows[0].textContent).toContain('ember-crackle.wav')
    expect(rows[0].textContent).toContain('12.4 MB')
  })

  it('hides a hideable column when asked and ignores the request for one that is not', () => {
    const columns: DataListColumn<File>[] = [
      { ...COLUMNS[0] },
      { ...COLUMNS[1], hideable: true },
      { ...COLUMNS[2] },
    ]
    renderList({ columns, hiddenColumns: ['collection', 'name'] })
    const headers = screen.getAllByRole('columnheader').map((c) => c.textContent)
    expect(headers.some((h) => h?.includes('Collection'))).toBe(false)
    expect(headers.some((h) => h?.includes('Name'))).toBe(true)
  })
})
