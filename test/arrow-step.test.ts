import { describe, expect, it } from 'vitest'
import { acceptedSpan, stepOn } from '../src/react/arrow/arrow-shared'

describe('a key or wheel step (stepOn)', () => {
  const span = acceptedSpan(-100, 400, [0, 200])
  const land = (v: number) => Math.min(span[1], Math.max(span[0], Math.round(v / 10) * 10))

  it('carries on past a snap that would hold it', () => {
    expect(land(stepOn(100, 1, land, span)!)).toBe(110)
    expect(land(stepOn(100, -1, land, span)!)).toBe(90)
  })

  it('goes nowhere at the end it accepts, without walking the travel', () => {
    let calls = 0
    const counted = (v: number) => { calls += 1; return land(v) }
    expect(stepOn(200, 0.01, counted, span)).toBeNull()
    expect(calls).toBe(0)
  })

  it('never moves a value outside a narrowed limit the wrong way', () => {
    // 300 sits above a limit that now ends at 200: up goes nowhere, down comes into the limit.
    expect(stepOn(300, 1, land, span)).toBeNull()
    expect(land(stepOn(300, -1, land, span)!)).toBe(200)
  })

  it('narrows min…max by the limit', () => {
    expect(acceptedSpan(-100, 400, null)).toEqual([-100, 400])
    expect(acceptedSpan(-100, 400, [-500, 50])).toEqual([-100, 50])
  })
})
