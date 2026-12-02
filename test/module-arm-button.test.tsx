// The Arm in the power's face: one control wherever a module records, beside its power.
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { ModuleArmButton, ModulePanel } from '../src/react/module-components'

describe('ModuleArmButton', () => {
  it('toggles the arm and says it is pressed', () => {
    const onArmedChange = vi.fn()
    const { getByLabelText, rerender } = render(<ModuleArmButton armed={false} onArmedChange={onArmedChange} />)
    fireEvent.click(getByLabelText('Arm'))
    expect(onArmedChange).toHaveBeenCalledWith(true)
    rerender(<ModuleArmButton armed recording onArmedChange={onArmedChange} />)
    const button = getByLabelText('Arm')
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button.className).toContain('animate-pulse')
  })

  it("sits in the panel's header right after the power and its action", () => {
    const { container } = render(
      <ModulePanel title="Drum Sequencer" kind="sequencer" power={{ on: true, onToggle: () => {} }}
        powerAction={{ icon: 'module-piano-roll', label: 'To piano roll', onPress: () => {} }}
        arm={{ armed: false, onArmedChange: () => {} }} />,
    )
    const order = [...container.querySelectorAll('[data-slot="module-panel-power"], [data-slot="module-panel-header-button"], [data-slot="module-panel-arm"]')].map((el) => el.getAttribute('data-slot'))
    expect(order).toEqual(['module-panel-power', 'module-panel-header-button', 'module-panel-arm'])
  })
})
