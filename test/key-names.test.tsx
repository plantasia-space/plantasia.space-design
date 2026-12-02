import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { Keys } from '../src/react/arrow'
import { noteName, visibleRows } from '../src/react/timeline/note-model'

const KIT = new Map([[36, { name: 'Bass Drum 1', short: 'Kick' }], [38, { name: 'Acoustic Snare', short: 'Snare', silent: true }]])

describe('key names', () => {
  it('reads one convention everywhere: C3 = 60', () => {
    expect(noteName(60)).toBe('C3')
  })

  it("folds to a kit's keys and the notes in use", () => {
    const notes = [{ id: 'a', pitch: 50, start: 0, length: 1, velocity: 100 }]
    expect(visibleRows(notes, [40, 60], true, [36, 38])).toEqual([50, 38, 36])
    expect(visibleRows([], [58, 60], false, [36, 38])).toEqual([60, 59, 58])
  })

  it("shows a host's names on Keys and reads them aloud", () => {
    const { container } = render(<Keys octave={1} keyNames={(note) => KIT.get(note) ?? null} />)
    const kick = container.querySelector('[data-note="36"]')!
    expect(kick.getAttribute('aria-label')).toBe('Bass Drum 1')
    expect(kick.textContent).toContain('Kick')
    expect(container.querySelector('[data-note="37"]')!.getAttribute('aria-label')).toBe('C♯1')
  })
})
