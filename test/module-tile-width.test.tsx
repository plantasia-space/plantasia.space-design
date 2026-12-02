/**
 * A module with a width keeps it: its tiles without a width share that width (they add nothing to
 * the module's measure), so a longer name or more digits inside never widen it. A module without a
 * width still takes its tiles' content width.
 */
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'

import { ModulePanel, ModulePanelTile } from '../src/react/module-components'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

const tiles = (panelWidth?: number) =>
  render(
    <ModulePanel name="Panel" kind="visual" width={panelWidth}>
      <ModulePanelTile title="Theme" width={128}>t</ModulePanelTile>
      <ModulePanelTile title="Fonts">Pinyon Script</ModulePanelTile>
    </ModulePanel>,
  ).container.querySelectorAll<HTMLElement>('[data-slot="module-panel-tile"]')

describe('ModulePanelTile width', () => {
  afterEach(cleanup)

  it('shares a fixed-width module and never sizes it by its content', () => {
    const [fixed, shared] = tiles(444)
    expect(fixed.style.width).toBe('128px')
    expect(shared.className).toContain('w-0')
    expect(shared.className).toContain('min-w-0')
  })

  it('takes its content width in a module without a width', () => {
    const [, own] = tiles()
    expect(own.className).not.toContain('w-0')
    expect(own.className).toContain('flex-[1_0_auto]')
  })

  it('keeps the header from setting the width: a long name or preset truncates there', () => {
    const { container } = render(<ModulePanel name="Sampler" sub="A very long preset name that would not fit" width={300} />)
    const header = container.querySelector<HTMLElement>('[data-slot="module-panel-header"]')!
    expect(header.className).toContain('w-0')
    expect(header.className).toContain('min-w-full')
  })
})
