import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { PinchZoom } from '../src/react/pinch-zoom'

const surface = () => screen.getByTestId('zoom')
const renderZoom = (props: Partial<React.ComponentProps<typeof PinchZoom>> = {}) =>
  render(<PinchZoom data-testid="zoom" {...props}><img alt="" /></PinchZoom>)

describe('PinchZoom', () => {
  it('zooms on a double tap and goes back on the next', () => {
    const onZoomedChange = vi.fn()
    renderZoom({ onZoomedChange })
    expect(surface().dataset.zoomed).toBeUndefined()
    fireEvent.doubleClick(surface())
    expect(surface().dataset.zoomed).toBe('true')
    expect(surface().style.transform).toContain('scale(2.5)')
    expect(onZoomedChange).toHaveBeenLastCalledWith(true)
    fireEvent.doubleClick(surface())
    expect(surface().dataset.zoomed).toBeUndefined()
    expect(onZoomedChange).toHaveBeenLastCalledWith(false)
  })

  it('zooms with the wheel, never past its most', () => {
    renderZoom({ maxScale: 3 })
    fireEvent.wheel(surface(), { deltaY: -3000 })
    expect(surface().style.transform).toContain('scale(3)')
    fireEvent.wheel(surface(), { deltaY: 3000 })
    expect(surface().dataset.zoomed).toBeUndefined()
  })

  it('zooms with two fingers moving apart', () => {
    renderZoom()
    fireEvent.pointerDown(surface(), { pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerDown(surface(), { pointerId: 2, clientX: 200, clientY: 100 })
    fireEvent.pointerMove(surface(), { pointerId: 2, clientX: 300, clientY: 100 })
    expect(surface().style.transform).toContain('scale(2)')
  })

  it('forgets a finger lifted off it, so the next touch is no pinch', () => {
    renderZoom()
    fireEvent.pointerDown(surface(), { pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerUp(window, { pointerId: 1 })
    fireEvent.pointerDown(surface(), { pointerId: 2, clientX: 300, clientY: 100 })
    fireEvent.pointerMove(surface(), { pointerId: 2, clientX: 500, clientY: 100 })
    expect(surface().dataset.zoomed).toBeUndefined()
  })

  it('goes back to its size when what it holds changes, and stays there while disabled', () => {
    const { rerender } = renderZoom({ resetKey: 'a' })
    fireEvent.doubleClick(surface())
    expect(surface().dataset.zoomed).toBe('true')
    rerender(<PinchZoom data-testid="zoom" resetKey="b"><img alt="" /></PinchZoom>)
    expect(surface().dataset.zoomed).toBeUndefined()
    rerender(<PinchZoom data-testid="zoom" resetKey="b" disabled><img alt="" /></PinchZoom>)
    fireEvent.doubleClick(surface())
    expect(surface().dataset.zoomed).toBeUndefined()
  })
})
