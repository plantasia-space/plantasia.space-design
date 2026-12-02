import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { Param } from '../src/react/arrow'
import {
  ModulePanel, ModuleRows, moduleRowsControls, moduleRowsModes, moduleRowsWidth,
  type ModulePanelControl, type ModulePanelEnvelope, type ModulePanelModes, type ModuleRowsTable,
} from '../src/react/module-components'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

const box = (id: string, label: string, value: number, extra: Partial<ModulePanelControl> = {}): ModulePanelControl =>
  ({ id, label, value, min: 0, max: 100, step: 1, precision: 0, format: (v) => `${v} %`, ...extra })

const onOff = (id: string, value: string, onValueChange?: (v: string) => void): ModulePanelModes => ({
  id, label: 'On', value, enable: true, toggle: true, onValueChange,
  options: [{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }],
})

function table(extra: { onB?: (v: string) => void; onWave?: (v: string) => void; onLevel?: (v: number) => void } = {}): ModuleRowsTable {
  const wave = (id: string, value: string): ModulePanelModes => ({
    id, label: 'Wave', value, menu: true, onValueChange: extra.onWave,
    options: [{ value: 'sine', label: 'Wave · Sine', icon: 'sine' }, { value: 'half', label: 'Wave · Half' }],
  })
  return {
    columns: [{ caption: 'Wave', width: 44, fill: true }, { caption: 'Ratio', width: 44, fill: true }, { caption: 'Level', width: 44, fill: true }],
    rows: [
      { label: 'A', cells: [{ kind: 'menu', modes: wave('aWave', 'sine') }, { kind: 'box', control: box('aRatio', 'Ratio', 1) }, { kind: 'none' }] },
      {
        label: 'B',
        enable: onOff('bOn', 'off', extra.onB),
        cells: [{ kind: 'menu', modes: wave('bWave', 'half') }, { kind: 'box', control: box('bRatio', 'Ratio', 14) }, { kind: 'box', control: box('bLevel', 'Level', 45, { onValueChange: extra.onLevel, tag: 'X' }) }],
      },
    ],
  }
}

describe('ModuleRows', () => {
  it('draws a header of captions, then one row each with its label and cells', () => {
    const { container } = render(<ModuleRows table={table()} />)
    const heads = [...container.querySelectorAll('[role="columnheader"]')].map(h => h.textContent)
    expect(heads).toEqual(['Wave', 'Ratio', 'Level'])
    const rows = container.querySelectorAll('[data-slot="module-rows-row"]')
    expect(rows).toHaveLength(2)
    expect(rows[0].querySelector('[data-slot="module-rows-label"]')?.textContent).toBe('A')
    expect(rows[0].querySelectorAll('[data-slot="module-rows-cell"]')).toHaveLength(3)
    // A has no Level: a dash.
    expect(rows[0].querySelector('[data-kind="none"]')?.textContent).toBe('—')
  })

  it('switches a row with its hexagon, dims it while off and keeps its cells', () => {
    const onB = vi.fn()
    const { container } = render(<ModuleRows table={table({ onB })} />)
    const [a, b] = container.querySelectorAll('[data-slot="module-rows-switch"]') as NodeListOf<HTMLButtonElement>
    // A is always on: a mark, no button, no stop for the keys.
    expect(a.getAttribute('aria-pressed')).toBeNull()
    expect(a.tagName).toBe('SPAN')
    expect(container.querySelectorAll('[role="rowheader"]')).toHaveLength(2)
    fireEvent.click(a)
    expect(b.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(b)
    expect(onB).toHaveBeenCalledWith('on')
    const rowB = container.querySelectorAll('[data-slot="module-rows-row"]')[1]
    expect(rowB.getAttribute('data-off')).toBe('true')
    const cells = rowB.querySelectorAll<HTMLElement>('[data-slot="module-rows-cell"]')
    expect([...cells].every(c => c.style.opacity === '0.4')).toBe(true)
    expect(rowB.textContent).toContain('45 %')
  })

  it('draws a fill column\'s boxes at the column width, whatever the value\'s length', () => {
    const { container } = render(<ModuleRows table={table()} />)
    const displays = [...container.querySelectorAll<HTMLElement>('[data-slot="param-display"]')]
    expect(displays.length).toBe(3)
    expect(displays.every(d => d.style.width === '44px')).toBe(true)
  })

  it('shows the axis letter on a driven cell and lets the host overlay any control', () => {
    const { container } = render(<ModuleRows table={table()} controlOverlay={(c) => (c.id === 'bRatio' ? <span data-testid="badge" /> : null)} />)
    expect(container.querySelector('[data-slot="module-panel-tag"]')?.textContent).toBe('X')
    expect(container.querySelectorAll('[data-testid="badge"]')).toHaveLength(1)
  })

  it('hands a row switch and a menu cell to the switch overlay', () => {
    const seen: string[] = []
    render(<ModuleRows table={table()} switchOverlay={(t) => { if (t.kind === 'modes') seen.push(t.modes.id ?? ''); return null }} />)
    expect(seen.sort()).toEqual(['aWave', 'bOn', 'bWave'])
  })

  it('locks the switches and cells behind the gate', () => {
    const onB = vi.fn()
    const { container } = render(<ModuleRows table={table({ onB })} readOnly />)
    fireEvent.click(container.querySelectorAll('[data-slot="module-rows-switch"]')[1])
    expect(onB).not.toHaveBeenCalled()
    expect((container.querySelector('[data-slot="module-rows-menu"]') as HTMLButtonElement).disabled).toBe(true)
  })

  it('steps a cycle cell to the next option that can be picked, round the list', () => {
    const onValueChange = vi.fn()
    const modes: ModulePanelModes = {
      id: 'w', label: 'Wave', value: 'a', onValueChange,
      options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B', disabled: true }, { value: 'c', label: 'C' }],
    }
    const { container } = render(<ModuleRows table={{ columns: [{ caption: 'Wave' }], rows: [{ label: 'X', cells: [{ kind: 'cycle', modes }] }] }} />)
    fireEvent.click(container.querySelector('[data-slot="module-rows-cycle"]')!)
    expect(onValueChange).toHaveBeenCalledWith('c')
  })

  it('lists its controls and choices, and measures its width', () => {
    const t = table()
    expect(moduleRowsControls(t).map(c => c.id)).toEqual(['aRatio', 'bRatio', 'bLevel'])
    expect(moduleRowsModes(t).map(m => m.id)).toEqual(['aWave', 'bOn', 'bWave'])
    // switch 22 + gap 6 + label 14, then three 44 px columns each after a 6 px gap
    expect(moduleRowsWidth(t)).toBe(42 + 3 * 50)
  })
})

describe('Param · width', () => {
  it('fixes its box at the width given, the number centred', () => {
    const { container } = render(<Param value={3} min={0} max={16} step={1} precision={0} width={44} />)
    const display = container.querySelector<HTMLElement>('[data-slot="param-display"]')!
    expect(display.style.width).toBe('44px')
    expect(display.style.textAlign).toBe('center')
  })
})

describe('ModulePanel · table and page envelopes', () => {
  const stage = (id: string, value: number, max = 5000): ModulePanelControl => ({ id, label: id, value, min: 1, max, log: true })
  const env = (pre: string): ModulePanelEnvelope => ({
    stages: [stage(`${pre}a`, 5), stage(`${pre}d`, 300), { id: `${pre}s`, label: 's', value: 100, min: 0, max: 100 }, stage(`${pre}r`, 200, 10000)],
    place: 'side', cells: 'stacked', width: 160, height: 80,
  })

  it('draws a group\'s table under its choices', () => {
    const { container } = render(<ModulePanel name="FM synth" groups={[{ id: 'ops', title: 'Operators', controls: [], table: table() }]} />)
    const group = container.querySelector('[data-slot="module-panel-group"]')!
    expect(group.querySelector('[data-slot="module-rows"]')).not.toBeNull()
  })

  it('shows the selected page\'s own envelope, beside its knobs', () => {
    const pages = [
      { title: 'Amp', controls: [box('velocity', 'Velocity', 100, { kind: 'knob' })], envelope: env('amp') },
      { title: 'Timbre', controls: [box('velTimbre', 'Vel → Timbre', 0, { kind: 'knob' })], envelope: env('t') },
    ]
    const { container, rerender } = render(<ModulePanel name="FM synth" groups={[{ id: 'env', title: 'Envelopes', controls: [], tabs: true, pages, page: 0 }]} />)
    const cells = () => [...container.querySelectorAll('[data-slot="module-envelope-cell"]')].map(c => c.textContent)
    expect(cells().join(' ')).toContain('ampa')
    rerender(<ModulePanel name="FM synth" groups={[{ id: 'env', title: 'Envelopes', controls: [], tabs: true, pages, page: 1 }]} />)
    expect(cells().join(' ')).toContain('ta')
    expect(container.querySelector('[data-slot="module-envelope"]')?.getAttribute('data-cells')).toBe('stacked')
  })

  it('keeps every axis letter of a folded group, its table and its pages\' envelopes included', () => {
    const t = table()
    const pages = [{ title: 'Amp', controls: [], envelope: { ...env('amp'), stages: [{ ...stage('ampa', 5), tag: 'Y' }, stage('ampd', 300), { id: 'amps', label: 's', value: 100, min: 0, max: 100 }, stage('ampr', 200)] as ModulePanelEnvelope['stages'] } }, { title: 'Timbre', controls: [] }]
    const { container } = render(
      <ModulePanel name="FM synth" groups={[
        { id: 'ops', title: 'Operators', controls: [], table: t, collapsible: true },
        { id: 'env', title: 'Envelopes', controls: [], tabs: true, pages, collapsible: true },
      ]} />,
    )
    const tags = [...container.querySelectorAll('[data-slot="module-panel-group-tag"]')].map(t => t.textContent)
    expect(tags).toEqual(['X', 'Y'])
  })
})

describe('ModuleRows · a matrix', () => {
  const amount = (id: string, label: string, value: number, extra: Partial<ModulePanelControl> = {}): ModulePanelControl =>
    ({ id, label, value, min: -100, max: 100, step: 1, precision: 0, defaultValue: 0, ...extra })
  const matrix = (extra: { onPitch?: (v: number) => void; onCommit?: (v: number) => void } = {}): ModuleRowsTable => ({
    labelWidth: 50,
    rowHeight: 26,
    columns: [{ caption: 'Env', width: 40, icon: 'env' }, { caption: 'LFO', width: 40, icon: <svg data-testid="drawn" /> }, { caption: 'Rand', width: 40 }],
    rows: [
      { label: 'Pitch', cells: [{ kind: 'amount', control: amount('m_env_pitch', 'Env', 0) }, { kind: 'amount', control: amount('m_lfo_pitch', 'LFO', 40, { onValueChange: extra.onPitch, onValueCommit: extra.onCommit }) }, { kind: 'none' }] },
      { label: 'Cutoff', fill: 0.5, cells: [{ kind: 'amount', control: amount('m_env_cutoff', 'Env', -35) }, { kind: 'amount', control: amount('m_lfo_cutoff', 'LFO', 16.7, { step: 0.1, precision: 1, defaultValue: 16.7 }) }, { kind: 'none' }] },
    ],
  })
  const cells = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('[data-slot="module-rows-amount"]')]

  it('draws a dot at 0, and elsewhere the value over an arrow pointing the way it goes', () => {
    const { container } = render(<ModuleRows table={matrix()} />)
    const [zero, plus, minus, tenth] = cells(container)
    expect(zero.querySelector('[data-slot="module-rows-amount-dot"]')).not.toBeNull()
    expect(zero.querySelector('[data-slot="module-rows-amount-arrow"]')).toBeNull()
    expect(plus.textContent).toBe('40')
    expect(minus.textContent).toBe('−35')
    expect(tenth.textContent).toBe('16.7')
    // The arrow's tip: right of the middle (20.5) for a positive amount, left for a negative one.
    const tip = (cell: HTMLElement) => Number(/L([\d.]+) /.exec(cell.querySelectorAll('path')[2].getAttribute('d') ?? '')?.[1])
    expect(tip(plus)).toBeGreaterThan(20.5)
    expect(tip(minus)).toBeLessThan(20.5)
  })

  it('is dragged left or right, and returns to its default on a double-click', () => {
    const onPitch = vi.fn()
    const onCommit = vi.fn()
    const { container } = render(<ModuleRows table={matrix({ onPitch, onCommit })} />)
    const cell = cells(container)[1]
    fireEvent.pointerDown(cell, { button: 0, clientX: 100, clientY: 10, pointerId: 1 })
    fireEvent.pointerMove(cell, { clientX: 120, clientY: 90, pointerId: 1 })
    expect(onPitch).toHaveBeenLastCalledWith(60)
    fireEvent.pointerUp(cell, { pointerId: 1 })
    expect(onCommit).toHaveBeenLastCalledWith(60)
    fireEvent.doubleClick(cell)
    expect(onPitch).toHaveBeenLastCalledWith(0)
  })

  it('puts a glyph over a column\'s caption and keeps the captions on one line', () => {
    const { container, getByTestId } = render(<ModuleRows table={matrix()} />)
    expect(container.querySelectorAll('[data-slot="module-rows-head-icon"]')).toHaveLength(2)
    expect(getByTestId('drawn')).toBeTruthy()
    expect(container.querySelector('[data-slot="module-rows-head"]')!.className).toContain('h-[30px]')
  })

  it('fills a row\'s label as far as its own control stands, and leaves a row without one plain', () => {
    const { container } = render(<ModuleRows table={matrix()} />)
    const [pitch, cutoff] = [...container.querySelectorAll<HTMLElement>('[data-slot="module-rows-label"]')]
    expect(pitch.dataset.fill).toBeUndefined()
    expect(cutoff.dataset.fill).toBe('50')
    expect(cutoff.style.background).toContain('50.0%')
  })

  it('shows the selected tab\'s own table and folds from an arrow before the tabs', () => {
    const onOpenChange = vi.fn()
    const other: ModuleRowsTable = { ...matrix(), rows: [{ label: 'Level', cells: [{ kind: 'amount', control: amount('m_env_level', 'Env', 10, { tag: 'Y' }) }, { kind: 'none' }, { kind: 'none' }] }] }
    const group = (page: number, open: boolean) => ({
      title: 'Matrix', collapsible: true, open, onOpenChange, tabs: true, page, controls: [],
      pages: [{ title: 'Modulation', controls: [], table: matrix() }, { title: 'MIDI', controls: [], table: other }],
    })
    const { container, rerender } = render(<ModulePanel name="Synth" groups={[group(0, true)]} />)
    expect([...container.querySelectorAll('[data-slot="module-rows-label"]')].map(e => e.textContent)).toEqual(['Pitch', 'Cutoff'])
    rerender(<ModulePanel name="Synth" groups={[group(1, true)]} />)
    expect([...container.querySelectorAll('[data-slot="module-rows-label"]')].map(e => e.textContent)).toEqual(['Level'])
    fireEvent.click(container.querySelector('[data-slot="module-panel-group-fold"]')!)
    expect(onOpenChange).toHaveBeenCalledWith(false)
    // Folded, an axis letter on a tab that is not selected still shows.
    rerender(<ModulePanel name="Synth" groups={[group(0, false)]} />)
    expect([...container.querySelectorAll('[data-slot="module-panel-group-tag"]')].map(e => e.textContent)).toEqual(['Y'])
  })
})
