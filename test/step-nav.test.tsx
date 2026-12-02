import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { StepNav, type StepNavStep } from '../src/react/step-nav'

type Id = 'identity' | 'instrument' | 'visual' | 'release'

const STEPS: StepNavStep<Id>[] = [
  { value: 'identity', label: 'Identity', icon: <svg data-testid="icon-identity" />, description: 'Cover, name, audio, world' },
  { value: 'instrument', label: 'Instrument', icon: <svg />, description: 'Modules and macros' },
  { value: 'visual', label: 'Visual', icon: <svg /> },
  { value: 'release', label: 'Release', icon: <svg /> },
]

function renderNav(props: Partial<React.ComponentProps<typeof StepNav<Id>>> = {}) {
  const onValueChange = vi.fn()
  const onBlockedSelect = vi.fn()
  const utils = render(
    <StepNav<Id>
      aria-label="Studio steps"
      steps={STEPS}
      value="instrument"
      onValueChange={onValueChange}
      onBlockedSelect={onBlockedSelect}
      {...props}
    />
  )
  return { ...utils, onValueChange, onBlockedSelect }
}

const item = (name: string) => screen.getByRole('button', { name })

// Focusing a step opens its tooltip, and the tooltip's positioning observes its size.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
)

describe('StepNav', () => {
  it('is a named nav with one button per step, the current one marked as the step', () => {
    renderNav()
    expect(screen.getByRole('navigation', { name: 'Studio steps' })).toBeTruthy()
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Identity', 'Instrument', 'Visual', 'Release'])
    expect(item('Instrument').getAttribute('aria-current')).toBe('step')
    expect(item('Identity').getAttribute('aria-current')).toBeNull()
    expect(screen.getByTestId('icon-identity')).toBeTruthy()
  })

  it('goes to a step on click, and does nothing for the current one', () => {
    const { onValueChange } = renderNav()
    fireEvent.click(item('Visual'))
    expect(onValueChange).toHaveBeenCalledWith('visual')
    fireEvent.click(item('Instrument'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('compact: icons only, the label stays the accessible name', () => {
    renderNav({ compact: true })
    const nav = screen.getByRole('navigation')
    expect(nav.dataset.compact).toBe('true')
    expect(item('Release').textContent).toBe('')
    expect(item('Release').getAttribute('aria-label')).toBe('Release')
  })

  it('a disabled step cannot be chosen', () => {
    const steps = STEPS.map((s) => (s.value === 'release' ? { ...s, disabled: true } : s))
    const { onValueChange } = renderNav({ steps })
    expect((item('Release') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(item('Release'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('a blocked step stays focusable but refuses entry and reports the attempt', () => {
    const steps = STEPS.map((s) => (s.value === 'release' ? { ...s, blockedReason: 'Name the Orbiter first' } : s))
    const { onValueChange, onBlockedSelect } = renderNav({ steps })
    const release = item('Release') as HTMLButtonElement
    expect(release.disabled).toBe(false)
    expect(release.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(release)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onBlockedSelect).toHaveBeenCalledWith('release')
  })

  it('is one tab stop; arrows, Home and End move focus without changing the step', () => {
    const steps = STEPS.map((s) => (s.value === 'visual' ? { ...s, disabled: true } : s))
    const { onValueChange } = renderNav({ steps })
    expect(screen.getAllByRole('button').map((b) => b.tabIndex)).toEqual([-1, 0, -1, -1])

    item('Instrument').focus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(item('Release')) // skips the disabled Visual
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(item('Identity')) // wraps
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(item('Release'))
    fireEvent.keyDown(document.activeElement!, { key: 'Home' })
    expect(document.activeElement).toBe(item('Identity'))
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(document.activeElement).toBe(item('Release'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('falls back to the first reachable step as the tab stop when the current one is disabled', () => {
    const steps = STEPS.map((s) => (s.value === 'identity' ? { ...s, disabled: true } : s))
    renderNav({ steps, value: 'identity' })
    expect(screen.getAllByRole('button').map((b) => b.tabIndex)).toEqual([-1, 0, -1, -1])
  })

  it("keeps its arrow keys when the app adds its own onKeyDown", () => {
    const onKeyDown = vi.fn()
    renderNav({ onKeyDown })
    item('Instrument').focus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(item('Visual'))
  })

  it('keeps focus on a step whose tooltip goes away (unblocked while focused)', () => {
    const blocked = STEPS.map((s) => (s.value === 'release' ? { ...s, blockedReason: 'Name it first' } : s))
    const { rerender, onValueChange } = renderNav({ steps: blocked })
    const release = item('Release')
    release.focus()
    rerender(<StepNav<Id> aria-label="Studio steps" steps={STEPS} value="instrument" onValueChange={onValueChange} />)
    expect(item('Release')).toBe(release)
    expect(document.activeElement).toBe(release)
  })
  describe('collapsed', () => {
    const open = () => fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' })

    it('names where you are in one button', () => {
      renderNav({ collapsed: true })
      expect(screen.getAllByRole('button')).toHaveLength(1)
      expect(screen.getByRole('button').textContent).toBe('Step 2 of 4 · Instrument')
    })

    it("takes the app's words for the position", () => {
      renderNav({ collapsed: true, positionLabel: ({ index, count }) => `Paso ${index} de ${count}` })
      expect(screen.getByRole('button').textContent).toBe('Paso 2 de 4 · Instrument')
    })

    it('lists the steps and goes to the chosen one', async () => {
      const { onValueChange } = renderNav({ collapsed: true })
      open()
      const items = await screen.findAllByRole('menuitemradio')
      expect(items).toHaveLength(4)
      expect(items[1].getAttribute('aria-checked')).toBe('true')
      fireEvent.click(items[2])
      expect(onValueChange).toHaveBeenCalledWith('visual')
    })

    it('refuses a blocked step and says why', async () => {
      const steps = STEPS.map((s) => (s.value === 'release' ? { ...s, blockedReason: 'Name it first' } : s))
      const { onValueChange, onBlockedSelect } = renderNav({ collapsed: true, steps })
      open()
      const release = (await screen.findAllByRole('menuitemradio'))[3]
      expect(release.textContent).toContain('Name it first')
      fireEvent.click(release)
      expect(onBlockedSelect).toHaveBeenCalledWith('release')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})
