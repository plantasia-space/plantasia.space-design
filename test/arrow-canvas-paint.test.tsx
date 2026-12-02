import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { Knob } from '../src/react/arrow/arrow-knob'
import { SegmentSlider, Slider } from '../src/react/arrow/arrow-slider'
import { Switch } from '../src/react/arrow/arrow-switch'

// A value change must repaint without re-measuring (a layout read + a canvas reset) or rebuilding
// the ResizeObserver: a knob driven every frame used to do all three ~3× per value.

let observers = 0
let clears = 0

class CountingObserver {
  constructor() {
    observers++
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

// jsdom has no canvas: a context whose every method is a no-op, counting the clears (one per draw).
const fakeContext = () =>
  new Proxy({} as Record<string | symbol, unknown>, {
    get: (target, key) =>
      key in target
        ? target[key]
        : key === 'clearRect'
          ? () => { clears++ }
          : key === 'measureText'
            ? () => ({ width: 0 })
            : () => {},
    set: (target, key, value) => {
      target[key] = value
      return true
    },
  })

beforeEach(() => {
  observers = 0
  clears = 0
  vi.stubGlobal('ResizeObserver', CountingObserver)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => fakeContext() as unknown as CanvasRenderingContext2D,
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Renders at `values[0]`, then steps through the rest, counting what the steps alone cost. */
function step(element: (value: number) => React.ReactElement, values: number[]) {
  const { rerender } = render(element(values[0]))
  const measure = vi.spyOn(Element.prototype, 'getBoundingClientRect')
  observers = 0
  clears = 0
  for (const v of values.slice(1)) rerender(element(v))
  return { observers, measures: measure.mock.calls.length, draws: clears }
}

describe('canvas controls on a value change', () => {
  const values = [0, 0.2, 0.4, 0.6, 0.8]

  it('Knob repaints once per value, no re-measure, same observer', () => {
    expect(step(v => <Knob value={v} min={0} max={1} />, values)).toEqual({ observers: 0, measures: 0, draws: 4 })
  })

  it('Slider repaints once per value, no re-measure, same observer', () => {
    expect(step(v => <Slider value={v} min={0} max={1} />, values)).toEqual({ observers: 0, measures: 0, draws: 4 })
  })

  it('SegmentSlider repaints once per playhead move, no re-measure, same observer', () => {
    expect(
      step(v => <SegmentSlider start={0} end={1} playhead={v} min={0} max={1} />, values),
    ).toEqual({ observers: 0, measures: 0, draws: 4 })
  })

  it('Switch repaints once per value, no re-measure, same observer', () => {
    expect(
      step(v => <Switch kind="sequential" value={Math.round(v * 5)} min={0} max={5} />, values),
    ).toEqual({ observers: 0, measures: 0, draws: 4 })
  })
})
