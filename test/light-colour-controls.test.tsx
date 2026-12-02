import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { ColorControl, cctColor, hsiColor } from '../src/react/color-control'
import { Slider } from '../src/react/slider'
import { hueStops, hueToRgb, kelvinStops, kelvinToRgb, rgbToHex, shiftGreenMagenta } from '../src/react/color'

// jsdom has no ResizeObserver; the arrow sliders inside the pickers ask for one.
if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
}

describe('light colour maths', () => {
  it('reads warm below daylight and cool above it', () => {
    const warm = kelvinToRgb(2300)
    const cool = kelvinToRgb(10000)
    expect(warm.r).toBe(255)
    expect(warm.b).toBeLessThan(warm.g)
    expect(cool.b).toBe(255)
    expect(cool.r).toBeLessThan(cool.b)
  })

  it('paints white at no saturation and the pure hue at full', () => {
    expect(rgbToHex(hueToRgb(200, 0))).toBe('#ffffff')
    expect(rgbToHex(hueToRgb(0, 1))).toBe('#ff0000')
    expect(rgbToHex(hueToRgb(120, 1))).toBe('#00ff00')
    expect(rgbToHex(hueToRgb(360, 1))).toBe('#ff0000')
  })

  it('pulls green down for magenta and red and blue down for green', () => {
    const white = { r: 255, g: 255, b: 255 }
    expect(shiftGreenMagenta(white, 0)).toEqual(white)
    expect(shiftGreenMagenta(white, 10).g).toBeLessThan(255)
    const green = shiftGreenMagenta(white, -10)
    expect(green.g).toBe(255)
    expect(green.r).toBeLessThan(255)
  })

  it('gives strip stops from the low end to the high end', () => {
    const stops = kelvinStops(2300, 10000, 5)
    expect(stops).toHaveLength(5)
    expect(stops[0]).toBe(rgbToHex(kelvinToRgb(2300)))
    expect(stops[4]).toBe(rgbToHex(kelvinToRgb(10000)))
    expect(hueStops()[0]).toBe('#ff0000')
    expect(cctColor({ kelvin: 6600, gm: 0 })).toBe(rgbToHex(kelvinToRgb(6600)))
    expect(hsiColor({ hue: 240, saturation: 100 })).toBe('#0000ff')
  })
})

describe('Slider trackColors', () => {
  it('paints the track and draws no filled range', () => {
    const { container } = render(<Slider value={[40]} trackColors={['#f00', '#00f']} />)
    const track = container.querySelector('[data-slot="slider-track"]') as HTMLElement
    expect(track.style.background).toContain('linear-gradient')
    expect(container.querySelector('[data-slot="slider-range"]')).toBeNull()
  })

  it('keeps the plain look without it', () => {
    const { container } = render(<Slider value={[40]} />)
    expect(container.querySelector('[data-slot="slider-range"]')).not.toBeNull()
  })
})

describe('ColorControl modes', () => {
  it('cct: a preset commits its temperature with the shift kept', () => {
    const onValueCommit = vi.fn()
    const { getByText } = render(
      <ColorControl mode="cct" kelvin={4000} gm={2} onValueCommit={onValueCommit} />,
    )
    fireEvent.click(getByText('3200K'))
    expect(onValueCommit).toHaveBeenCalledWith({ kelvin: 3200, gm: 2 })
  })

  it('cct: leaves the G/M row out when no shift is given', () => {
    const { queryByText } = render(<ColorControl mode="cct" kelvin={4000} labels={{ gm: 'Shift' }} />)
    expect(queryByText('Shift')).toBeNull()
  })

  it('hsi: the wheel reads hue round the circle and saturation out from the centre', () => {
    const onValueChange = vi.fn()
    const onValueCommit = vi.fn()
    const { container } = render(
      <ColorControl mode="hsi" hue={0} saturation={0} onValueChange={onValueChange} onValueCommit={onValueCommit} />,
    )
    const wheel = container.querySelector('[data-slot="color-control-wheel"]') as HTMLElement
    vi.spyOn(wheel, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 100, height: 100, x: 0, y: 0, right: 100, bottom: 100, toJSON() {},
    } as DOMRect)
    wheel.setPointerCapture = vi.fn()
    wheel.hasPointerCapture = vi.fn(() => true)
    wheel.releasePointerCapture = vi.fn()
    // Straight below the centre, at the rim: 90° clockwise from red, full saturation.
    fireEvent.pointerDown(wheel, { button: 0, pointerId: 1, clientX: 50, clientY: 100 })
    expect(onValueChange).toHaveBeenLastCalledWith({ hue: 90, saturation: 100 })
    // Halfway out to the left: 180°, half saturation.
    fireEvent.pointerMove(wheel, { pointerId: 1, clientX: 25, clientY: 50 })
    fireEvent.pointerUp(wheel, { pointerId: 1, clientX: 25, clientY: 50 })
    expect(wheel.releasePointerCapture).toHaveBeenCalled()
    // The value is kept when the capture goes, however the drag ended (a release, a cancel).
    fireEvent.lostPointerCapture(wheel, { pointerId: 1 })
    expect(onValueCommit).toHaveBeenCalledWith({ hue: 180, saturation: 50 })
  })

  it('hsi: a pointer move that lands on the same value says nothing', () => {
    const onValueChange = vi.fn()
    const { container } = render(<ColorControl mode="hsi" hue={0} saturation={0} onValueChange={onValueChange} />)
    const wheel = container.querySelector('[data-slot="color-control-wheel"]') as HTMLElement
    vi.spyOn(wheel, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 100, height: 100, x: 0, y: 0, right: 100, bottom: 100, toJSON() {},
    } as DOMRect)
    wheel.setPointerCapture = vi.fn()
    wheel.hasPointerCapture = vi.fn(() => true)
    fireEvent.pointerDown(wheel, { button: 0, pointerId: 1, clientX: 50, clientY: 100 })
    fireEvent.pointerMove(wheel, { pointerId: 1, clientX: 50, clientY: 100 })
    fireEvent.pointerMove(wheel, { pointerId: 1, clientX: 50, clientY: 100.2 })
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('cct: the presets are one group of toggles, the one in use pressed', () => {
    const { container } = render(<ColorControl mode="cct" kelvin={5600} />)
    const presets = [...container.querySelectorAll('[data-slot="color-control-preset"]')]
    expect(presets.map((preset) => [preset.textContent, preset.getAttribute('data-state')])).toEqual([
      ['3200K', 'off'], ['5600K', 'on'], ['6500K', 'off'],
    ])
  })

  it('hex stays the default', () => {
    const { container } = render(<ColorControl value="#336699" />)
    expect(container.querySelector('input[type="color"]')).not.toBeNull()
  })
})

describe('LevelMeter linear scale', () => {
  it('fills in one colour, with no dB warning scale', async () => {
    const { LevelMeter } = await import('../src/react/arrow/arrow-level-meter')
    const { container } = render(<LevelMeter scale="linear" accent="#123456" source={() => 0.5} />)
    const fill = container.querySelectorAll('[data-slot="level-meter"] > div')[1] as HTMLElement
    expect(fill.style.background).toBe('rgb(18, 52, 86)')
  })
})
