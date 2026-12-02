import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render } from '@testing-library/react'
import { ArrowRange, AudioSlider, Keys, Knob, Multislider } from '../src/react/arrow'
import { Envelope } from '../src/react/module-components'
import {
  knobArc,
  knobOrigin,
  knobRatio,
  knobStepDots,
  knobValue,
  ratioFromClockAngle,
  snapToDetent,
  snapToMarks,
  sweepStart,
} from '../src/react/arrow/knob-geometry'
import { drawRange, rangeTag, scaleRange, shiftRange } from '../src/react/arrow/range-model'
import { barIndex, barValue, paintBars } from '../src/react/arrow/multislider-model'
import { dragCurve, dragEnvelope, envelopeDot, envelopePath, envelopePoints, envelopeSegments, curveShape, formatCurve, formatEnvelopeTime, segmentControl } from '../src/react/module-components/envelope-model'
import {
  fillOctaves,
  inScale,
  keyboardLayout,
  maxOctave,
  noteName,
  parseMidi,
  velocityFromY,
} from '../src/react/arrow/keys-model'

/** jsdom does no layout — give an element a real box for pointer maths. */
function box(el: Element, rect: { left: number; top: number; width: number; height: number }) {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    ...rect, x: rect.left, y: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height, toJSON() {},
  } as DOMRect)
}

describe('Knob geometry', () => {
  it('keeps a full turn starting at 6 o\'clock and centres a shorter sweep\'s gap there', () => {
    expect(sweepStart(360)).toBe(180)
    expect(sweepStart(300)).toBe(210)
    expect(knobArc(0.5, 360).needle).toBe(360)
    expect(knobArc(1, 300).needle).toBe(510)
  })

  it('fills from 12 o\'clock with a centre origin, either way', () => {
    expect(knobArc(0.25, 360, 'center')).toEqual({ needle: 270, fillFrom: 270, fillTo: 360 })
    expect(knobArc(0.75, 360, 'center')).toEqual({ needle: 450, fillFrom: 360, fillTo: 450 })
  })

  it('maps pointer angles inside the sweep and snaps the gap to the nearer end', () => {
    expect(ratioFromClockAngle(360, 360)).toBeCloseTo(0.5)
    // Clockwise from 6 o'clock is the min end (210°), anticlockwise the max end (150°).
    expect(ratioFromClockAngle(185, 300)).toBe(0)
    expect(ratioFromClockAngle(175, 300)).toBe(1)
    expect(ratioFromClockAngle(210, 300)).toBe(0)
    expect(ratioFromClockAngle(150 + 360, 300)).toBe(1)
  })

  it('bends the curve with exponent and round-trips value ⇄ ratio', () => {
    const c = { min: 0, max: 100, exponent: 2 }
    expect(knobValue(0.5, c)).toBe(25)
    expect(knobRatio(25, c)).toBeCloseTo(0.5)
    expect(knobRatio(50, { min: 0, max: 100 })).toBe(0.5)
  })

  it('draws one dot per step, shares the first dot on a full turn, none above 32', () => {
    const full = knobStepDots(3, { min: 1, max: 4, step: 1, sweep: 360 })
    expect(full.map(d => d.lit)).toEqual([true, true, true])
    const short = knobStepDots(3, { min: 1, max: 4, step: 1, sweep: 300 })
    expect(short).toHaveLength(4)
    expect(knobStepDots(0, { min: 0, max: 100, step: 1, sweep: 360 })).toEqual([])
  })

  it('snaps to the origin inside the detent, on either side of a centre origin', () => {
    const c = { min: -1, max: 1, origin: 'center' as const, detent: 0.03 }
    expect(snapToDetent(0.02, c)).toBe(0)
    expect(snapToDetent(-0.03, c)).toBe(0)
    expect(snapToDetent(0.04, c)).toBe(0.04)
    expect(snapToDetent(-0.5, c)).toBe(-0.5)
    // Measured against each side's own reach from the origin.
    expect(snapToDetent(2, { min: 0, max: 100, origin: 'start', detent: 0.03 })).toBe(0)
    expect(snapToDetent(4, { min: 0, max: 100, origin: 'start', detent: 0.03 })).toBe(4)
    expect(snapToDetent(0.02, { min: -1, max: 1, origin: 'center' })).toBe(0.02)
  })

  it('puts a centre origin on 0 when the range crosses it, on the middle otherwise, or where it is told', () => {
    expect(knobOrigin({ min: -24, max: 12, origin: 'center' })).toBe(0)
    expect(knobOrigin({ min: 20, max: 80, origin: 'center' })).toBe(50)
    expect(knobOrigin({ min: -24, max: 12, origin: 'center', originValue: -6 })).toBe(-6)
    expect(knobOrigin({ min: -24, max: 12, origin: 'start' })).toBe(-24)
    // Trim −24…+12 at +6: the fill runs from 0 dB (two thirds of the turn) to the needle.
    const arc = knobArc(30 / 36, 360, 'center', 24 / 36)
    expect(arc.fillFrom).toBeCloseTo(180 + 240)
    expect(arc.fillTo).toBeCloseTo(180 + 300)
    expect(snapToDetent(0.3, { min: -24, max: 12, origin: 'center', detent: 0.03 })).toBe(0)
  })
})

describe('Range model', () => {
  const b = { lo: 0, hi: 100, step: 1 }
  it('tags inverse and fold mappings', () => {
    expect(rangeTag({ min: 20, eq: 45, max: 80 })).toBeNull()
    expect(rangeTag({ min: 85, eq: 50, max: 15 })).toBe('inverse')
    expect(rangeTag({ min: 70, eq: 20, max: 80 })).toBe('fold')
  })
  it('draws backwards into an inverse mapping, keeping equilibrium in proportion', () => {
    expect(drawRange(0.8, 0.2, { min: 0, eq: 25, max: 100 }, b)).toEqual({ min: 80, eq: 65, max: 20 })
  })
  it('shifts the whole mapping and stops at the bounds', () => {
    expect(shiftRange({ min: 20, eq: 45, max: 80 }, 50, b)).toEqual({ min: 40, eq: 65, max: 100 })
    expect(shiftRange({ min: 20, eq: 45, max: 80 }, -50, b)).toEqual({ min: 0, eq: 25, max: 60 })
  })
  it('expands and shrinks around equilibrium', () => {
    expect(scaleRange({ min: 40, eq: 50, max: 60 }, 2, b)).toEqual({ min: 30, eq: 50, max: 70 })
    expect(scaleRange({ min: 40, eq: 50, max: 60 }, 0, b)).toEqual({ min: 50, eq: 50, max: 50 })
  })
})

describe('Multislider model', () => {
  const s = { min: 0, max: 127, step: 1 }
  it('maps heights and positions', () => {
    expect(barValue(1, s)).toBe(127)
    expect(barValue(0.5, s)).toBe(64)
    expect(barIndex(0.99, 16)).toBe(15)
    expect(barIndex(1, 16)).toBe(15)
  })
  it('fills every bar between two points with an interpolated line', () => {
    expect(paintBars([0, 0, 0, 0, 0], 0, 0, 4, 100, s)).toEqual([0, 25, 50, 75, 100])
    expect(paintBars([9, 9, 9], 2, 30, 0, 10, s)).toEqual([10, 20, 30])
  })
})

describe('Envelope model', () => {
  const sc = { maxAttack: 2000, maxDecay: 2000, maxRelease: 4000 }
  const v = { attack: 1000, decay: 1000, sustain: 0.5, release: 2000 }
  it('gives every stage its own share of the width', () => {
    expect(envelopePoints(v, sc)).toEqual({ ax: 0.125, dx: 0.25, sx: 0.45, rx: 0.6, sy: 0.5 })
  })
  it('moves one stage only when dragging a point', () => {
    const next = dragEnvelope(v, 'decay', 0.125, -0.25, sc)
    expect(next).toEqual({ attack: 1000, decay: 2000, sustain: 0.75, release: 2000 })
    expect(dragEnvelope(v, 'attack', 1, 0, sc).attack).toBe(2000)
  })
  it('places the playing dot along the stages and ends after release', () => {
    expect(envelopeDot(v, sc, { held: 500 })).toEqual({ x: 0.0625, level: 0.5 })
    expect(envelopeDot(v, sc, { held: 5000 })).toEqual({ x: 0.25, level: 0.5 })
    expect(envelopeDot(v, sc, { released: 2500, fromLevel: 0.5 })).toBeNull()
  })
  it('bends each segment on its own: + fast at the start, − slow', () => {
    // Rising segment: + toward top-left, − toward bottom-right.
    expect(segmentControl({ x: 0, y: 1 }, { x: 1, y: 0 }, 0)).toEqual({ x: 0.5, y: 0.5 })
    expect(segmentControl({ x: 0, y: 1 }, { x: 1, y: 0 }, 1)).toEqual({ x: 0, y: 0 })
    expect(segmentControl({ x: 0, y: 1 }, { x: 1, y: 0 }, -1)).toEqual({ x: 1, y: 1 })
    // Falling segment: + bows down (a fast drop).
    expect(segmentControl({ x: 0, y: 0 }, { x: 1, y: 1 }, 1)).toEqual({ x: 0, y: 1 })
    const bent = envelopeSegments({ ...v, releaseCurve: -0.8 }, sc)
    expect(bent.map(g => g.curve)).toEqual([0, 0, -0.8])
    expect(envelopePath(v, sc, 100, 100)).toBe(envelopePath({ ...v, attackCurve: 0 }, sc, 100, 100))
    expect(envelopePath({ ...v, attackCurve: 0.5 }, sc, 100, 100)).not.toBe(envelopePath(v, sc, 100, 100))
  })
  it('maps an upward drag to a bow up and clamps at ±1', () => {
    expect(dragCurve(v, 'attack', 0, -0.1).attackCurve).toBeCloseTo(0.4)
    expect(dragCurve(v, 'decay', 0, 1).decayCurve).toBe(1)
    expect(dragCurve(v, 'decay', 0, -1).decayCurve).toBe(-1)
    expect(formatCurve(0)).toBe('straight')
    expect(formatCurve(-0.4)).toBe('−40%')
  })
  it('uses the exp preset only where a segment has no curve of its own', () => {
    const exp = envelopeSegments({ ...v, decayCurve: 0 }, sc, 'exp')
    expect(exp.map(g => g.curve)).toEqual([0.7, 0, 0.7])
  })
  it('keeps the playing dot on a bent curve', () => {
    const d = envelopeDot({ ...v, attackCurve: 1 }, sc, { held: 500 })!
    expect(d.level).toBeGreaterThan(0.5) // bowed up: past halfway at half the time
  })
  it('shapes a segment in time with the quadratic the graph draws', () => {
    for (const c of [-1, -0.4, 0, 0.6, 1]) {
      expect(curveShape(c, 0)).toBeCloseTo(0)
      expect(curveShape(c, 1)).toBeCloseTo(1)
    }
    expect(curveShape(0, 0.3)).toBeCloseTo(0.3)
    expect(curveShape(1, 0.25)).toBeCloseTo(0.75) // 2√u − u
    expect(curveShape(-1, 0.75)).toBeCloseTo(0.25) // (1 − √(1 − u))²
    // The Bézier with control ((1 − c) / 2, (1 + c) / 2), sampled at t, lands on the curve.
    const c = 0.6, t = 0.37
    const x = 2 * (1 - t) * t * ((1 - c) / 2) + t * t
    const y = 2 * (1 - t) * t * ((1 + c) / 2) + t * t
    expect(curveShape(c, x)).toBeCloseTo(y)
  })
  it('reads ms under a second and seconds above', () => {
    expect(formatEnvelopeTime(120)).toBe('120 ms')
    expect(formatEnvelopeTime(1200)).toBe('1.20 s')
  })
})

describe('Keys model', () => {
  it('names notes with C3 = 60 (one convention across the library) and lays out naturals', () => {
    expect(noteName(60)).toBe('C3')
    expect(noteName(61)).toBe('C♯3')
    expect(noteName(0)).toBe('C-2')
    expect(noteName(127)).toBe('G8')
    const l = keyboardLayout(48, 25)
    expect(l.naturals).toBe(15)
    expect(l.keys.filter(k => k.black)).toHaveLength(10)
  })
  it('fits whole octaves, maps press height to velocity, keeps the top under 127', () => {
    expect(fillOctaves(900, 22)).toBe(5)
    expect(velocityFromY(0)).toBe(127)
    expect(velocityFromY(1)).toBe(24)
    expect(maxOctave(25)).toBe(6) // C6 = 96: two octaves up to C8 = 120
  })
  it('knows scales and decodes MIDI', () => {
    const minor = { root: 9, intervals: [0, 2, 3, 5, 7, 8, 10] }
    expect(inScale(57, minor)).toBe(true) // A
    expect(inScale(58, minor)).toBe(false) // A♯
    expect(parseMidi([0x91, 60, 100])).toEqual({ type: 'noteon', note: 60, velocity: 100 })
    expect(parseMidi([0x90, 60, 0])).toEqual({ type: 'noteoff', note: 60 })
    expect(parseMidi([0xe0, 0, 64])).toEqual({ type: 'bend', value: 0 })
    expect(parseMidi([0xb0, 1, 127])).toEqual({ type: 'modulation', value: 1 })
  })
})

describe('Keys', () => {
  const key = (note: number) => document.querySelector(`[data-note="${note}"]`) as HTMLElement

  it('plays a note per pointer with velocity from press height, and releases it anywhere', () => {
    const on = vi.fn()
    const off = vi.fn()
    render(<Keys onNoteOn={on} onNoteOff={off} />)
    box(key(48), { left: 0, top: 0, width: 22, height: 96 })
    fireEvent.pointerDown(key(48), { button: 0, pointerId: 1, clientY: 0 })
    expect(on).toHaveBeenCalledWith(48, 127, 'pointer')
    expect(key(48).dataset.held).toBe('pointer')
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 })) })
    expect(off).toHaveBeenCalledWith(48, 0, 'pointer')
  })

  it('glides: a held pointer sliding onto the next key lets the old note go and plays the new one', () => {
    const on = vi.fn()
    const off = vi.fn()
    render(<Keys onNoteOn={on} onNoteOff={off} velocity={false} />)
    fireEvent.pointerDown(key(48), { button: 0, pointerId: 1 })
    const at = vi.fn(() => key(50))
    Object.defineProperty(document, 'elementFromPoint', { value: at, configurable: true })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 30, clientY: 10 })) })
    expect(off).toHaveBeenCalledWith(48, 0, 'pointer')
    expect(on).toHaveBeenLastCalledWith(50, 96, 'pointer')
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 31, clientY: 10 })) })
    expect(on).toHaveBeenCalledTimes(2) // same key: nothing new
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 2, clientX: 31, clientY: 10 })) })
    expect(on).toHaveBeenCalledTimes(2) // a pointer holding nothing plays nothing
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 })) })
    expect(off).toHaveBeenLastCalledWith(50, 0, 'pointer')
  })

  it('plays nothing when read-only, disabled or locked', () => {
    const on = vi.fn()
    for (const gate of [{ readOnly: true }, { disabled: true }, { locked: true }]) {
      const { unmount } = render(<Keys onNoteOn={on} computerKeys {...gate} />)
      fireEvent.pointerDown(key(48), { button: 0, pointerId: 1 })
      fireEvent.keyDown(window, { key: 'a' })
      unmount()
    }
    expect(on).not.toHaveBeenCalled()
  })

  it('listens to the computer keyboard only while computerKeys is on', () => {
    const on = vi.fn()
    const { rerender } = render(<Keys onNoteOn={on} />)
    fireEvent.keyDown(window, { key: 'a' })
    expect(on).not.toHaveBeenCalled()
    rerender(<Keys onNoteOn={on} computerKeys />)
    fireEvent.keyDown(window, { key: 'w' })
    expect(on).toHaveBeenCalledWith(49, 96, 'keys')
  })

  it('shows what the computer keys do as keycaps under the keys, only while they play', () => {
    const { rerender } = render(<Keys />)
    expect(document.querySelector('[data-slot="keys-hint"]')).toBeNull()
    rerender(<Keys computerKeys />)
    const hint = document.querySelector('[data-slot="keys-hint"]') as HTMLElement
    expect([...hint.querySelectorAll('kbd')].map(k => k.textContent)).toEqual(['Z', 'X', 'C', 'V'])
    expect(hint.textContent).toContain('Velocity 96')
    fireEvent.keyDown(window, { key: 'v' })
    expect(hint.textContent).toContain('Velocity 116')
    rerender(<Keys computerKeys octaveControls={false} />)
    expect([...document.querySelectorAll('[data-slot="keys-hint"] kbd')].map(k => k.textContent)).toEqual(['C', 'V'])
    rerender(<Keys computerKeys readOnly />)
    expect(document.querySelector('[data-slot="keys-hint"]')).toBeNull()
  })

  it('moves the computer keys by octave over the whole range, whatever the view shows', () => {
    const on = vi.fn()
    const oct = vi.fn()
    render(<Keys computerKeys range={97} octave={-1} onOctaveChange={oct} onNoteOn={on} />)
    fireEvent.keyDown(window, { key: 'a' })
    expect(on).toHaveBeenLastCalledWith(48, 96, 'keys') // C2, though the view starts at C-1
    fireEvent.keyUp(window, { key: 'a' })
    fireEvent.keyDown(window, { key: 'x' })
    fireEvent.keyDown(window, { key: 'x' })
    fireEvent.keyDown(window, { key: 'a' })
    expect(on).toHaveBeenLastCalledWith(72, 96, 'keys') // C4
    expect(oct).not.toHaveBeenCalled() // still on screen: the view stays
    expect(key(72).textContent).toContain('A')
  })

  it('brings the computer keys back when the view moves away from them', () => {
    const on = vi.fn()
    const { rerender } = render(<Keys computerKeys octave={2} onNoteOn={on} />)
    rerender(<Keys computerKeys octave={4} onNoteOn={on} />)
    fireEvent.keyDown(window, { key: 'a' })
    expect(on).toHaveBeenLastCalledWith(72, 96, 'keys') // C4, the view's first C
  })

  it('shifts the octave with Z / X and releases what it was playing', () => {
    const oct = vi.fn()
    render(<Keys computerKeys onOctaveChange={oct} />)
    fireEvent.keyDown(window, { key: 'x' })
    expect(oct).toHaveBeenCalledWith(3)
  })

  it('in mono mode releases the previous note', () => {
    const off = vi.fn()
    render(<Keys mode="mono" onNoteOff={off} velocity={false} />)
    fireEvent.pointerDown(key(48), { button: 0, pointerId: 1 })
    fireEvent.pointerDown(key(50), { button: 0, pointerId: 2 })
    expect(off).toHaveBeenCalledWith(48, 0, 'pointer')
  })

  it('does not request MIDI access unless midiInput is on', () => {
    const req = vi.fn(() => new Promise<never>(() => {}))
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: req, configurable: true })
    const { rerender } = render(<Keys />)
    expect(req).not.toHaveBeenCalled()
    rerender(<Keys midiInput />)
    expect(req).toHaveBeenCalledTimes(1)
  })

  it('shows app-owned notes and darkens out-of-scale keys', () => {
    render(<Keys notes={[{ note: 52, velocity: 64, source: 'midi' }]} scale={{ root: 0, intervals: [0, 2, 4, 5, 7, 9, 11] }} />)
    expect(key(52).dataset.held).toBe('midi')
    expect(key(49).style.background).toContain('color-mix')
    expect(document.querySelectorAll('[data-slot="keys-root"]').length).toBeGreaterThan(0)
  })
})

describe('ArrowRange', () => {
  it('drags a handle live and commits once on release', () => {
    const change = vi.fn()
    const commit = vi.fn()
    render(<ArrowRange defaultValue={{ min: 20, eq: 50, max: 80 }} step={1} onValueChange={change} onValueCommit={commit} />)
    const track = document.querySelector('[data-slot="arrow-range-track"]')!
    box(track, { left: 0, top: 0, width: 100, height: 24 })
    const min = document.querySelector('[data-handle="min"]')!
    fireEvent.pointerDown(min, { button: 0, clientX: 20, clientY: 12 })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 30, clientY: 12 })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 40, clientY: 12 })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    expect(change).toHaveBeenLastCalledWith({ min: 40, eq: 50, max: 80 })
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit).toHaveBeenCalledWith({ min: 40, eq: 50, max: 80 })
  })

  it('draws a range on the empty track', () => {
    const commit = vi.fn()
    render(<ArrowRange defaultValue={{ min: 0, eq: 50, max: 100 }} step={1} onValueCommit={commit} />)
    const track = document.querySelector('[data-slot="arrow-range-track"]')!
    box(track, { left: 0, top: 0, width: 100, height: 24 })
    fireEvent.pointerDown(track, { button: 0, clientX: 70, clientY: 12 })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 10, clientY: 12 })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    expect(commit).toHaveBeenCalledWith({ min: 70, eq: 40, max: 10 })
    expect(document.querySelector('[data-slot="arrow-range"]')!.getAttribute('data-tag')).toBe('inverse')
  })

  it('moves a handle with the keyboard and ignores input when locked', () => {
    const commit = vi.fn()
    const { rerender } = render(<ArrowRange value={{ min: 20, eq: 50, max: 80 }} step={1} onValueCommit={commit} />)
    fireEvent.keyDown(document.querySelector('[data-handle="max"]')!, { key: 'ArrowRight' })
    expect(commit).toHaveBeenCalledWith({ min: 20, eq: 50, max: 81 })
    commit.mockClear()
    rerender(<ArrowRange value={{ min: 20, eq: 50, max: 80 }} step={1} onValueCommit={commit} locked />)
    fireEvent.keyDown(document.querySelector('[data-handle="max"]')!, { key: 'ArrowRight' })
    expect(commit).not.toHaveBeenCalled()
  })
})

describe('Multislider', () => {
  it('draws across the bars without gaps and commits once', () => {
    const commit = vi.fn()
    render(<Multislider defaultValue={[0, 0, 0, 0]} min={0} max={100} step={1} onValueCommit={commit} />)
    const root = document.querySelector('[data-slot="multislider"]')!
    box(root, { left: 0, top: 0, width: 100, height: 100 })
    fireEvent.pointerDown(root, { button: 0, clientX: 5, clientY: 0 })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 95, clientY: 70 })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit.mock.calls[0][0]).toEqual([100, 77, 53, 30])
  })

  it('resets a bar on Alt-click and marks the playhead', () => {
    const commit = vi.fn()
    render(<Multislider value={[10, 90]} defaultValue={[50, 50]} min={0} max={100} playhead={1} onValueCommit={commit} />)
    const root = document.querySelector('[data-slot="multislider"]')!
    box(root, { left: 0, top: 0, width: 100, height: 100 })
    fireEvent.pointerDown(root, { button: 0, altKey: true, clientX: 10, clientY: 50 })
    expect(commit).toHaveBeenCalledWith([50, 90], 0)
    expect(document.querySelectorAll('[data-playhead]')).toHaveLength(1)
  })
})

describe('Envelope', () => {
  it('drags the corner for decay and sustain, and commits on release', () => {
    const commit = vi.fn()
    render(<Envelope defaultValue={{ attack: 0, decay: 0, sustain: 0.5, release: 0 }} onValueCommit={commit} />)
    box(document.querySelector('[data-slot="envelope-graph"]')!, { left: 0, top: 0, width: 400, height: 100 })
    fireEvent.pointerDown(document.querySelector('[data-handle="decay"]')!, { button: 0, clientX: 0, clientY: 50 })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 50, clientY: 25 })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    expect(commit).toHaveBeenCalledWith({ attack: 0, decay: 1000, sustain: 0.75, release: 0 })
  })

  it('bends one segment from its round handle and straightens it on double-click', () => {
    const commit = vi.fn()
    render(<Envelope defaultValue={{ attack: 1000, decay: 1000, sustain: 0.5, release: 2000 }} onValueCommit={commit} />)
    box(document.querySelector('[data-slot="envelope-graph"]')!, { left: 0, top: 0, width: 400, height: 100 })
    const rel = document.querySelector('[data-curve="release"]')!
    fireEvent.pointerDown(rel, { button: 0, clientX: 0, clientY: 50 })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: 60 })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    expect(commit).toHaveBeenLastCalledWith(expect.objectContaining({ releaseCurve: 0.4, attack: 1000 }))
    expect(commit.mock.calls[0][0].attackCurve).toBeUndefined()
    fireEvent.pointerDown(rel, { button: 0 })
    fireEvent.pointerDown(rel, { button: 0 })
    expect(commit).toHaveBeenLastCalledWith(expect.objectContaining({ releaseCurve: 0 }))
  })

  it('hides curve handles when asked, and on a zero-length segment', () => {
    const { rerender } = render(<Envelope defaultValue={{ attack: 0, decay: 500, sustain: 0.5, release: 500 }} />)
    expect(document.querySelector('[data-curve="attack"]')).toBeNull()
    expect(document.querySelector('[data-curve="decay"]')).not.toBeNull()
    rerender(<Envelope defaultValue={{ attack: 0, decay: 500, sustain: 0.5, release: 500 }} curveHandles={false} />)
    expect(document.querySelector('[data-curve]')).toBeNull()
  })

  it('edits the four values from its number boxes, sustain in percent', () => {
    const change = vi.fn()
    const commit = vi.fn()
    render(<Envelope defaultValue={{ attack: 100, decay: 300, sustain: 0.5, release: 800 }} onValueChange={change} onValueCommit={commit} />)
    const box = (k: string) => document.querySelector(`[data-param="${k}"] [role="spinbutton"]`) as HTMLElement
    expect(document.querySelectorAll('[data-slot="envelope-params"] [data-param]')).toHaveLength(4)
    fireEvent.keyDown(box('sustain'), { key: 'ArrowUp' })
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({ sustain: 0.51 }))
    fireEvent.keyDown(box('release'), { key: 'ArrowUp' })
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({ release: 801 }))
  })

  it('hides the number boxes on request and makes them monitors when read-only', () => {
    const { rerender } = render(<Envelope numberBoxes={false} />)
    expect(document.querySelector('[data-slot="envelope-params"]')).toBeNull()
    rerender(<Envelope readOnly />)
    expect(document.querySelector('[data-param="attack"] [role="spinbutton"]')!.getAttribute('aria-readonly')).toBe('true')
  })

  it('accepts no drag while read-only', () => {
    const change = vi.fn()
    render(<Envelope readOnly onValueChange={change} />)
    fireEvent.pointerDown(document.querySelector('[data-handle="attack"]')!, { button: 0 })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientX: 50 })) })
    expect(change).not.toHaveBeenCalled()
  })
})

describe('review regressions', () => {
  const key = (note: number) => document.querySelector(`[data-note="${note}"]`) as HTMLElement
  const up = (pointerId: number) => act(() => { window.dispatchEvent(new PointerEvent('pointerup', { pointerId })) })

  /** A fake Web MIDI device: one input that can play messages. */
  function fakeMidi() {
    const input = new EventTarget()
    const access = Object.assign(new EventTarget(), { inputs: new Map([['in', input]]) })
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: () => Promise.resolve(access), configurable: true })
    const send = (bytes: number[]) => act(() => {
      const ev = new Event('midimessage')
      Object.defineProperty(ev, 'data', { value: new Uint8Array(bytes) })
      input.dispatchEvent(ev)
    })
    return { input, send }
  }

  it('read-only Keys shows incoming MIDI but reports nothing', async () => {
    const { send } = fakeMidi()
    const on = vi.fn()
    const bend = vi.fn()
    render(<Keys midiInput readOnly onNoteOn={on} onPitchBend={bend} />)
    await act(async () => {})
    await send([0x90, 52, 100])
    await send([0xe0, 0, 127])
    expect(key(52).dataset.held).toBe('midi')
    expect(on).not.toHaveBeenCalled()
    expect(bend).not.toHaveBeenCalled()
  })

  it('adds MIDI listeners beside the app\'s own and removes only its own', async () => {
    const { input, send } = fakeMidi()
    const appListener = vi.fn()
    input.addEventListener('midimessage', appListener)
    const on = vi.fn()
    const { unmount } = render(<Keys midiInput onNoteOn={on} />)
    await act(async () => {})
    await send([0x90, 60, 90])
    expect(on).toHaveBeenCalledWith(60, 90, 'midi')
    unmount()
    await send([0x90, 62, 90])
    expect(appListener).toHaveBeenCalledTimes(2)
    expect(on).toHaveBeenCalledTimes(1)
  })

  it('keeps a note sounding until the last finger on it lets go', () => {
    const on = vi.fn()
    const off = vi.fn()
    render(<Keys onNoteOn={on} onNoteOff={off} velocity={false} />)
    fireEvent.pointerDown(key(48), { button: 0, pointerId: 1 })
    fireEvent.pointerDown(key(48), { button: 0, pointerId: 2 })
    expect(on).toHaveBeenCalledTimes(1)
    up(1)
    expect(off).not.toHaveBeenCalled()
    expect(key(48).dataset.held).toBe('pointer')
    up(2)
    expect(off).toHaveBeenCalledWith(48, 0, 'pointer')
  })

  it('ends a drag when a gate turns on mid-drag, committing what was live', () => {
    const change = vi.fn()
    const commit = vi.fn()
    const props = { defaultValue: { min: 20, eq: 50, max: 80 }, step: 1, onValueChange: change, onValueCommit: commit }
    const { rerender } = render(<ArrowRange {...props} />)
    const track = document.querySelector('[data-slot="arrow-range-track"]')!
    box(track, { left: 0, top: 0, width: 100, height: 24 })
    fireEvent.pointerDown(document.querySelector('[data-handle="min"]')!, { button: 0, pointerId: 1, clientX: 20, clientY: 12 })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 30, clientY: 12 })) })
    rerender(<ArrowRange {...props} locked />)
    expect(commit).toHaveBeenCalledTimes(1)
    const calls = change.mock.calls.length
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 60, clientY: 12 })) })
    expect(change.mock.calls.length).toBe(calls)
  })

  it('ignores a second finger during a drag', () => {
    const commit = vi.fn()
    render(<Multislider defaultValue={[0, 0, 0, 0]} min={0} max={100} step={1} onValueCommit={commit} />)
    const root = document.querySelector('[data-slot="multislider"]')!
    box(root, { left: 0, top: 0, width: 100, height: 100 })
    fireEvent.pointerDown(root, { button: 0, pointerId: 1, clientX: 5, clientY: 50 })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 2, clientX: 95, clientY: 0 })) })
    up(2)
    expect(commit).not.toHaveBeenCalled()
    up(1)
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit.mock.calls[0][0]).toEqual([50, 0, 0, 0])
  })

  it('pairs every note-off with its note-on when readOnly flips while a MIDI note is held', async () => {
    const { send } = fakeMidi()
    const on = vi.fn()
    const off = vi.fn()
    const { rerender } = render(<Keys midiInput onNoteOn={on} onNoteOff={off} />)
    await act(async () => {})
    await send([0x90, 60, 100])
    rerender(<Keys midiInput readOnly onNoteOn={on} onNoteOff={off} />)
    await send([0x80, 60, 0])
    expect(off).toHaveBeenCalledWith(60, 0, 'midi') // reported on → must be reported off
    await send([0x90, 62, 100])
    rerender(<Keys midiInput onNoteOn={on} onNoteOff={off} />)
    await send([0x80, 62, 0])
    expect(on).toHaveBeenCalledTimes(1)
    expect(off).toHaveBeenCalledTimes(1) // never reported on → no stray note-off
  })

  it('does not let a second finger drop the first drag uncommitted', () => {
    const commit = vi.fn()
    render(<ArrowRange defaultValue={{ min: 20, eq: 50, max: 80 }} step={1} onValueCommit={commit} />)
    const track = document.querySelector('[data-slot="arrow-range-track"]')!
    box(track, { left: 0, top: 0, width: 100, height: 24 })
    fireEvent.pointerDown(document.querySelector('[data-handle="min"]')!, { button: 0, pointerId: 1, clientX: 20, clientY: 12 })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 30, clientY: 12 })) })
    fireEvent.pointerDown(document.querySelector('[data-handle="max"]')!, { button: 0, pointerId: 2, clientX: 80, clientY: 12 })
    up(1)
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit).toHaveBeenCalledWith({ min: 30, eq: 50, max: 80 })
  })

  it('gives Envelope stage handles their real bounds', () => {
    render(<Envelope maxAttack={1500} />)
    const atk = document.querySelector('[data-handle="attack"]')!
    expect(atk.getAttribute('aria-valuemin')).toBe('0')
    expect(atk.getAttribute('aria-valuemax')).toBe('1500')
  })
})

describe('Knob detent', () => {
  it('steps out of the detent with the keyboard instead of snapping back', () => {
    if (!('ResizeObserver' in globalThis)) {
      globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
    }
    const change = vi.fn()
    const { getByRole } = render(<Knob aria-label="Position" defaultValue={0} min={-1} max={1} step={0.01} origin="center" detent={0.03} onValueChange={change} />)
    fireEvent.keyDown(getByRole('slider'), { key: 'ArrowRight' })
    expect(change).toHaveBeenLastCalledWith(0.04)
    fireEvent.keyDown(getByRole('slider'), { key: 'ArrowLeft' })
    expect(change).toHaveBeenLastCalledWith(0)
    fireEvent.keyDown(getByRole('slider'), { key: 'ArrowLeft' })
    expect(change).toHaveBeenLastCalledWith(-0.04)
  })
})

describe('Knob marks and limit', () => {
  const speed = { min: -100, max: 400, marks: [0, 100], detent: 0.024 }

  it('snaps a value within the detent to the nearest mark', () => {
    expect(snapToMarks(104, speed)).toBe(100)
    expect(snapToMarks(-5, speed)).toBe(0)
    expect(snapToMarks(107, speed)).toBe(107)
    expect(snapToMarks(104, { ...speed, detent: 0 })).toBe(104)
  })

  it('draws more step dots when stepsMax allows them', () => {
    const c = { min: -24, max: 24, step: 1, sweep: 360 }
    expect(knobStepDots(0, c)).toHaveLength(0)
    expect(knobStepDots(0, { ...c, maxDots: 64 })).toHaveLength(48)
  })

  it('steps off a mark with the keyboard instead of snapping back', () => {
    if (!('ResizeObserver' in globalThis)) {
      globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
    }
    const change = vi.fn()
    const { getByRole } = render(<Knob aria-label="Speed" defaultValue={100} step={1} {...speed} onValueChange={change} />)
    fireEvent.keyDown(getByRole('slider'), { key: 'ArrowRight' })
    expect(change).toHaveBeenLastCalledWith(107)
  })

  it('steps on to the next snapped value with the keyboard', () => {
    const change = vi.fn()
    const { getByRole } = render(<Knob aria-label="Speed" defaultValue={100} min={0} max={400} step={1} snap={v => Math.round(v / 10) * 10} onValueChange={change} />)
    fireEvent.keyDown(getByRole('slider'), { key: 'ArrowUp' })
    expect(change).toHaveBeenLastCalledWith(110)
    fireEvent.keyDown(getByRole('slider'), { key: 'ArrowUp' })
    expect(change).toHaveBeenLastCalledWith(120)
  })

  it('never steps backwards when a snapped value sits inside the detent', () => {
    const change = vi.fn()
    const semitone = (v: number) => Math.round(100 * 2 ** (Math.round(12 * Math.log2(Math.max(v, 1) / 100)) / 12) * 100) / 100
    const { getByRole } = render(<Knob aria-label="Speed" defaultValue={100} min={-100} max={400} step={1} origin="center" originValue={100} detent={0.024} snap={semitone} onValueChange={change} />)
    fireEvent.keyDown(getByRole('slider'), { key: 'ArrowUp' })
    expect(change).toHaveBeenLastCalledWith(105.95)
    fireEvent.keyDown(getByRole('slider'), { key: 'ArrowUp' })
    expect(change).toHaveBeenLastCalledWith(112.25)
  })

  it('never leaves the limit on a step or a mark', () => {
    const change = vi.fn()
    const { getByRole } = render(<Knob aria-label="Amount" defaultValue={4} min={0} max={20} step={4} limit={[0, 7]} onValueChange={change} />)
    fireEvent.keyDown(getByRole('slider'), { key: 'End' })
    expect(change).toHaveBeenLastCalledWith(7)
  })

  it('holds a value inside the limit', () => {
    const change = vi.fn()
    const { getByRole } = render(<Knob aria-label="Speed" defaultValue={50} min={-100} max={400} step={1} limit={[0, 400]} onValueChange={change} />)
    fireEvent.keyDown(getByRole('slider'), { key: 'Home' })
    expect(change).toHaveBeenLastCalledWith(0)
  })
})

describe('AudioSlider handle', () => {
  const handle = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-slot="audio-slider-handle"]')

  it('draws a controlled handle as an element coloured by the theme token, not by the canvas', () => {
    const { container } = render(
      <AudioSlider source={() => 0} direction="vert" min={-60} max={6} value={-27} aria-label="level" />,
    )
    const el = handle(container)
    expect(el).not.toBeNull()
    expect(el!.style.background).toBe('var(--primary)')
    // Half way up the range (−27 of −60…6): a vertical track puts the tip at 1 − 0.5 of its length.
    expect(el!.style.top).toContain('0.5')
  })

  it('moves the handle with the value, and ends of the range sit at the track ends', () => {
    const at = (value: number) => {
      const { container, unmount } = render(
        <AudioSlider source={() => 0} direction="horz" min={0} max={10} value={value} aria-label="level" />,
      )
      const left = handle(container)!.style.left
      unmount()
      return left
    }
    expect(at(0)).toMatch(/\+ 0 \*/)
    expect(at(10)).toMatch(/\+ 1 \*/)
  })

  it('dims the handle when the slider is locked or disabled, as the slider is', () => {
    const { container } = render(
      <AudioSlider source={() => 0} direction="vert" min={0} max={1} value={0.5} locked aria-label="level" />,
    )
    expect(handle(container)!.className).toContain('opacity-60')
  })

  it('leaves an uncontrolled slider to the canvas', () => {
    const { container } = render(<AudioSlider source={() => 0} direction="vert" min={0} max={1} aria-label="level" />)
    expect(handle(container)).toBeNull()
  })
})
