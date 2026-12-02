import { describe, expect, it } from 'vitest'
import {
  CHAIN_INSET,
  DEFAULT_DOCK_SIZE,
  DOCK_MAX_SIZE,
  DOCK_MIN_SIZE,
  DOCK_STOPS,
  DRAWER_MAX_HEIGHT,
  DRAWER_MIN_HEIGHT,
  DRAWER_STOPS,
} from '../src/react/module-components/module-drawer'

describe('module drawer sizes', () => {
  it('holds one module height of 240–400 px plus the chain padding', () => {
    expect([DRAWER_MIN_HEIGHT, DRAWER_MAX_HEIGHT]).toEqual([240, 400])
    expect(CHAIN_INSET).toBe(16)
    expect([DOCK_MIN_SIZE, DOCK_MAX_SIZE]).toEqual([256, 416])
  })

  it('stops at Compact 240, Medium 328 and Full 368, inside the range', () => {
    expect(DRAWER_STOPS).toEqual({ compact: 240, medium: 328, full: 368 })
    expect(DOCK_STOPS).toEqual([256, 344, 384])
    for (const stop of DOCK_STOPS) {
      expect(stop).toBeGreaterThanOrEqual(DOCK_MIN_SIZE)
      expect(stop).toBeLessThanOrEqual(DOCK_MAX_SIZE)
    }
  })

  it('opens at Compact', () => {
    expect(DEFAULT_DOCK_SIZE).toBe(DOCK_MIN_SIZE)
  })
})
