import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { ModulePad, ModulePanel, ModuleScreen, StepLanes, type StepLane } from '../src/react/module-components'
import { Keys, Multislider } from '../src/react/arrow'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

const lane = (patch: Partial<StepLane> = {}): StepLane => ({
  id: 'vel', label: 'Velocity', values: Array.from({ length: 8 }, () => 100), min: 1, max: 127, length: null, ...patch,
})

describe('StepLanes', () => {
  it('toggles a step and reads which steps play', () => {
    const onOnChange = vi.fn()
    const { getByLabelText } = render(
      <StepLanes steps={8} loop={{ start: 0, length: 4 }} on={[true, false, true, false, true, false, true, false]} onOnChange={onOnChange} lanes={[lane()]} />,
    )
    fireEvent.click(getByLabelText('Step 2 rests'))
    expect(onOnChange).toHaveBeenCalledWith(1, true)
  })

  it('lights the loop icon while a lane follows the loop, and ties an own length back on a tap', () => {
    const onLengthChange = vi.fn()
    const { getAllByRole, rerender } = render(<StepLanes steps={8} loop={{ start: 0, length: 4 }} on={[]} lanes={[lane({ onLengthChange })]} />)
    const follows = () => getAllByRole('button').find((b) => b.getAttribute('aria-pressed') !== null && /follows|own length/.test(b.getAttribute('data-hint') ?? ''))!
    expect(follows().getAttribute('aria-pressed')).toBe('true')
    rerender(<StepLanes steps={8} loop={{ start: 0, length: 4 }} on={[]} lanes={[lane({ length: 3, onLengthChange })]} />)
    expect(follows().getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(follows())
    expect(onLengthChange).toHaveBeenCalledWith(null, true)
  })

  it('shows one lane at a time on a phone', () => {
    const { getAllByRole } = render(
      <StepLanes steps={8} loop={{ start: 0, length: 8 }} on={[]} device="phone" lanes={[lane(), lane({ id: 'chance', label: 'Chance' })]} />,
    )
    expect(getAllByRole('tab').map((t) => t.textContent)).toEqual(['Velocity', 'Chance'])
    expect(getAllByRole('slider')).toHaveLength(1)
  })

  it('draws a phone lane at the height asked, 150 px unless told', () => {
    const height = (props: { laneHeight?: number }) => {
      const { getByRole, unmount } = render(
        <StepLanes steps={8} loop={{ start: 0, length: 8 }} on={[]} device="phone" lanes={[lane()]} {...props} />,
      )
      const value = (getByRole('slider').closest('div[style*="height"]') as HTMLElement).style.height
      unmount()
      return value
    }
    expect(height({})).toBe('150px')
    expect(height({ laneHeight: 72 })).toBe('72px')
  })
})

describe('Multislider loop', () => {
  it('dims the bars outside the loop, wrapping past the last', () => {
    const { container } = render(<Multislider value={[1, 2, 3, 4, 5, 6]} loop={{ start: 4, length: 3 }} />)
    const outside = [...container.querySelectorAll('[data-slot="multislider-bar"]')].map((b) => b.hasAttribute('data-outside'))
    expect(outside).toEqual([false, true, true, true, false, false])
  })
})

describe('ModulePanel screen beside the groups', () => {
  const screen = { label: 'Orbit', state: 'neutral' as const, stateLabel: 'Stopped', range: { min: 0, max: 1 }, layers: [] }
  it('draws the screen as a column left of the groups, shown even at Compact', () => {
    const { container } = render(
      <ModulePanel name="Step Sequencer" drawerHeight={240} screen={screen} screenSide="left" screenWidth="square" groups={[{ id: 'g', title: 'Play', controls: [] }]} />,
    )
    const column = container.querySelector('[data-slot="module-panel-body"] [data-slot="module-panel-screen"][data-beside]')
    expect(column).not.toBeNull()
  })

  it('a textless screen has no label or readouts', () => {
    const { container } = render(<ModuleScreen {...screen} textless readouts={[{ label: '', value: '1/16' }]} />)
    expect(container.querySelector('[data-slot="module-screen-header"]')).toBeNull()
    expect(container.querySelector('[data-slot="module-screen-readouts"]')).toBeNull()
  })
})

describe('StepLanes for a grid: anchored loop, no lane lengths, toggle rows', () => {
  it('sets the length from step 1 on a press, keeps no length column, and flips a toggle cell', () => {
    const onLoopChange = vi.fn()
    const onChord = vi.fn()
    const { container, getByLabelText, queryByText } = render(
      <StepLanes steps={16} loop={{ start: 0, length: 16 }} anchored lengths={false} loopLabel="Length" onLoopChange={onLoopChange}
        on={Array.from({ length: 16 }, () => true)} lanes={[lane({ values: Array.from({ length: 16 }, () => 100) })]}
        toggles={[{ id: 'chord', label: 'Chord', values: Array.from({ length: 16 }, (_, i) => i === 2), onChange: onChord }]} />,
    )
    const ruler = container.querySelector('[data-slot="step-lanes-ruler"]') as HTMLElement
    ruler.getBoundingClientRect = () => ({ left: 0, width: 160, top: 0, height: 26, right: 160, bottom: 26, x: 0, y: 0, toJSON: () => ({}) })
    fireEvent.pointerDown(ruler, { clientX: 45, pointerId: 1 })
    expect(onLoopChange).toHaveBeenCalledWith({ start: 0, length: 5 })
    expect(queryByText('Steps')).toBeNull()
    expect(getByLabelText('Step 3 Chord on').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(getByLabelText('Step 4 Chord off'))
    expect(onChord).toHaveBeenCalledWith(3, true)
  })
})

describe('Keys: kept and playing marks', () => {
  it('outlines a kept key dashed and fills the one playing', () => {
    const { container } = render(<Keys range={13} octave={3} latched={[60]} playing={[64]} />)
    const key = (note: number) => container.querySelector(`[data-note="${note}"]`) as HTMLElement
    expect(key(60).style.outline).toContain('dashed')
    expect(key(64).querySelector('[data-slot="keys-playing"]')).toBeTruthy()
    expect(key(62).querySelector('[data-slot="keys-playing"]')).toBeNull()
  })
})

describe('ModulePad', () => {
  it('flips its Off / On value and locks while driven', () => {
    const onValueChange = vi.fn()
    const modes = (patch = {}) => ({
      label: 'Hold', value: 'off', toggle: true, enable: true, big: true, onValueChange,
      options: [{ value: 'off', label: 'Hold · off', text: 'Hold' }, { value: 'on', label: 'Hold · on', text: 'Hold' }], ...patch,
    })
    const { getByRole, rerender } = render(<ModulePad modes={modes()} />)
    fireEvent.click(getByRole('button', { name: 'Hold · off' }))
    expect(onValueChange).toHaveBeenCalledWith('on')
    rerender(<ModulePad modes={modes({ lockedBy: 'tX' })} />)
    expect((getByRole('button', { name: /Hold · off/ }) as HTMLButtonElement).disabled).toBe(true)
  })
})
