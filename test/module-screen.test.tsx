import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render } from '@testing-library/react'
import { ModuleScreen, type ModuleScreenMarker } from '../src/react/module-components'
import { ScreenControls } from '../src/react/module-components/module-screen-controls'
import {
  PLOT_HEIGHT,
  areaPath,
  curvePath,
  gridColumns,
  markerPlotValue,
  markerValueAt,
  scenePaths,
  valueAtY,
  yOf,
} from '../src/react/module-components/module-screen-model'

/** jsdom does no layout — give an element a real box for pointer maths. */
function box(el: Element, rect: { left: number; top: number; width: number; height: number }) {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    ...rect, x: rect.left, y: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height, toJSON() {},
  } as DOMRect)
}

const RANGE = { min: -1.1, max: 1.1 }
const H = PLOT_HEIGHT.m

describe('ModuleScreen model', () => {
  it('maps range values to plot pixels and back, pinning outside values to the edge', () => {
    expect(yOf(0, RANGE, H)).toBe(H / 2)
    expect(yOf(1.1, RANGE, H)).toBe(3)
    expect(yOf(5, RANGE, H)).toBe(3)
    expect(valueAtY(yOf(0.5, RANGE, H), RANGE, H)).toBeCloseTo(0.5)
  })

  it('draws a dB threshold at its linear amplitude and reads a drag back in dB', () => {
    const clip = { axis: 'y' as const, value: -6, min: -48, max: 0, step: 0.01, scale: 'db-amplitude' as const, mirror: true }
    expect(markerPlotValue(clip)).toBeCloseTo(0.501, 3)
    const y = yOf(markerPlotValue(clip), RANGE, H)
    expect(markerValueAt(clip, y, RANGE, H)).toBeCloseTo(-6, 1)
    // The mirrored line below centre reads the same value.
    expect(markerValueAt(clip, yOf(-markerPlotValue(clip), RANGE, H), RANGE, H)).toBeCloseTo(-6, 1)
    // Above full scale clamps to max, the centre clamps to min.
    expect(markerValueAt(clip, 0, RANGE, H)).toBe(0)
    expect(markerValueAt(clip, H / 2, RANGE, H)).toBe(-48)
  })

  it('places a log marker on the frequency grid by the grid, whatever its own range', () => {
    const m = { axis: 'x' as const, value: 1000, min: 30, max: 18000, scale: 'log' as const }
    expect(markerPlotValue(m, { min: 20, max: 20000 })).toBeCloseTo(Math.log(50) / Math.log(1000))
    // A non-positive span can't be log: it falls back to linear instead of NaN.
    expect(markerPlotValue({ ...m, min: 0, max: 100, value: 50 })).toBe(0.5)
  })

  it('spreads a log x marker across its range', () => {
    const cutoff = { axis: 'x' as const, value: 632.46, min: 20, max: 20000, scale: 'log' as const }
    expect(markerPlotValue(cutoff)).toBeCloseTo(0.5, 3)
    expect(markerValueAt({ ...cutoff, step: 1 }, 0.5, RANGE, H)).toBe(632)
  })

  it('takes a curve out through the floor and back in, never along it', () => {
    // 0 → below the range → 0: the line leaves 1 px under the floor and re-enters there.
    const floor = yOf(RANGE.min, RANGE, H) + 1
    expect(curvePath([0, -5, 0], RANGE, 100, H)).toBe(`M0 42L50 ${floor}M50 ${floor}L100 42`)
    expect(curvePath([-5, -5], RANGE, 100, H)).toBe('')
  })

  it('closes a spectrum along the floor', () => {
    expect(areaPath([0, 1.1], RANGE, 100, H)).toBe(`M0 ${H}L0 42L100 3L100 ${H}Z`)
  })

  it('draws held samples as steps and curves as lines', () => {
    // Held samples each own a slot, so the last one is held to the right edge too.
    expect(curvePath([0, 1.1], RANGE, 100, H, true)).toBe('M0 42H50V3H100')
    expect(curvePath([0, 1.1], RANGE, 100, H)).toBe('M0 42L100 3')
    expect(curvePath([0], RANGE, 100, H)).toBe('')
  })

  it('lays out a linear grid in eighths and a log-frequency grid in decades', () => {
    expect(gridColumns('linear').major).toHaveLength(9)
    const log = gridColumns('log-frequency')
    expect(log.major[2]).toBeCloseTo(Math.log(50) / Math.log(1000))
    expect(log.minor.every(t => t > 0 && t < 1)).toBe(true)
    // 200–900 Hz and 2–9 kHz: nothing between 20 and 100 Hz, nothing past 10 kHz.
    expect(log.minor).toHaveLength(16)
    expect(log.minor[0]).toBeCloseTo(Math.log(10) / Math.log(1000))
    expect(log.minor[15]).toBeCloseTo(Math.log(450) / Math.log(1000))
  })
})

function clipMarker(over: Partial<ModuleScreenMarker> = {}): ModuleScreenMarker {
  return {
    id: 'clip', axis: 'y', value: -6, min: -48, max: 0, step: 0.01, default: 0,
    scale: 'db-amplitude', mirror: true, zone: 'beyond', active: true, label: 'Clip level', ...over,
  }
}

function plot() {
  const el = document.querySelector('[data-slot="module-screen-plot"]')!
  box(el, { left: 0, top: 0, width: 400, height: H })
  return el
}

describe('ModuleScreen', () => {
  it('shows label, state word, up to two readouts, and the layers in role order', () => {
    render(
      <ModuleScreen
        label="Output"
        state="engaged"
        stateLabel="Fold"
        layers={[{ role: 'signal', samples: [0, 1] }, { role: 'reference', samples: [0, 0.5] }]}
        readouts={[{ label: 'Clip level', value: '−6.0 dB', tone: 'accent' }, { value: '6 bit' }, { value: 'dropped' }]}
      />,
    )
    const root = document.querySelector('[data-slot="module-screen"]')!
    expect(root.getAttribute('data-state')).toBe('engaged')
    expect(root.textContent).toContain('Output')
    expect(root.textContent).toContain('Fold')
    expect(document.querySelectorAll('[data-readout]')).toHaveLength(2)
    expect([...document.querySelectorAll('[data-layer]')].map(p => p.getAttribute('data-layer'))).toEqual(['reference', 'signal'])
  })

  it('marks held samples on whichever layer declares dots', () => {
    render(<ModuleScreen layers={[{ role: 'push', samples: [0, 0.5, 1], dots: [0, 2, 9] }, { role: 'signal', samples: [0, 1] }]} />)
    expect(document.querySelector('[data-dots="push"]')!.getAttribute('d')!.match(/M/g)).toHaveLength(2)
    expect(document.querySelector('[data-dots="signal"]')).toBeNull()
  })

  it('keeps its colours when the caller passes a style, and draws no frame line', () => {
    render(<ModuleScreen colors="red;blue" style={{ width: 300 }} />)
    const root = document.querySelector<HTMLElement>('[data-slot="module-screen"]')!
    expect(root.style.width).toBe('300px')
    expect(root.style.color).toBe('blue')
    expect(root.style.borderColor).toBe('transparent')
  })

  it('fills the zone beyond an active marker only', () => {
    const { rerender } = render(<ModuleScreen markers={[clipMarker()]} />)
    expect(document.querySelector('[data-zone]')).not.toBeNull()
    rerender(<ModuleScreen markers={[clipMarker({ active: false })]} />)
    expect(document.querySelector('[data-zone]')).toBeNull()
  })

  it('drags a marker from where it was grabbed, live, and commits once on release', () => {
    const change = vi.fn()
    const commit = vi.fn()
    render(<ModuleScreen markers={[clipMarker({ onValueChange: change, onValueCommit: commit })]} />)
    const el = plot()
    const y = yOf(Math.pow(10, -6 / 20), RANGE, H)
    // Grab 4 px off the line: pressing alone never moves the value.
    fireEvent.pointerDown(el, { button: 0, clientX: 100, clientY: y + 4 })
    expect(change).not.toHaveBeenCalled()
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 100, clientY: yOf(1, RANGE, H) + 4 })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    expect(change).toHaveBeenLastCalledWith(0)
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit).toHaveBeenCalledWith(0)
  })

  it('ignores presses far from any marker', () => {
    const change = vi.fn()
    render(<ModuleScreen markers={[clipMarker({ onValueChange: change })]} />)
    fireEvent.pointerDown(plot(), { button: 0, clientX: 100, clientY: H / 2 })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 100, clientY: 5 })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    expect(change).not.toHaveBeenCalled()
  })

  it('resets to the default on double-click and commits', () => {
    const commit = vi.fn()
    render(<ModuleScreen markers={[clipMarker({ onValueChange: () => {}, onValueCommit: commit })]} />)
    const el = plot()
    const y = yOf(Math.pow(10, -6 / 20), RANGE, H)
    fireEvent.pointerDown(el, { button: 0, clientX: 100, clientY: y })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    fireEvent.pointerDown(el, { button: 0, clientX: 100, clientY: y })
    expect(commit).toHaveBeenCalledWith(0)
  })

  it('nudges a focused handle with the arrow keys', () => {
    const commit = vi.fn()
    render(<ModuleScreen markers={[clipMarker({ onValueChange: () => {}, onValueCommit: commit })]} />)
    fireEvent.keyDown(document.querySelector('[data-handle="clip"]')!, { key: 'ArrowUp' })
    expect(commit).toHaveBeenCalledWith(-5.52)
  })

  it('steps at least one step per key press, and jumps to the ends with Home / End', () => {
    const commit = vi.fn()
    const ratio = { id: 'r', axis: 'x' as const, value: 5, min: 1, max: 20, step: 1, onValueChange: () => {}, onValueCommit: commit }
    render(<ModuleScreen markers={[ratio]} />)
    const h = document.querySelector('[data-handle="r"]')!
    fireEvent.keyDown(h, { key: 'ArrowUp' })
    expect(commit).toHaveBeenLastCalledWith(6)
    fireEvent.keyDown(h, { key: 'End' })
    expect(commit).toHaveBeenLastCalledWith(20)
    fireEvent.keyDown(h, { key: 'Home' })
    expect(commit).toHaveBeenLastCalledWith(1)
  })

  it('fills beyond a line below zero downwards', () => {
    render(<ModuleScreen markers={[{ id: 'n', axis: 'y', value: -0.5, min: -1, max: 1, zone: 'beyond', active: true }]} />)
    const y = yOf(-0.5, RANGE, H)
    expect(document.querySelector('[data-zone]')!.getAttribute('d')).toBe(`M0 ${y}H1000V${H}H0Z`)
  })

  it('skips fractional dot indices instead of breaking the path', () => {
    render(<ModuleScreen layers={[{ role: 'signal', samples: [0, 0.5, 1], dots: [0, 1.5, 2] }]} />)
    const d = document.querySelector('[data-dots="signal"]')!.getAttribute('d')!
    expect(d).not.toContain('NaN')
    expect(d.match(/M/g)).toHaveLength(2)
  })

  it('treats a quick second press as a new drag when the marker has no default', () => {
    const change = vi.fn()
    render(<ModuleScreen markers={[clipMarker({ default: undefined, onValueChange: change })]} />)
    const el = plot()
    const y = yOf(Math.pow(10, -6 / 20), RANGE, H)
    fireEvent.pointerDown(el, { button: 0, clientX: 100, clientY: y })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    fireEvent.pointerDown(el, { button: 0, clientX: 100, clientY: y })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 100, clientY: yOf(1, RANGE, H) })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    expect(change).toHaveBeenLastCalledWith(0)
  })

  it('only blocks touch scrolling while a marker can be grabbed', () => {
    const { rerender } = render(<ModuleScreen markers={[clipMarker()]} />)
    const el = document.querySelector('[data-slot="module-screen-plot"]')!
    expect(el.className).not.toContain('touch-none')
    rerender(<ModuleScreen markers={[clipMarker({ onValueChange: () => {} })]} />)
    expect(el.className).toContain('touch-none')
  })

  it('calls the callbacks of the latest render when they change mid-drag', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = render(<ModuleScreen markers={[clipMarker({ onValueChange: () => {}, onValueCommit: first })]} />)
    const y = yOf(Math.pow(10, -6 / 20), RANGE, H)
    fireEvent.pointerDown(plot(), { button: 0, clientX: 100, clientY: y })
    rerender(<ModuleScreen markers={[clipMarker({ onValueChange: () => {}, onValueCommit: second })]} />)
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 100, clientY: yOf(1, RANGE, H) })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledWith(0)
  })

  it('is display-only when locked, read-only, or the marker has no onValueChange', () => {
    const change = vi.fn()
    const y = yOf(Math.pow(10, -6 / 20), RANGE, H)
    for (const props of [{ locked: true }, { readOnly: true }]) {
      const { unmount } = render(<ModuleScreen {...props} markers={[clipMarker({ onValueChange: change })]} />)
      fireEvent.pointerDown(plot(), { button: 0, clientX: 100, clientY: y })
      act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 100, clientY: 5 })) })
      act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
      unmount()
    }
    render(<ModuleScreen markers={[clipMarker()]} />)
    expect(document.querySelector('[data-handle="clip"]')!.getAttribute('tabindex')).toBe('-1')
    expect(change).not.toHaveBeenCalled()
  })
})

describe('ModuleScreen · point marker', () => {
  const R = { min: -42, max: 24 }
  const at = (hz: number) => (Math.log(hz / 20) / Math.log(1000)) * 400
  function point(over: Partial<Extract<ModuleScreenMarker, { axis: 'xy' }>> = {}): ModuleScreenMarker {
    return {
      id: 'cutoff', axis: 'xy', label: 'Cutoff and resonance', line: true, active: true,
      x: { value: 1000, min: 20, max: 20000, scale: 'log' },
      y: { value: 0, min: 0, max: 20, step: 0.01 },
      ...over,
    }
  }

  it('moves both values from where it was grabbed, and commits once', () => {
    const change = vi.fn()
    const commit = vi.fn()
    render(<ModuleScreen grid="log-frequency" range={R} markers={[point({ onValueChange: change, onValueCommit: commit })]} />)
    const el = plot()
    fireEvent.pointerDown(el, { button: 0, clientX: at(1000) + 3, clientY: yOf(0, R, H) - 2 })
    expect(change).not.toHaveBeenCalled()
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: at(2000) + 3, clientY: yOf(10, R, H) - 2 })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    const last = change.mock.calls.at(-1)![0]
    expect(last.x).toBeCloseTo(2000, 0)
    expect(last.y).toBeCloseTo(10, 1)
    expect(commit).toHaveBeenCalledTimes(1)
  })

  it('is grabbed as a point, not as a whole vertical line', () => {
    const change = vi.fn()
    render(<ModuleScreen grid="log-frequency" range={R} markers={[point({ onValueChange: change })]} />)
    fireEvent.pointerDown(plot(), { button: 0, clientX: at(1000), clientY: yOf(24, R, H) })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: at(3000), clientY: 10 })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    expect(change).not.toHaveBeenCalled()
  })

  it('nudges x with Left / Right and y with Up / Down', () => {
    const change = vi.fn()
    render(<ModuleScreen grid="log-frequency" range={R} markers={[point({ onValueChange: change })]} />)
    const h = document.querySelector('[data-handle="cutoff"]')!
    fireEvent.keyDown(h, { key: 'ArrowRight' })
    expect(change.mock.calls[0][0].x).toBeGreaterThan(1000)
    expect(change.mock.calls[0][0].y).toBe(0)
    fireEvent.keyDown(h, { key: 'ArrowUp' })
    expect(change.mock.calls[1][0]).toEqual({ x: 1000, y: 0.2 })
  })

  it('moves y by at least one step on a fine Shift nudge', () => {
    const change = vi.fn()
    render(<ModuleScreen range={R} markers={[point({ y: { value: 0, min: 0, max: 20, step: 0.2 }, onValueChange: change })]} />)
    fireEvent.keyDown(document.querySelector('[data-handle="cutoff"]')!, { key: 'ArrowUp', shiftKey: true })
    expect(change).toHaveBeenCalledWith({ x: 1000, y: 0.2 })
  })

  it('draws its line only when asked', () => {
    const { container, rerender } = render(<ModuleScreen range={R} markers={[point()]} />)
    expect(container.querySelector('[data-marker="cutoff"]')).toBeTruthy()
    rerender(<ModuleScreen range={R} markers={[point({ line: false })]} />)
    expect(container.querySelector('[data-marker="cutoff"]')).toBeNull()
  })
})

describe('ModuleScreen · numbered points', () => {
  const R = { min: -18, max: 18 }
  const W = 400
  const at = (hz: number) => (Math.log(hz / 20) / Math.log(1000)) * W
  type Point = Extract<ModuleScreenMarker, { axis: 'xy' }>
  function band(id: string, hz: number, gain: number, over: Partial<Point> = {}): Point {
    return {
      id, axis: 'xy', text: id, label: `Band ${id}`, active: true,
      x: { value: hz, min: 20, max: 20000, scale: 'log' },
      y: { value: gain, min: -15, max: 15 },
      ...over,
    }
  }
  const screen = (markers: ModuleScreenMarker[]) =>
    render(<ModuleScreen grid="log-frequency" range={R} markers={markers} />)
  const up = () => act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
  const move = (clientX: number, clientY: number) =>
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY })) })

  it('draws the text inside, rings the selected point, and marks off and diamond points', () => {
    const { container } = screen([
      band('1', 100, 0, { off: true, shape: 'diamond' }),
      band('2', 1000, 3, { selected: true }),
    ])
    const one = container.querySelector('[data-handle="1"]')!
    const two = container.querySelector('[data-handle="2"]')!
    expect(one.textContent).toBe('1')
    expect(one.getAttribute('data-off')).toBe('true')
    expect(one.getAttribute('data-shape')).toBe('diamond')
    expect(one.querySelector('[data-ring]')).toBeNull()
    expect(two.getAttribute('data-selected')).toBe('true')
    expect(two.querySelector('[data-ring]')).toBeTruthy()
    // A numbered point draws its line to the axis only while selected.
    expect(container.querySelector('[data-marker="1"]')).toBeNull()
    expect(container.querySelector('[data-marker="2"]')).toBeTruthy()
  })

  it('draws a point at plotY when its height means something else', () => {
    const { container } = screen([band('1', 1000, 0.71, { shape: 'diamond', plotY: -3, y: { value: 0.71, min: 0.1, max: 18, scale: 'log' } })])
    const el = container.querySelector<HTMLElement>('[data-handle="1"]')!
    expect(el.style.top).toBe(`${yOf(-3, R, H)}px`)
  })

  it('selects on press, and a selected point wins a near-tie with its neighbour', () => {
    const pick1 = vi.fn()
    const pick2 = vi.fn()
    screen([
      band('1', 1000, 0, { onSelect: pick1, onValueChange: vi.fn() }),
      band('2', 1100, 0, { onSelect: pick2, selected: true, onValueChange: vi.fn() }),
    ])
    const mid = (at(1000) + at(1100)) / 2
    // Slightly nearer to 1, but 2 is selected.
    fireEvent.pointerDown(plot(), { button: 0, clientX: mid - 1, clientY: yOf(0, R, H) })
    up()
    expect(pick2).toHaveBeenCalledTimes(1)
    expect(pick1).not.toHaveBeenCalled()
  })

  it('calls onDouble on a quick second press instead of dragging', () => {
    const double = vi.fn()
    const change = vi.fn()
    screen([band('1', 1000, 0, { onDouble: double, onValueChange: change })])
    const el = plot()
    fireEvent.pointerDown(el, { button: 0, clientX: at(1000), clientY: yOf(0, R, H) })
    up()
    fireEvent.pointerDown(el, { button: 0, clientX: at(1000), clientY: yOf(0, R, H) })
    move(at(3000), yOf(6, R, H))
    up()
    expect(double).toHaveBeenCalledTimes(1)
    expect(change).not.toHaveBeenCalled()
  })

  it('sets the width from either bracket, before any point', () => {
    const width = vi.fn()
    const commit = vi.fn()
    const point = vi.fn()
    // 1 octave wide: the brackets sit half an octave either side.
    screen([band('1', 1000, 0, { selected: true, onValueChange: point, width: { value: 1, min: 0.08, max: 6.7, onValueChange: width, onValueCommit: commit } })])
    const el = plot()
    const ppo = W / Math.log2(1000)
    fireEvent.pointerDown(el, { button: 0, clientX: at(1000) + ppo / 2, clientY: yOf(0, R, H) })
    move(at(1000) + ppo, yOf(0, R, H))
    up()
    expect(width.mock.calls.at(-1)![0]).toBeCloseTo(2, 5)
    expect(commit).toHaveBeenCalledTimes(1)
    expect(point).not.toHaveBeenCalled()
  })

  it('moves a narrow selected point pressed on its centre, not its width', () => {
    const width = vi.fn()
    const point = vi.fn()
    // Q ≈ 18: the brackets sit at their minimum distance, inside the hit radius of the point.
    screen([band('1', 1000, 0, { selected: true, onValueChange: point, width: { value: 0.08, min: 0.08, max: 6.7, onValueChange: width } })])
    fireEvent.pointerDown(plot(), { button: 0, clientX: at(1000), clientY: yOf(0, R, H) })
    move(at(1200), yOf(3, R, H))
    up()
    expect(width).not.toHaveBeenCalled()
    expect(point).toHaveBeenCalled()
  })

  it("selects and double-presses a point that can't be dragged, and Alt-drags its width", () => {
    const pick = vi.fn()
    const double = vi.fn()
    const width = vi.fn()
    screen([band('1', 1000, 0, { selected: true, onSelect: pick, onDouble: double, width: { value: 2, min: 0.08, max: 6.7, onValueChange: width } })])
    const y = yOf(0, R, H)
    fireEvent.pointerDown(plot(), { button: 0, clientX: at(1000), clientY: y, altKey: true })
    move(at(1000), y - 30)
    up()
    expect(pick).toHaveBeenCalledTimes(1)
    expect(width.mock.calls.at(-1)![0]).toBeCloseTo(1, 5)
    fireEvent.pointerDown(plot(), { button: 0, clientX: at(1000), clientY: y })
    up()
    expect(double).toHaveBeenCalledTimes(1)
  })

  it('shows the brackets only on the selected point', () => {
    const w = { value: 1, min: 0.08, max: 6.7, onValueChange: vi.fn() }
    const { container, rerender } = render(<ModuleScreen grid="log-frequency" range={R} markers={[band('1', 1000, 0, { width: w })]} />)
    expect(container.querySelector('[data-bracket]')).toBeNull()
    rerender(<ModuleScreen grid="log-frequency" range={R} markers={[band('1', 1000, 0, { width: w, selected: true })]} />)
    expect(container.querySelectorAll('[data-bracket]')).toHaveLength(2)
  })

  it('narrows the width on an Alt-drag upwards', () => {
    const width = vi.fn()
    const point = vi.fn()
    screen([band('1', 1000, 0, { selected: true, onValueChange: point, width: { value: 2, min: 0.08, max: 6.7, onValueChange: width } })])
    const y = yOf(0, R, H)
    fireEvent.pointerDown(plot(), { button: 0, clientX: at(1000), clientY: y, altKey: true })
    move(at(1000), y - 30)
    up()
    // 30 px up is one halving.
    expect(width.mock.calls.at(-1)![0]).toBeCloseTo(1, 5)
    expect(point).not.toHaveBeenCalled()
  })

  it('moves a yRel point by travel, never jumping to the pointer', () => {
    const change = vi.fn()
    const q = { value: 1, min: 0.1, max: 10, scale: 'log' as const }
    screen([band('1', 1000, 0, { shape: 'diamond', yRel: true, plotY: 0, y: q, onValueChange: change })])
    const y = yOf(0, R, H)
    fireEvent.pointerDown(plot(), { button: 0, clientX: at(1000), clientY: y })
    // Half the plot height up is half of y's log travel: 1 → 10^0.5 × … on a 0.1–10 axis.
    move(at(1000), y - (H - 6) / 4)
    up()
    const last = change.mock.calls.at(-1)![0]
    expect(last.x).toBeCloseTo(1000, 0)
    expect(last.y).toBeCloseTo(Math.pow(10, 0.5), 2)
  })

  it('draws a mapped travel as bars with the axis tag', () => {
    const { container } = screen([band('4', 750, 2, { travel: { y: [-8, 8], x: [500, 1000], tag: 'y' } })])
    expect(container.querySelector('[data-travel-tag]')!.textContent).toBe('y')
  })

  it('draws parts faintly, the accent part dashed, and the spectrum as a fill', () => {
    const { container } = render(
      <ModuleScreen
        range={R}
        layers={[
          { role: 'spectrum', samples: [-10, -12, -14] },
          { role: 'part', samples: [0, 3, 0] },
          { role: 'part', samples: [0, -4, 0], tone: 'accent' },
          { role: 'signal', samples: [0, -1, 0] },
        ]}
      />,
    )
    expect(container.querySelectorAll('[data-layer="part"]')).toHaveLength(2)
    expect(container.querySelector('[data-layer="part"][data-tone="accent"]')!.getAttribute('stroke-dasharray')).toBe('3 2')
    expect(container.querySelector('[data-layer="spectrum"]')!.getAttribute('d')).toMatch(/Z$/)
    // Spectrum and parts are drawn under the signal.
    const order = Array.from(container.querySelectorAll('[data-layer]')).map(el => el.getAttribute('data-layer'))
    expect(order).toEqual(['spectrum', 'part', 'part', 'signal'])
  })
})

describe('ModuleScreen · bands and live lines', () => {
  const log = { axis: 'x' as const, min: 20, max: 20000, scale: 'log' as const }

  it('draws a reach bar with a wash over its span and its label', () => {
    const { container } = render(
      <ModuleScreen grid="log-frequency" bands={[{ from: 200, to: 2000, label: 'LFO' }, { from: 20, to: 200, row: 1, label: 'Env' }]} />,
    )
    expect(container.querySelectorAll('[data-band]')).toHaveLength(2)
    expect(container.querySelectorAll('[data-band-wash]')).toHaveLength(2)
    const tags = Array.from(container.querySelectorAll('[data-band-tag]')).map(t => t.textContent)
    expect(tags).toEqual(['LFO', 'Env'])
    // 200 Hz – 2 kHz: one decade from a third of the way across.
    expect(container.querySelector('[data-band]')!.getAttribute('d')).toMatch(/^M333\.\d+ 80H666\.\d+/)
  })

  it('draws a live line with its tag and no handle, and never grabs it', () => {
    const onValueChange = vi.fn()
    const markers: ModuleScreenMarker[] = [
      { id: 'cutoff', ...log, value: 1000, onValueChange },
      { id: 'live-l', ...log, value: 1000, live: true, tag: 'L', onValueChange: vi.fn() },
      { id: 'live-r', ...log, value: 2000, live: true, tag: 'R', tagRow: 1 },
    ]
    const { container } = render(<ModuleScreen grid="log-frequency" markers={markers} />)
    expect(container.querySelectorAll('[data-handle]')).toHaveLength(1)
    expect(Array.from(container.querySelectorAll('[data-live-tag]')).map(t => t.textContent)).toEqual(['L', 'R'])
    expect(container.querySelector('[data-marker="live-l"]')).toBeTruthy()
  })
})

describe('ModuleScreen · bare', () => {
  it('drops its frame, background and grid dots, and keeps its curves', () => {
    const layers = [{ role: 'signal' as const, samples: [0, 0.5, 0] }]
    const framed = render(<ModuleScreen label="Response" layers={layers} />).container.querySelector<HTMLElement>('[data-slot="module-screen"]')!
    expect(framed.className).toMatch(/\bborder\b/)
    expect(framed.querySelector('[data-grid]')).not.toBeNull()
    const bare = render(<ModuleScreen label="Response" layers={layers} bare />).container.querySelector<HTMLElement>('[data-slot="module-screen"]')!
    expect(bare.getAttribute('data-bare')).toBe('true')
    expect(bare.className).not.toMatch(/\bborder\b|bg-background/)
    expect(bare.style.borderColor).toBe('')
    expect(bare.querySelector('[data-grid]')).toBeNull()
    expect(bare.querySelector('[data-layer="signal"]')).not.toBeNull()
  })
})

describe('ModuleScreen spans and muted lines', () => {
  it('draws a muted live line in grey with its tag', () => {
    const { container } = render(<ModuleScreen markers={[{ id: 'normal', axis: 'x', live: true, tone: 'muted', tag: '100 %', value: 100, min: -100, max: 400 }]} />)
    const line = container.querySelector('[data-marker="normal"]')!
    expect(line.getAttribute('stroke')).toContain('55%')
    expect(container.querySelector('[data-live-tag]')!.textContent).toBe('100 %')
    expect(container.querySelector('[data-handle="normal"]')).toBeNull()
  })

  it('draws spans with their labels, muted or in the accent', () => {
    const { container } = render(<ModuleScreen spans={[{ from: 0, to: 0.2, tone: 'muted', label: 'Reverse' }, { from: 0.5, to: 0.6, y0: -0.5, y1: 0.5 }]} />)
    expect(container.querySelectorAll('[data-span="muted"]')).toHaveLength(1)
    expect(container.querySelectorAll('[data-span="accent"]')).toHaveLength(1)
    expect(container.querySelector('[data-span-tag]')!.textContent).toBe('Reverse')
  })

  it('bounds a span the same whichever way round y0 and y1 come', () => {
    const box = (y0: number, y1: number) => {
      const { container } = render(<ModuleScreen spans={[{ from: 0.5, to: 0.6, y0, y1 }]} />)
      return container.querySelector('[data-span]')!.getAttribute('d')
    }
    const d = box(-0.5, 0.5)!
    // A real band, not the 2 px line a reversed pair used to collapse to.
    const ys = [...d.matchAll(/[MV]\s*[\d.]+[ ,]([\d.]+)|V\s*([\d.]+)/g)].map(m => Number(m[1] ?? m[2]))
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(2)
    expect(box(0.5, -0.5)).toBe(d)
  })
})

describe('ModuleScreen wave and grains', () => {
  it('draws a still waveform, and the grains as squares with trails, hollow when reversed', () => {
    const { container } = render(
      <ModuleScreen
        range={{ min: -1.15, max: 1.15 }}
        wave={[0.2, 0.8, 0.5]}
        grains={[{ x0: 0.4, x1: 0.42, y: 0.3 }, { x0: 0.5, x1: 0.48, y: -0.2, rev: true }]}
      />,
    )
    const wave = container.querySelector('[data-wave]')!
    expect(wave.getAttribute('d')).toMatch(/^M0 .*Z$/)
    expect(container.querySelector('[data-grain-trails]')!.getAttribute('d')!.match(/M/g)!.length).toBe(2)
    expect(container.querySelector('[data-grains="forward"]')!.getAttribute('d')!.match(/M/g)!.length).toBe(1)
    expect(container.querySelector('[data-grains="reverse"]')!.getAttribute('d')!.match(/M/g)!.length).toBe(1)
  })

  it('draws neither without them', () => {
    const { container } = render(<ModuleScreen />)
    expect(container.querySelector('[data-wave]')).toBeNull()
    expect(container.querySelector('[data-grains]')).toBeNull()
  })
})

describe('ModuleScreen art', () => {
  const art = {
    faint: 'M0 740H1000',
    body: 'M10 360L10 100',
    accent: 'M20 360L20 600',
    nodes: [{ x: 0.1, y: 0.86, r: 3 }, { x: 0.5, y: 0.86, r: 1.6 }, { x: 0.9, y: 0.86, r: 1.6 }],
    dots: [{ x: 0.3, y: 0.36, r: 2.5 }],
    tags: [{ x: 0.5, y: 0.995, t: 'C4', anchor: 'middle' as const }, { x: 0.1, y: 0.995, t: 'Snare', accent: true }],
    tagsMinPlot: 60,
  }

  it('stretches the drawing to the plot, one path per tone, and draws squares by size', () => {
    const { container } = render(<ModuleScreen plotHeight={84} art={art} />)
    expect(container.querySelector('[data-art]')!.getAttribute('transform')).toBe(`scale(1 ${84 / 1000})`)
    expect(container.querySelector('[data-art-tone="faint"]')!.getAttribute('d')).toBe('M0 740H1000')
    expect(container.querySelector('[data-art-tone="strong"]')).toBeNull()
    expect(container.querySelector('[data-art-nodes="3"]')!.getAttribute('d')).toBe(`M100 ${0.86 * 84}h0`)
    expect(container.querySelector('[data-art-nodes="1.6"]')!.getAttribute('d')!.match(/M/g)!.length).toBe(2)
    expect(container.querySelector('[data-art-dots="2.5"]')!.getAttribute('stroke-width')).toBe('5')
    const tags = container.querySelectorAll('[data-art-tag]')
    expect([...tags].map((t) => t.textContent)).toEqual(['C4', 'Snare'])
    expect((tags[0] as HTMLElement).style.transform).toBe('translateX(-50%)')
  })

  it('hides the tags on a short plot, and draws nothing without art', () => {
    const { container, rerender } = render(<ModuleScreen plotHeight={48} art={art} />)
    expect(container.querySelector('[data-art-tag]')).toBeNull()
    expect(container.querySelector('[data-art]')).not.toBeNull()
    rerender(<ModuleScreen plotHeight={48} />)
    expect(container.querySelector('[data-art]')).toBeNull()
    expect(container.querySelector('[data-art-nodes]')).toBeNull()
  })

  it('draws an art made from the plot\'s size, again when the height changes', () => {
    const made = vi.fn((plot: { width: number; height: number }) => ({ faint: `M0 ${plot.height}H1000` }))
    const { container, rerender } = render(<ModuleScreen plotHeight={120} art={made} />)
    expect(container.querySelector('[data-art-tone="faint"]')!.getAttribute('d')).toBe('M0 120H1000')
    rerender(<ModuleScreen plotHeight={200} art={made} />)
    expect(container.querySelector('[data-art-tone="faint"]')!.getAttribute('d')).toBe('M0 200H1000')
    const calls = made.mock.calls.length
    rerender(<ModuleScreen plotHeight={200} art={made} />)
    expect(made.mock.calls.length).toBe(calls)
  })
})

describe('ModuleScreen zoom', () => {
  it('turns the wheel over the plot into zoom steps at the pointer, and keeps the page still', () => {
    const onZoom = vi.fn()
    const { container } = render(<ModuleScreen onZoom={onZoom} />)
    const plot = container.querySelector('[data-slot="module-screen-plot"]')!
    box(plot, { left: 0, top: 0, width: 200, height: 84 })
    const wheel = new WheelEvent('wheel', { deltaY: -100, clientX: 50, cancelable: true })
    plot.dispatchEvent(wheel)
    expect(onZoom).toHaveBeenCalledWith(1, 0.25)
    expect(wheel.defaultPrevented).toBe(true)
  })

  it('lets the page scroll when there is nothing to zoom', () => {
    const { container } = render(<ModuleScreen onZoom={() => false} />)
    const wheel = new WheelEvent('wheel', { deltaY: 100, cancelable: true })
    container.querySelector('[data-slot="module-screen-plot"]')!.dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(false)
  })

  it('leaves the wheel alone without onZoom', () => {
    const { container } = render(<ModuleScreen />)
    const wheel = new WheelEvent('wheel', { deltaY: 100, cancelable: true })
    container.querySelector('[data-slot="module-screen-plot"]')!.dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(false)
  })
})

describe('ModuleScreen scene', () => {
  it('draws items of the same look as one path, in plot-height units from the bottom centre', () => {
    const out = scenePaths([
      { pts: [[0, 0], [1, 1]] },
      { pts: [[-1, 0], [0, 0.5]] },
      { c: [0, 0], r: 2, fill: 'accent', ink: 'none' },
    ], 64)
    expect(out).toHaveLength(2)
    // unit = 64 - 2·3 = 58 px; y = 0 sits on the bottom inset (61 px)
    expect(out[0].d).toBe('M0 61L58 3M-58 61L0 32')
    expect(out[0].look).toEqual({ ink: 'fg', fill: 'none', w: 1, op: 1, fillOp: 1 })
    expect(out[1].look.fill).toBe('accent')
  })

  it('paints a scene item in a colour of its own, beside the screen\'s named inks', () => {
    const scene = [
      { rect: [0, 0, 0.1, 0.1], fill: 'accent', ink: 'none' },
      { rect: [0.2, 0, 0.3, 0.1], fill: 'var(--window, #0000ff)', ink: 'none' },
      { pts: [[0, 0], [1, 1]], ink: 'rgb(1, 2, 3)' },
      { pts: [[0, 1], [1, 0]], ink: 'muted' },
    ] as const
    const { container } = render(<ModuleScreen label="Light" layers={[]} scene={scene} colors="#ff0000;#ffffff" />)
    const paths = [...container.querySelectorAll('svg[data-scene] path')]
    expect(paths.map((path) => path.getAttribute('fill'))).toEqual(['#ff0000', 'var(--window, #0000ff)', 'none', 'none'])
    expect(paths.map((path) => path.getAttribute('stroke'))).toEqual(['none', 'none', 'rgb(1, 2, 3)', '#ffffff'])
  })

  it('draws a scene over the plot and hides the grid dots', () => {
    const { container, rerender } = render(<ModuleScreen label="Reduction" layers={[]} />)
    expect(container.querySelector('[data-grid]')).not.toBeNull()
    rerender(<ModuleScreen label="Reduction" layers={[]} scene={[{ rect: [0, 0, 0.1, 0.1], fill: 'accent', ink: 'none' }]} />)
    expect(container.querySelector('[data-grid]')).toBeNull()
    expect(container.querySelectorAll('svg[data-scene] path')).toHaveLength(1)
  })

  it('fades a stroke along x: one gradient per distinct fade, shared by the items that have it', () => {
    const fade = [0, 0.5, 0.8, 0.07] as const
    const out = scenePaths([{ pts: [[-1, 0], [1, 0]], fade }, { pts: [[-1, 0.5], [1, 0.5]], fade }, { pts: [[-1, 1], [1, 1]] }], 64)
    expect(out).toHaveLength(2)
    expect(out[0].look.fade).toEqual([0, 29, 0.8, 0.07])
    const { container } = render(<ModuleScreen label="Sheaf" layers={[]} scene={[{ pts: [[-1, 0], [1, 0]], fade }, { pts: [[-1, 1], [1, 1]] }]} />)
    const gradients = container.querySelectorAll('svg[data-scene] linearGradient')
    expect(gradients).toHaveLength(1)
    const paths = container.querySelectorAll('svg[data-scene] path')
    expect(paths[0].getAttribute('stroke')).toBe(`url(#${gradients[0].id})`)
    expect(paths[0].getAttribute('stroke-opacity')).toBe('1')
    expect(gradients[0].querySelectorAll('stop')[1].getAttribute('stop-opacity')).toBe('0.07')
    expect(paths[1].getAttribute('stroke')).not.toContain('url(')
  })
})

describe('ModuleScreen · hold and drop between taps', () => {
  const H_PX = PLOT_HEIGHT.m
  /** Two pads a scene unit apart, both taking a drop; the scene draws each frame's drag. */
  function pads({ onTap = vi.fn(), onDrop = vi.fn(), frames = [] as unknown[] } = {}) {
    const taps = () => [
      { c: [-0.5, 0.5] as const, r: 12, label: 'Pad 1', onTap: () => onTap(0), onDrop: (t: number) => onDrop(0, t) },
      { c: [0.5, 0.5] as const, r: 12, label: 'Pad 2', onTap: () => onTap(1), onDrop: (t: number) => onDrop(1, t) },
    ]
    const scene = (frame: { drag?: unknown }) => { frames.push(frame.drag ?? null); return [] }
    const view = render(<ModuleScreen label="Kit" layers={[]} scene={scene} taps={taps} />)
    const plot = view.container.querySelector('[data-slot="module-screen-plot"]')!
    box(plot, { left: 0, top: 0, width: 200, height: H_PX })
    return { ...view, onTap, onDrop, frames, pad: (name: string) => view.getByRole('button', { name }) }
  }
  const unit = H_PX - 2 * 3
  // Unmeasured here (no ResizeObserver): the taps are drawn, and hit, about a 240 px panel's centre.
  const at = (x: number, y: number) => ({ clientX: 1.05 * unit + x * unit, clientY: H_PX - 3 - y * unit })

  it('taps on a short press, and never lifts', () => {
    vi.useFakeTimers()
    const { pad, onTap, onDrop, frames } = pads()
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 1, button: 0, ...at(-0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(100) })
    fireEvent.pointerUp(pad('Pad 1'), { pointerId: 1 })
    fireEvent.click(pad('Pad 1'), { detail: 1 })
    expect(onTap).toHaveBeenCalledWith(0)
    expect(onDrop).not.toHaveBeenCalled()
    expect(frames.every((d) => d === null)).toBe(true)
    vi.useRealTimers()
  })

  it('lifts after a hold, follows the pointer over another pad, and drops there without a tap', () => {
    vi.useFakeTimers()
    const { pad, onTap, onDrop, frames } = pads()
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 1, button: 0, ...at(-0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(400) })
    expect(frames.at(-1)).toEqual({ from: 0, over: null, at: null })
    fireEvent.pointerMove(pad('Pad 1'), { pointerId: 1, ...at(0.3, 0.5) })
    fireEvent.pointerMove(pad('Pad 1'), { pointerId: 1, ...at(0.48, 0.52) })
    // Moves are drawn once an animation frame: the latest of them.
    const drawn = frames.length
    act(() => { vi.advanceTimersByTime(20) })
    expect(frames.length).toBe(drawn + 1)
    expect(frames.at(-1)).toMatchObject({ from: 0, over: 1 })
    fireEvent.pointerUp(pad('Pad 1'), { pointerId: 1, ...at(0.48, 0.52) })
    fireEvent.click(pad('Pad 1'), { detail: 1 })
    expect(onDrop).toHaveBeenCalledWith(0, 1)
    expect(onTap).not.toHaveBeenCalled()
    expect(frames.at(-1)).toMatchObject({ from: 0, over: 1, done: true })
    act(() => { vi.advanceTimersByTime(400) })
    expect(frames.at(-1)).toBeNull()
    vi.useRealTimers()
  })

  it('leaves a press that moves before the hold to the page: no lift', () => {
    vi.useFakeTimers()
    const { pad, onDrop, frames } = pads()
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 1, button: 0, ...at(-0.5, 0.5) })
    fireEvent.pointerMove(pad('Pad 1'), { pointerId: 1, ...at(-0.2, 0.5) })
    act(() => { vi.advanceTimersByTime(400) })
    expect(frames.every((d) => d === null)).toBe(true)
    expect(onDrop).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('swallows only the click a drag ends with: after a cancelled drag the next tap still taps', () => {
    vi.useFakeTimers()
    const { pad, onTap } = pads()
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 1, button: 0, ...at(-0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(400) })
    // Cancelled (a touch the browser took): no click follows.
    fireEvent.pointerCancel(pad('Pad 1'), { pointerId: 1 })
    fireEvent.pointerDown(pad('Pad 2'), { pointerId: 2, button: 0, ...at(0.5, 0.5) })
    fireEvent.pointerUp(pad('Pad 2'), { pointerId: 2 })
    fireEvent.click(pad('Pad 2'), { detail: 1 })
    expect(onTap).toHaveBeenCalledWith(1)
    // A click that comes long after a drop taps too.
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 3, button: 0, ...at(-0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(400) })
    fireEvent.pointerUp(pad('Pad 1'), { pointerId: 3 })
    act(() => { vi.advanceTimersByTime(1000) })
    fireEvent.click(pad('Pad 1'), { detail: 1 })
    expect(onTap).toHaveBeenCalledWith(0)
    onTap.mockClear()
    // A key on a pad right after a drop is a tap, and a second finger doesn't spare the drop's click.
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 4, button: 0, ...at(-0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(400) })
    fireEvent.pointerUp(pad('Pad 1'), { pointerId: 4 })
    fireEvent.click(pad('Pad 2'))
    expect(onTap).toHaveBeenCalledWith(1)
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 5, button: 0, ...at(-0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(400) })
    fireEvent.pointerDown(pad('Pad 2'), { pointerId: 6, button: 0, ...at(0.5, 0.5) })
    fireEvent.pointerUp(pad('Pad 1'), { pointerId: 5 })
    fireEvent.click(pad('Pad 1'), { detail: 1 })
    expect(onTap).not.toHaveBeenCalledWith(0)
    vi.useRealTimers()
  })

  it('holds the pointer from the press: a press whose capture is lost ends, and the next drop works', () => {
    vi.useFakeTimers()
    const { pad, onDrop, frames } = pads()
    const capture = vi.fn()
    pad('Pad 1').setPointerCapture = capture
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 1, button: 0, ...at(-0.5, 0.5) })
    expect(capture).toHaveBeenCalledWith(1)
    act(() => { vi.advanceTimersByTime(400) })
    fireEvent.lostPointerCapture(pad('Pad 1'), { pointerId: 1 })
    expect(frames.at(-1)).toBeNull()
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 2, button: 0, ...at(-0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(400) })
    fireEvent.pointerMove(pad('Pad 1'), { pointerId: 2, ...at(0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(20) })
    fireEvent.pointerUp(pad('Pad 1'), { pointerId: 2, ...at(0.5, 0.5) })
    expect(onDrop).toHaveBeenCalledWith(0, 1)
    vi.useRealTimers()
  })

  it('drops nowhere when let go away from another pad', () => {
    vi.useFakeTimers()
    const { pad, onDrop, frames } = pads()
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 1, button: 0, ...at(-0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(400) })
    fireEvent.pointerMove(pad('Pad 1'), { pointerId: 1, ...at(0, 0.1) })
    fireEvent.pointerUp(pad('Pad 1'), { pointerId: 1 })
    expect(onDrop).not.toHaveBeenCalled()
    expect(frames.at(-1)).toBeNull()
    vi.useRealTimers()
  })
})

describe('ModuleScreen · a tap\'s second action', () => {
  function pads() {
    const onTap = vi.fn()
    const onAlt = vi.fn()
    const taps = [{ c: [0, 0.5] as const, r: 12, label: 'Pad 1', onTap, onAlt }]
    const view = render(<ModuleScreen label="Kit" layers={[]} scene={[]} taps={taps} />)
    return { onTap, onAlt, pad: view.getByRole('button', { name: 'Pad 1' }) }
  }

  it('a Shift-click takes the second action, a plain click taps', () => {
    const { pad, onTap, onAlt } = pads()
    fireEvent.click(pad, { detail: 1, shiftKey: true })
    expect(onAlt).toHaveBeenCalledTimes(1)
    expect(onTap).not.toHaveBeenCalled()
    fireEvent.click(pad, { detail: 1 })
    expect(onTap).toHaveBeenCalledTimes(1)
  })

  it('a hold takes it, and the click it ends with doesn\'t tap; a short press still taps', () => {
    vi.useFakeTimers()
    const { pad, onTap, onAlt } = pads()
    fireEvent.pointerDown(pad, { pointerId: 1, button: 0, clientX: 10, clientY: 10 })
    act(() => { vi.advanceTimersByTime(600) })
    expect(onAlt).toHaveBeenCalledTimes(1)
    fireEvent.pointerUp(pad, { pointerId: 1 })
    fireEvent.click(pad, { detail: 1 })
    expect(onTap).not.toHaveBeenCalled()
    fireEvent.pointerDown(pad, { pointerId: 2, button: 0, clientX: 10, clientY: 10 })
    act(() => { vi.advanceTimersByTime(100) })
    fireEvent.pointerUp(pad, { pointerId: 2 })
    fireEvent.click(pad, { detail: 1 })
    expect(onTap).toHaveBeenCalledTimes(1)
    expect(onAlt).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('a press that moves before the hold takes no second action', () => {
    vi.useFakeTimers()
    const { pad, onAlt } = pads()
    fireEvent.pointerDown(pad, { pointerId: 1, button: 0, clientX: 10, clientY: 10 })
    fireEvent.pointerMove(pad, { pointerId: 1, clientX: 30, clientY: 10 })
    act(() => { vi.advanceTimersByTime(600) })
    expect(onAlt).not.toHaveBeenCalled()
    vi.useRealTimers()
  })
})

describe('ModuleScreen · a momentary corner', () => {
  function screen() {
    const onChange = vi.fn()
    const onCommit = vi.fn()
    const corners = { topRight: { label: 'Tone', value: '0', control: { kind: 'drag' as const, at: 0.5, part: 'ladder' as const, momentary: true, onChange, onCommit } } }
    const view = render(<ScreenControls corners={corners} width={400} H={200} unit={194} interactive accent="green" ink="white" />)
    return { onChange, onCommit, corner: view.getByRole('slider', { name: /Tone/ }) }
  }
  const drag = (el: HTMLElement, id: number, shiftKey = false) => {
    fireEvent.pointerDown(el, { pointerId: id, button: 0, clientX: 0, clientY: 100 })
    fireEvent.pointerMove(el, { pointerId: id, clientX: 0, clientY: 60, shiftKey })
    fireEvent.pointerUp(el, { pointerId: id, shiftKey })
  }

  it('let go, it stays: one commit, no glide', () => {
    vi.useFakeTimers()
    const { corner, onChange, onCommit } = screen()
    drag(corner, 1)
    act(() => { vi.advanceTimersByTime(400) })
    expect(onCommit).toHaveBeenCalledWith(0.7)
    expect(onChange).toHaveBeenLastCalledWith(0.7)
    vi.useRealTimers()
  })

  it('Shift as it is let go glides it back home with live writes only, at full speed', () => {
    vi.useFakeTimers()
    const { corner, onChange, onCommit } = screen()
    drag(corner, 1, true)
    expect(onChange).toHaveBeenCalledWith(0.7)
    act(() => { vi.advanceTimersByTime(400) })
    expect(onChange).toHaveBeenLastCalledWith(0.5)
    expect(onCommit).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('with a mouse, a click then a drag keeps: the mouse has Shift', () => {
    vi.useFakeTimers()
    const { corner, onCommit } = screen()
    fireEvent.pointerDown(corner, { pointerId: 1, button: 0, pointerType: 'mouse', clientX: 0, clientY: 100 })
    fireEvent.pointerUp(corner, { pointerId: 1, pointerType: 'mouse' })
    act(() => { vi.advanceTimersByTime(150) })
    fireEvent.pointerDown(corner, { pointerId: 2, button: 0, pointerType: 'mouse', clientX: 0, clientY: 100 })
    // A mouse drag holds its button (`buttons: 1`): a move with none is a release that never arrived.
    fireEvent.pointerMove(corner, { pointerId: 2, pointerType: 'mouse', buttons: 1, clientX: 0, clientY: 60 })
    fireEvent.pointerUp(corner, { pointerId: 2, pointerType: 'mouse' })
    expect(onCommit).toHaveBeenCalledWith(0.7)
    vi.useRealTimers()
  })

  it('a release only the window hears (the screen drawn anew mid-drag) still ends the press', () => {
    const { corner, onChange, onCommit } = screen()
    fireEvent.pointerDown(corner, { pointerId: 4, button: 0, pointerType: 'mouse', clientX: 0, clientY: 100 })
    fireEvent.pointerMove(corner, { pointerId: 4, pointerType: 'mouse', buttons: 1, clientX: 0, clientY: 60 })
    const moves = onChange.mock.calls.length
    fireEvent.pointerUp(window, { pointerId: 4, pointerType: 'mouse' })
    expect(onCommit).toHaveBeenCalledTimes(1)
    fireEvent.pointerMove(corner, { pointerId: 4, pointerType: 'mouse', buttons: 1, clientX: 0, clientY: 20 })
    expect(onChange.mock.calls.length).toBe(moves)
  })

  it('a mouse that lost its release ends the drag: hovering after it moves nothing', () => {
    const { corner, onChange } = screen()
    fireEvent.pointerDown(corner, { pointerId: 3, button: 0, pointerType: 'mouse', clientX: 0, clientY: 100 })
    fireEvent.pointerMove(corner, { pointerId: 3, pointerType: 'mouse', buttons: 0, clientX: 0, clientY: 60 })
    fireEvent.pointerMove(corner, { pointerId: 3, pointerType: 'mouse', buttons: 0, clientX: 0, clientY: 20 })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('a press soon after a tap is momentary (a phone has no Shift)', () => {
    vi.useFakeTimers()
    const { corner, onChange, onCommit } = screen()
    fireEvent.pointerDown(corner, { pointerId: 1, button: 0, clientX: 0, clientY: 100 })
    fireEvent.pointerUp(corner, { pointerId: 1 })
    act(() => { vi.advanceTimersByTime(150) })
    drag(corner, 2)
    act(() => { vi.advanceTimersByTime(400) })
    expect(onChange).toHaveBeenLastCalledWith(0.5)
    expect(onCommit).not.toHaveBeenCalled()
    vi.useRealTimers()
  })
})

describe('ModuleScreen · a tap that drops and has a second action', () => {
  const H_PX = PLOT_HEIGHT.m
  function pads() {
    const onTap = vi.fn()
    const onDrop = vi.fn()
    const onAlt = vi.fn()
    const frames: unknown[] = []
    const taps = () => [
      { c: [-0.5, 0.5] as const, r: 12, label: 'Pad 1', onTap: () => onTap(0), onDrop: (t: number) => onDrop(0, t), onAlt: () => onAlt(0) },
      { c: [0.5, 0.5] as const, r: 12, label: 'Pad 2', onTap: () => onTap(1), onDrop: (t: number) => onDrop(1, t), onAlt: () => onAlt(1) },
    ]
    const scene = (frame: { drag?: unknown }) => { frames.push(frame.drag ?? null); return [] }
    const view = render(<ModuleScreen label="Kit" layers={[]} scene={scene} taps={taps} />)
    const plot = view.container.querySelector('[data-slot="module-screen-plot"]')!
    box(plot, { left: 0, top: 0, width: 200, height: H_PX })
    return { onTap, onDrop, onAlt, frames, pad: (name: string) => view.getByRole('button', { name }) }
  }
  const unit = H_PX - 2 * 3
  const at = (x: number, y: number) => ({ clientX: 1.05 * unit + x * unit, clientY: H_PX - 3 - y * unit })

  it('a press that slides lifts at once and drops on the other pad, without a tap', () => {
    vi.useFakeTimers()
    const { pad, onTap, onDrop, onAlt, frames } = pads()
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 1, button: 0, ...at(-0.5, 0.5) })
    fireEvent.pointerMove(pad('Pad 1'), { pointerId: 1, ...at(0.48, 0.5) })
    act(() => { vi.advanceTimersByTime(20) })
    expect(frames.at(-1)).toMatchObject({ from: 0, over: 1 })
    act(() => { vi.advanceTimersByTime(600) })
    fireEvent.pointerUp(pad('Pad 1'), { pointerId: 1, ...at(0.48, 0.5) })
    fireEvent.click(pad('Pad 1'), { detail: 1 })
    expect(onDrop).toHaveBeenCalledWith(0, 1)
    expect(onAlt).not.toHaveBeenCalled()
    expect(onTap).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('a press held still takes the second action when let go, never lifts, and its click doesn\'t tap', () => {
    vi.useFakeTimers()
    const { pad, onTap, onDrop, onAlt, frames } = pads()
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 1, button: 0, ...at(-0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(600) })
    expect(onAlt).not.toHaveBeenCalled()
    fireEvent.pointerUp(pad('Pad 1'), { pointerId: 1, ...at(-0.5, 0.5) })
    fireEvent.click(pad('Pad 1'), { detail: 1 })
    expect(onAlt).toHaveBeenCalledWith(0)
    expect(onTap).not.toHaveBeenCalled()
    expect(onDrop).not.toHaveBeenCalled()
    expect(frames.every((d) => d === null)).toBe(true)
    vi.useRealTimers()
  })

  it('a press that pauses and then slides still lifts and drops: no second action', () => {
    vi.useFakeTimers()
    const { pad, onDrop, onAlt } = pads()
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 1, button: 0, ...at(-0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(600) })
    fireEvent.pointerMove(pad('Pad 1'), { pointerId: 1, ...at(0.5, 0.5) })
    fireEvent.pointerUp(pad('Pad 1'), { pointerId: 1, ...at(0.5, 0.5) })
    expect(onDrop).toHaveBeenCalledWith(0, 1)
    expect(onAlt).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('a slide that comes back to its own pad is still a tap; let go past every pad, it drops nowhere', () => {
    vi.useFakeTimers()
    const { pad, onTap, onDrop } = pads()
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 1, button: 0, ...at(-0.5, 0.5) })
    fireEvent.pointerMove(pad('Pad 1'), { pointerId: 1, ...at(-0.45, 0.5) })
    fireEvent.pointerUp(pad('Pad 1'), { pointerId: 1, ...at(-0.47, 0.5) })
    fireEvent.click(pad('Pad 1'), { detail: 1 })
    expect(onTap).toHaveBeenCalledWith(0)
    // Over Pad 2, then let go away from both: no drop.
    fireEvent.pointerDown(pad('Pad 1'), { pointerId: 2, button: 0, ...at(-0.5, 0.5) })
    fireEvent.pointerMove(pad('Pad 1'), { pointerId: 2, ...at(0.5, 0.5) })
    fireEvent.pointerUp(pad('Pad 1'), { pointerId: 2, ...at(0, 0.05) })
    expect(onDrop).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('a short press taps; a Shift-click takes the second action', () => {
    vi.useFakeTimers()
    const { pad, onTap, onAlt } = pads()
    fireEvent.pointerDown(pad('Pad 2'), { pointerId: 1, button: 0, ...at(0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(100) })
    fireEvent.pointerUp(pad('Pad 2'), { pointerId: 1 })
    fireEvent.click(pad('Pad 2'), { detail: 1 })
    expect(onTap).toHaveBeenCalledWith(1)
    fireEvent.click(pad('Pad 2'), { detail: 1, shiftKey: true })
    expect(onAlt).toHaveBeenCalledWith(1)
    vi.useRealTimers()
  })
})

describe('ModuleScreen · a drop lands where it is let go', () => {
  it('finds the pad under the release, not only under the last move', () => {
    vi.useFakeTimers()
    const H_PX = PLOT_HEIGHT.m
    const onDrop = vi.fn()
    const taps = [
      { c: [-0.5, 0.5] as const, r: 12, label: 'Pad 1', onTap: vi.fn(), onDrop: (t: number) => onDrop(0, t) },
      { c: [0.5, 0.5] as const, r: 12, label: 'Pad 2', onTap: vi.fn(), onDrop: (t: number) => onDrop(1, t) },
    ]
    const view = render(<ModuleScreen label="Kit" layers={[]} scene={[]} taps={taps} />)
    box(view.container.querySelector('[data-slot="module-screen-plot"]')!, { left: 0, top: 0, width: 200, height: H_PX })
    const unit = H_PX - 2 * 3
    const at = (x: number, y: number) => ({ clientX: 1.05 * unit + x * unit, clientY: H_PX - 3 - y * unit })
    const pad = view.getByRole('button', { name: 'Pad 1' })
    fireEvent.pointerDown(pad, { pointerId: 1, button: 0, ...at(-0.5, 0.5) })
    act(() => { vi.advanceTimersByTime(400) })
    fireEvent.pointerMove(pad, { pointerId: 1, ...at(0, 0.5) })
    fireEvent.pointerUp(pad, { pointerId: 1, ...at(0.5, 0.5) })
    expect(onDrop).toHaveBeenCalledWith(0, 1)
    vi.useRealTimers()
  })
})

describe('ModuleScreen · a slider with a second way around a centre', () => {
  function screen() {
    const onChange = vi.fn()
    const onCommit = vi.fn()
    const around = { center: [0, 0.5] as const, count: 16, index: 4, onChange: vi.fn(), onCommit: vi.fn() }
    const sliders = [{ id: 'm', label: 'Step 5', from: [0, 0.6] as const, to: [0, 0.9] as const, at: 0.5, steps: 7, area: [-0.05, 0.7, 0.05, 0.8] as const, onChange, onCommit, around }]
    const view = render(<ScreenControls sliders={sliders} width={400} H={200} unit={194} interactive accent="green" ink="white" />)
    return { onChange, onCommit, around, handle: view.getByRole('slider', { name: /Step 5/ }) }
  }

  it('a first move across its line takes it around, and the drag keeps that way', () => {
    const { handle, onChange, around } = screen()
    fireEvent.pointerDown(handle, { pointerId: 1, button: 0, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 40, clientY: 0 })
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 40, clientY: -30 })
    fireEvent.pointerUp(handle, { pointerId: 1 })
    expect(onChange).not.toHaveBeenCalled()
    expect(around.onChange).toHaveBeenCalledWith(6)
    expect(around.onCommit).toHaveBeenCalledTimes(1)
  })

  it('a first move along its line moves the value, never the place', () => {
    const { handle, onCommit, around } = screen()
    fireEvent.pointerDown(handle, { pointerId: 1, button: 0, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 0, clientY: -20 })
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 30, clientY: -20 })
    fireEvent.pointerUp(handle, { pointerId: 1 })
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(around.onChange).not.toHaveBeenCalled()
  })
})

describe('ModuleScreen · a tiles corner (a sequencer\'s patterns)', () => {
  it('shows the playing one\'s page of eight, picks on a tap, and turns the bank', () => {
    const onPick = vi.fn()
    const corners = { bottomRight: { label: 'Pattern', value: '10', control: { kind: 'tiles' as const, count: 16, playing: 9, onPick } } }
    const view = render(<ScreenControls corners={corners} width={400} H={200} unit={194} interactive accent="green" ink="white" />)
    expect(view.getByRole('button', { name: 'Pattern 10' }).getAttribute('aria-pressed')).toBe('true')
    expect(view.queryByRole('button', { name: 'Pattern 1' })).toBeNull()
    fireEvent.click(view.getByRole('button', { name: 'Pattern 12' }))
    expect(onPick).toHaveBeenCalledWith(11)
    fireEvent.click(view.getByRole('radio', { name: 'Bank A: Pattern 1–8' }))
    fireEvent.click(view.getByRole('button', { name: 'Pattern 3' }))
    expect(onPick).toHaveBeenLastCalledWith(2)
  })
})

describe('ModuleScreen · a tiles corner\'s view swap', () => {
  it('offers the other view beside the banks, and alone once there', () => {
    const onSwap = vi.fn()
    const corner = (away: boolean) => ({ bottomRight: { label: 'Pattern', value: '1', control: { kind: 'tiles' as const, count: 16, playing: 0, onPick: vi.fn(), swap: { away, label: away ? 'Show the orbit' : 'Show the 16 patterns', onSwap } } } })
    const here = render(<ScreenControls corners={corner(false)} width={400} H={200} unit={194} interactive accent="green" ink="white" />)
    fireEvent.click(here.getByRole('button', { name: 'Show the 16 patterns' }))
    expect(onSwap).toHaveBeenCalledTimes(1)
    expect(here.getAllByRole('button', { name: /^Pattern \d+$/ })).toHaveLength(8)
    here.unmount()
    const away = render(<ScreenControls corners={corner(true)} width={400} H={200} unit={194} interactive accent="green" ink="white" />)
    expect(away.queryAllByRole('button', { name: /^Pattern \d+$/ })).toHaveLength(0)
    fireEvent.click(away.getByRole('button', { name: 'Show the orbit' }))
    expect(onSwap).toHaveBeenCalledTimes(2)
  })
})

describe('ModuleScreen · the controls\' hints', () => {
  it('says what each control does and how it moves, for the host\'s tooltips', () => {
    const corners = {
      topLeft: { label: 'Rate', value: '1/8', hint: 'How fast it steps.', control: { kind: 'drag' as const, at: 0.5, reset: 0.5, onChange: vi.fn() } },
      topRight: { label: 'Order', value: 'Up', control: { kind: 'list' as const, index: 0, count: 3, onPick: vi.fn() } },
      bottomLeft: { label: 'Level', value: '80 %', hint: 'How loud.', control: { kind: 'drag' as const, at: 0.8 } },
    }
    const crosshairs = [{ id: 'c', x: { at: 0.2, label: 'Swing', hint: 'Delays the off-beats.' }, y: { at: 0.4, label: 'Distance', onToggle: vi.fn() }, onChange: vi.fn() }]
    const view = render(<ScreenControls corners={corners} crosshairs={crosshairs} width={400} H={200} unit={194} interactive accent="green" ink="white" />)
    const hint = (selector: string) => view.container.querySelector(selector)?.getAttribute('data-hint')
    expect(hint('[data-screen-corner="topLeft"]')).toBe('How fast it steps. · drag up or down, double-click resets')
    expect(hint('[data-screen-corner="topRight"]')).toBe('Order · tap a dot to pick it, elsewhere for the next')
    // A reading says what it is, and nothing about moving it.
    expect(hint('[data-screen-corner="bottomLeft"]')).toBe('How loud.')
    expect(hint('[data-slot="module-screen-crosshair"]')).toBe('Swing across, Distance up · drag both at once')
    expect(hint('[data-slot="module-screen-crosshair-x"]')).toBe('Delays the off-beats. · drag sideways')
    expect(hint('[data-slot="module-screen-crosshair-y"]')).toBe('Distance · drag up or down, double-click: on or off')
  })
})

describe('ModuleScreen · a list corner', () => {
  it('picks the dot pressed, and takes the next on a press beside the dots', () => {
    const onPick = vi.fn()
    const corners = { bottomLeft: { label: 'Direction', value: 'Forward', control: { kind: 'list' as const, index: 0, count: 4, onPick } } }
    const view = render(<ScreenControls corners={corners} width={400} H={200} unit={194} interactive accent="green" ink="white" />)
    const corner = view.container.querySelector('[data-screen-corner="bottomLeft"]') as HTMLElement
    fireEvent.click(corner.querySelector('[data-pick-index="2"]')!)
    expect(onPick).toHaveBeenLastCalledWith(2)
    fireEvent.click(corner.querySelector('[data-pick-index="3"] span')!)
    expect(onPick).toHaveBeenLastCalledWith(3)
    fireEvent.click(corner)
    expect(onPick).toHaveBeenLastCalledWith(1)
    // The lit dot (index 0 here): nothing changes, so nothing is written.
    fireEvent.click(corner.querySelector('[data-pick-index="0"] span')!)
    expect(onPick).toHaveBeenCalledTimes(3)
  })
})

describe('ModuleScreen · a crosshair in its bottom-right corner', () => {
  it('stands its y triangle above the x one, so neither covers the other', () => {
    const crosshairs = [{ id: 'c', x: { at: 1, label: 'Cutoff' }, y: { at: 0, label: 'Resonance' }, onChange: vi.fn() }]
    const view = render(<ScreenControls crosshairs={crosshairs} width={400} H={200} unit={194} interactive accent="green" ink="white" />)
    const y = view.container.querySelector('[data-slot="module-screen-crosshair-y"]') as HTMLElement
    const x = view.container.querySelector('[data-slot="module-screen-crosshair-x"]') as HTMLElement
    // x sits on the bottom edge (its top 12 px over it); y's foot ends 24 px above the edge plus half a triangle.
    const bottomOf = (el: HTMLElement) => parseFloat(el.style.bottom.replace(/calc\(100% - |px\)/g, ''))
    expect(bottomOf(y)).toBeLessThanOrEqual(parseFloat(x.style.top))
  })
})

describe('ScreenControls · a release only the window hears', () => {
  it('still counts as a tap: two of them make the double tap', () => {
    const onToggle = vi.fn()
    const crosshairs = [{ id: 'c', x: { at: 0.2, label: 'Swing' }, y: { at: 0.4, label: 'Distance', onToggle }, onChange: vi.fn() }]
    const view = render(<ScreenControls corners={{}} crosshairs={crosshairs} width={400} H={200} unit={194} interactive accent="green" ink="white" />)
    const line = view.container.querySelector('[data-slot="module-screen-crosshair-y"]')!
    for (const id of [1, 2]) {
      fireEvent.pointerDown(line, { pointerId: id, button: 0, pointerType: 'mouse', clientX: 10, clientY: 10 })
      fireEvent.pointerUp(window, { pointerId: id, pointerType: 'mouse', clientX: 10, clientY: 10 })
    }
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
})

describe('ScreenControls · a corner unmounted mid-press', () => {
  const corners = (patch = {}) => {
    const onChange = vi.fn()
    const onCommit = vi.fn()
    return { onChange, onCommit, corners: { topLeft: { label: 'Rate', value: '', control: { kind: 'drag' as const, at: 0.5, onChange, onCommit, ...patch } } } }
  }
  const pressAndMove = (view: ReturnType<typeof render>, shiftKey = false) => {
    const corner = view.container.querySelector('[data-screen-corner="topLeft"]')!
    fireEvent.pointerDown(corner, { pointerId: 7, button: 0, pointerType: 'mouse', clientX: 0, clientY: 100, shiftKey })
    fireEvent.pointerMove(corner, { pointerId: 7, pointerType: 'mouse', buttons: 1, clientX: 0, clientY: 40, shiftKey })
  }

  it('keeps what moved: the press ends with a commit', () => {
    const { corners: c, onCommit } = corners()
    const view = render(<ScreenControls corners={c} width={400} H={200} unit={194} interactive accent="green" ink="white" />)
    pressAndMove(view)
    view.unmount()
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit.mock.calls[0][0]).not.toBe(0.5)
  })

  it('a momentary one Shift-dragged lands home at once, with no commit and no glide left running', () => {
    const { corners: c, onChange, onCommit } = corners({ momentary: true })
    const view = render(<ScreenControls corners={c} width={400} H={200} unit={194} interactive accent="green" ink="white" />)
    vi.useFakeTimers()
    pressAndMove(view, true)
    view.unmount()
    expect(onChange).toHaveBeenLastCalledWith(0.5)
    const calls = onChange.mock.calls.length
    act(() => { vi.advanceTimersByTime(500) })
    expect(onChange.mock.calls.length).toBe(calls)
    expect(onCommit).not.toHaveBeenCalled()
    vi.useRealTimers()
  })
})
