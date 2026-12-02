/**
 * The full-page loader overlay: fixed over the visible screen (`100dvh`, not `100vh`),
 * the loader centred in it — the same box from the vanilla mount and the React component.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { LOADER_OVERLAY_STYLE, mountPlantLoaderOverlay } from '../src/loaders'
import { PlantLoaderOverlay } from '../src/react'

HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never

describe('LOADER_OVERLAY_STYLE', () => {
  it('covers the visible screen, not the tallest one', () => {
    expect(LOADER_OVERLAY_STYLE.position).toBe('fixed')
    expect(LOADER_OVERLAY_STYLE.height).toBe('100dvh')
    expect(LOADER_OVERLAY_STYLE.alignItems).toBe('center')
    expect(LOADER_OVERLAY_STYLE.justifyContent).toBe('center')
    expect(LOADER_OVERLAY_STYLE.paddingBottom).toContain('safe-area-inset-bottom')
  })
})

describe('mountPlantLoaderOverlay', () => {
  it('mounts a fixed overlay with the loader in it, and removes both on destroy', () => {
    const m = mountPlantLoaderOverlay(document.body, { kind: 'connecting', label: 'Loading', zIndex: 9999 })
    expect(m.overlay.dataset.slot).toBe('plant-loader-overlay')
    expect(m.overlay.style.position).toBe('fixed')
    expect(m.overlay.style.zIndex).toBe('9999')
    expect(m.overlay.contains(m.element)).toBe(true)
    expect(m.element.getAttribute('role')).toBe('status')
    m.destroy()
    expect(document.querySelector('[data-slot="plant-loader-overlay"]')).toBeNull()
  })
})

describe('PlantLoaderOverlay', () => {
  afterEach(cleanup)

  it('renders the loader centred in a fixed overlay', () => {
    const { container, getByRole } = render(<PlantLoaderOverlay aria-label="Loading" detail="A line" />)
    const overlay = container.querySelector('[data-slot="plant-loader-overlay"]') as HTMLElement
    expect(overlay.style.position).toBe('fixed')
    expect(overlay.style.justifyContent).toBe('center')
    expect(getByRole('status').getAttribute('aria-label')).toBe('Loading')
  })
})
