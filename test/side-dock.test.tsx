/**
 * SideDock's resize handle: its grip is drawn while the dock is open, as BottomDock's is, so a side
 * panel's edge always reads as one that moves; a drag that will close the dock says so first.
 */
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SideDock } from '../src/react/side-dock'

const grip = () => document.querySelector('[data-slot="side-dock-grip"]')

describe('SideDock grip', () => {
  it('is shown at rest while the dock is open', () => {
    render(
      <SideDock defaultSize={320} minSize={280} resizeLabel="Resize">
        <p>inspector</p>
      </SideDock>
    )
    const g = grip()
    expect(g).not.toBeNull()
    expect(g!.className).toContain('bg-border')
    expect(g!.className).not.toMatch(/(^|\s)opacity-0(\s|$)/)
  })

  it('is hidden on a closed dock until the hand is over its edge', () => {
    render(
      <SideDock open={false} closeBelow={200} resizeLabel="Resize">
        <p>inspector</p>
      </SideDock>
    )
    expect(grip()!.className).toMatch(/(^|\s)opacity-0(\s|$)/)
    expect(grip()!.className).toContain('group-hover/handle:opacity-100')
  })

  it('warns while a drag would close the dock', () => {
    render(
      <SideDock defaultSize={320} minSize={280} closeBelow={200} resizeLabel="Resize">
        <p>inspector</p>
      </SideDock>
    )
    const handle = screen.getByRole('separator', { name: 'Resize' })
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 1000 })
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 1250 })
    expect(grip()!.className).toContain('bg-foreground/70')
  })

  it('holds at its minimum while dragged narrower, never squeezing what it holds', () => {
    render(
      <SideDock defaultSize={320} minSize={280} closeBelow={200} resizeLabel="Resize">
        <p>inspector</p>
      </SideDock>
    )
    const handle = screen.getByRole('separator', { name: 'Resize' })
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 1000 })
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 1100 })
    const dock = document.querySelector<HTMLElement>('[data-slot="side-dock"]')!
    expect(dock.style.width).toBe('280px')
    // Past the closing point it still holds, and warns.
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 1250 })
    expect(dock.style.width).toBe('280px')
    expect(grip()!.className).toContain('bg-foreground/70')
  })
})
