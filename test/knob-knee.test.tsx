import { describe, expect, it } from 'vitest'
import { knobRatio, knobValue, snapOnTurn } from '../src/react/arrow/knob-geometry'

describe('the knee taper (a symmetric-log knob)', () => {
  const shift = { min: -5000, max: 5000, knee: 10 }
  const spread = { min: 0, max: 1000, knee: 10 }

  it('puts 0 at twelve o\'clock on a symmetric range and reaches both ends', () => {
    expect(knobRatio(0, shift)).toBeCloseTo(0.5, 12)
    expect(knobRatio(5000, shift)).toBe(1)
    expect(knobRatio(-5000, shift)).toBe(0)
    expect(knobValue(0.5, shift)).toBe(0)
    expect(knobValue(1, shift)).toBeCloseTo(5000, 6)
  })

  it('is the spec\'s curve, v = sign(t)·knee·((1 + max/knee)^|t| − 1), and its own inverse', () => {
    for (const t of [-1, -0.6, -0.1, 0.05, 0.3, 0.75, 1]) {
      const v = Math.sign(t) * 10 * ((1 + 5000 / 10) ** Math.abs(t) - 1)
      expect(knobValue((t + 1) / 2, shift)).toBeCloseTo(v, 6)
      expect(knobRatio(v, shift)).toBeCloseTo((t + 1) / 2, 9)
    }
    // One-sided from 0: v = knee·((1 + max/knee)^t − 1).
    for (const t of [0, 0.25, 0.5, 1]) expect(knobValue(t, spread)).toBeCloseTo(10 * (101 ** t - 1), 6)
  })

  it('spends the turn finely near 0: +50 Hz sits 29 % of the way up the right half', () => {
    expect((knobRatio(50, shift) - 0.5) * 2).toBeCloseTo(Math.log(6) / Math.log(501), 9)
    expect(knobValue(0.51, shift)).toBeLessThan(1.5)
  })

  it('holds the detent and the marks along the turn, not in Hz', () => {
    const rules = { origin: 'center' as const, detent: 0.02, marks: [0] }
    // In Hz, 2 % of the right half would be 100 Hz: here 2 % of the turn's right half is ~1.3 Hz.
    expect(snapOnTurn(1, shift, rules)).toBe(0)
    expect(snapOnTurn(-1, shift, rules)).toBe(0)
    expect(snapOnTurn(2, shift, rules)).toBe(2)
    expect(snapOnTurn(50, shift, rules)).toBe(50)
    expect(snapOnTurn(50, shift, { detent: 0 })).toBe(50)
  })
})
