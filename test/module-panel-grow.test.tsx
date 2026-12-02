import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import {
  ModulePanel, ModuleRows, moduleRowsGap,
  type ModulePanelControl, type ModulePanelEnvelope, type ModulePanelGroup, type ModulePanelModes, type ModuleRowsTable,
} from '../src/react/module-components'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

const knob = (id: string, kind: ModulePanelControl['kind'] = 'knob'): ModulePanelControl =>
  ({ id, label: id, value: 10, min: 0, max: 100, kind })
const menu = (id: string, extra: Partial<ModulePanelModes> = {}): ModulePanelModes => ({
  id, label: id, value: 'a', menu: true, options: [{ value: 'a', label: `${id} · A` }, { value: 'b', label: `${id} · B` }], ...extra,
})
const envelope = (): ModulePanelEnvelope => ({
  stages: [knob('attack', 'knob'), knob('decay', 'knob'), knob('sustain', 'knob'), knob('release', 'knob')], height: 40, width: 340,
})
const tabs = (extra: Partial<ModulePanelGroup> = {}): ModulePanelGroup => ({
  id: 'patch', title: 'Patch', controls: [], tabs: true, width: 600,
  pages: [
    { title: 'Filter', modes: [menu('type', { row: true }), menu('loop', { row: true })], controls: [knob('cutoff'), knob('resonance')], envelope: envelope() },
    { title: 'Voice', modes: [], controls: [knob('glide', 'knob')], hint: 'Unison 4: about 3 × the CPU per voice.' },
  ],
  ...extra,
})
const panel = (drawerHeight: number, group: ModulePanelGroup, extra: Record<string, unknown> = {}) =>
  render(<ModulePanel name="Synth" kind="instrument" drawerHeight={drawerHeight} groups={[group]} grow {...extra} />).container

describe('ModulePanel grow', () => {
  it('keeps row menus in the controls row and medium knobs medium in the smallest drawer', () => {
    const c = panel(240, tabs())
    expect(c.querySelectorAll('[data-slot="module-panel-row-menu"]')).toHaveLength(2)
    expect(c.querySelector('[data-slot="module-panel-above"]')).toBeNull()
  })

  it('moves row menus to the line above from the Medium drawer up', () => {
    const c = panel(328, tabs())
    expect(c.querySelectorAll('[data-slot="module-panel-row-menu"]')).toHaveLength(0)
    const above = c.querySelector('[data-slot="module-panel-above"]')
    expect(above?.textContent).toContain('type')
    expect(above?.textContent).toContain('loop')
  })

  it('grows the envelope with the drawer: 70 % of the room below Medium, 45 % from Medium up', () => {
    const height = (c: HTMLElement) => parseFloat((c.querySelector('[data-slot="module-envelope-graph"]') as HTMLElement).style.height) - 4
    expect(height(panel(240, tabs()))).toBe(40)
    expect(height(panel(300, tabs()))).toBe(40 + Math.floor(60 * 0.7))
    expect(height(panel(328, tabs()))).toBe(40 + Math.floor(88 * 0.45))
    expect(height(panel(368, tabs()))).toBe(40 + Math.floor(128 * 0.45))
  })

  it('keeps a knob\'s size by its role in every drawer', () => {
    const small = (): ModulePanelGroup => ({ id: 'out', title: '', controls: [knob('gain', 'knob-s'), knob('balance')] })
    const kinds = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('[data-kind]')].map(el => el.dataset.kind)
    expect(kinds(panel(240, small()))).toEqual(['knob-s', 'knob'])
    expect(kinds(panel(368, small()))).toEqual(['knob-s', 'knob'])
  })

  it('shows a titleWhenRoom group\'s title from the Medium drawer up only', () => {
    const titled = (): ModulePanelGroup => ({ id: 'out', title: 'Output', titleWhenRoom: true, controls: [knob('gain', 'knob-s')] })
    const title = (c: HTMLElement) => c.querySelector('[data-slot="module-panel-group-title"]')?.textContent ?? null
    expect(title(panel(240, titled()))).toBeNull()
    expect(title(panel(328, titled()))).toBe('Output')
    // The drawer's height decides, with or without grow.
    expect(title(panel(240, titled(), { grow: false }))).toBeNull()
    expect(title(panel(240, { ...titled(), collapsible: true }))).toContain('Output')
    // No drawer height, no hiding.
    expect(title(render(<ModulePanel name="M" groups={[titled()]} grow />).container)).toBe('Output')
  })

  it('leaves everything as it was without grow', () => {
    const c = panel(368, tabs(), { grow: false })
    expect(c.querySelectorAll('[data-slot="module-panel-row-menu"]')).toHaveLength(2)
    expect(parseFloat((c.querySelector('[data-slot="module-envelope-graph"]') as HTMLElement).style.height) - 4).toBe(40)
  })

  it('shows a page\'s own hint while it is selected', () => {
    const filter = panel(240, tabs())
    expect(filter.querySelector('[data-slot="module-panel-group-hint"]')).toBeNull()
    const voice = panel(240, tabs({ page: 1 }))
    expect(voice.querySelector('[data-slot="module-panel-group-hint"]')?.textContent).toBe('Unison 4: about 3 × the CPU per voice.')
  })
})

describe('ModulePanel spread', () => {
  it('caps the knobs\' share of the width at 112 px a control', () => {
    const group: ModulePanelGroup = { id: 'g', title: 'G', controls: [knob('a', 'knob'), knob('b', 'knob'), knob('c', 'knob')], width: 700 }
    const c = render(<ModulePanel name="M" drawerHeight={240} groups={[group]} spread />).container
    const row = c.querySelector('[data-slot="module-panel-row"]') as HTMLElement
    const knobs = row.lastElementChild as HTMLElement
    expect(knobs.style.maxWidth).toBe('336px')
    expect(row.style.marginTop).toBe('auto')
    expect(row.style.marginBottom).toBe('auto')
  })
})

describe('ModuleRows rowGap', () => {
  const table = (rowGap?: ModuleRowsTable['rowGap']): ModuleRowsTable => ({ columns: [{ caption: 'A' }], rows: [{ label: '1', cells: [{ kind: 'none' }] }], rowGap })
  it('is 2 px by default, a fixed gap, or a range that grows a pixel every 6 px of drawer', () => {
    expect(moduleRowsGap(table())).toBe(2)
    expect(moduleRowsGap(table(5), 100)).toBe(5)
    expect(moduleRowsGap(table([7, 23]), 0)).toBe(7)
    expect(moduleRowsGap(table([7, 23]), 88)).toBe(7 + 14)
    expect(moduleRowsGap(table([7, 23]), 128)).toBe(23)
  })
  it('spaces the rows by it', () => {
    const c = render(<ModuleRows table={table([7, 23])} room={88} />).container
    expect((c.querySelector('[data-slot="module-rows"]') as HTMLElement).style.gap).toBe('21px')
  })
})

describe('ModulePanel columns', () => {
  it('lays its cells in columns by id, left to right, leaving out what nothing shows', () => {
    const group: ModulePanelGroup = {
      id: 'channel', title: 'Channel', controls: [knob('level'), knob('a', 'knob-s'), knob('b', 'knob-s')],
      columns: [['level'], ['missing'], ['a', 'b']],
    }
    const c = panel(240, group)
    const columns = [...c.querySelectorAll<HTMLElement>('[data-slot="module-panel-columns"] > [data-column]')]
    expect(columns).toHaveLength(2)
    expect(columns.map(col => col.querySelectorAll('[data-slot="module-panel-control"]').length)).toEqual([1, 2])
  })
})
