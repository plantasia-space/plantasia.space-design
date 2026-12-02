import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render } from '@testing-library/react'
import { ICON_NAMES } from '../src/react/icons/manifest.generated'
import { ModuleChain, ModuleChainAdd, ModuleEnvelope, ModuleGlyph, ModulePanel, isModuleGlyph, type ModulePanelControl, type ModulePanelEnvelope, type ModulePanelGroup, type ModulePanelSwitch } from '../src/react/module-components'

if (!('ResizeObserver' in globalThis)) {
  // The knobs measure their box; jsdom does no layout, so an inert observer is enough.
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

function groups(onMode = vi.fn()): ModulePanelGroup[] {
  return [
    {
      id: 'distortion',
      title: 'Distortion',
      modes: {
        label: 'Mode',
        value: 'clip',
        options: [
          { value: 'fold', label: 'Fold', icon: 'fold' },
          { value: 'clip', label: 'Clip', icon: 'clip' },
          { value: 'wrap', label: 'Wrap' },
        ],
        onValueChange: onMode,
      },
      controls: [
        { id: 'drive', label: 'Drive', value: 0, min: 0, max: 48, step: 0.01, precision: 1 },
      ],
    },
    {
      id: 'output',
      title: 'Output',
      controls: [
        { id: 'mix', label: 'Dry/wet', value: 100, min: 0, max: 100, step: 0.01, precision: 0 },
        { id: 'trim', label: 'Trim', value: 0, min: -24, max: 12, step: 0.01, precision: 1 },
      ],
    },
  ]
}

describe('ModulePanel', () => {
  it('renders the header, every group and one knob per control', () => {
    const { container, getByText, getByRole } = render(<ModulePanel name="Bitcrusher" stage="2 of 3" groups={groups()} />)
    expect(getByText('Bitcrusher')).toBeTruthy()
    expect(getByText('2 of 3')).toBeTruthy()
    expect(getByRole('group', { name: 'Distortion' })).toBeTruthy()
    expect(getByRole('group', { name: 'Output' })).toBeTruthy()
    expect(container.querySelectorAll('[data-slot="module-panel-group"]')).toHaveLength(2)
    expect(getByText('Dry/wet')).toBeTruthy()
  })

  it('picks a mode through its icon buttons, and ignores the one already selected', () => {
    const onMode = vi.fn()
    const { getByRole } = render(<ModulePanel name="Bitcrusher" groups={groups(onMode)} />)
    expect(getByRole('radio', { name: 'Clip' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(getByRole('radio', { name: 'Clip' }))
    expect(onMode).not.toHaveBeenCalled()
    fireEvent.click(getByRole('radio', { name: 'Fold' }))
    expect(onMode).toHaveBeenCalledWith('fold')
  })

  it('draws a glyph for a known icon name and the label otherwise', () => {
    const { getByRole } = render(<ModulePanel name="Bitcrusher" groups={groups()} />)
    expect(getByRole('radio', { name: 'Fold' }).querySelector('[data-slot="module-glyph"]')).toBeTruthy()
    expect(getByRole('radio', { name: 'Wrap' }).textContent).toBe('Wrap')
  })

  it('shows power only when given, reports the press, and dims the controls when off', () => {
    const { container, rerender, getByRole } = render(<ModulePanel name="Bitcrusher" groups={groups()} />)
    expect(container.querySelector('[data-slot="module-panel-power"]')).toBeNull()
    const onToggle = vi.fn()
    rerender(<ModulePanel name="Bitcrusher" groups={groups()} power={{ on: false, onToggle }} />)
    fireEvent.click(getByRole('button', { name: 'Power' }))
    expect(onToggle).toHaveBeenCalledTimes(1)
    const controls = container.querySelector<HTMLElement>('[data-slot="module-panel-groups"]')!
    expect(controls.style.opacity).toBe('0.45')
  })

  it('leaves power inert without a handler', () => {
    const { getByRole } = render(<ModulePanel name="Bitcrusher" groups={groups()} power={{ on: true }} />)
    expect((getByRole('button', { name: 'Power' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('makes the modes inert behind a gate', () => {
    const onMode = vi.fn()
    const { getByRole } = render(<ModulePanel name="Bitcrusher" groups={groups(onMode)} locked />)
    fireEvent.click(getByRole('radio', { name: 'Fold' }))
    expect(onMode).not.toHaveBeenCalled()
  })

  it('gates the screen with the panel, whatever the screen props say', () => {
    const { container } = render(
      <ModulePanel name="Bitcrusher" locked groups={groups()} screen={{ locked: false, label: 'Output' }} />,
    )
    expect(container.querySelector('[data-slot="module-screen"]')!.getAttribute('data-locked')).toBe('true')
  })

  it('keeps the groups in one row, at least 240 px wide, and renders a screen when given one', () => {
    const { container } = render(
      <ModulePanel name="Bitcrusher" groups={groups()} screen={{ label: 'Output', stateLabel: 'Neutral' }} />,
    )
    const panel = container.querySelector<HTMLElement>('[data-slot="module-panel"]')!
    expect(panel.style.minWidth).toBe('240px')
    expect(panel.style.height).toBe('')
    expect(container.querySelector('[data-slot="module-screen"]')).toBeTruthy()
    expect(container.querySelector('[data-slot="module-panel-groups"]')!.className).not.toContain('flex-col')
  })

  describe('in a drawer', () => {
    // jsdom lays nothing out: a 39 px header, and 50 px for each row of a control tile (title, modes, controls).
    const layout = () =>
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        const height = this.dataset.slot === 'module-panel-header' ? 39 : this.parentElement?.hasAttribute('data-mp-tile') ? 50 : 0
        return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: height, width: 0, height, toJSON: () => ({}) } as DOMRect
      })
    const screen = { label: 'Output', stateLabel: 'Neutral' }

    it('takes the drawer height, and hides the screen when less than 40 px of plot is left', () => {
      const spy = layout()
      // 240 − 39 header − 150 controls − 43 screen chrome = 8: no room for a plot.
      const { container } = render(<ModulePanel name="Bitcrusher" drawerHeight={240} groups={groups()} screen={screen} />)
      const panel = container.querySelector<HTMLElement>('[data-slot="module-panel"]')!
      expect(panel.style.height).toBe('240px')
      expect(panel.getAttribute('data-drawer-height')).toBe('240')
      expect(container.querySelector('[data-slot="module-screen"]')).toBeNull()
      // The controls fill what the screen leaves.
      expect(container.querySelector('[data-slot="module-panel-groups"]')!.className).toContain('flex-[1_1_auto]')
      spy.mockRestore()
    })

    it("reads a group's reading in its title row only while the screen is hidden", () => {
      const spy = layout()
      const withReading = (): ModulePanelGroup[] => groups().map((group, i) => (i === 0 ? { ...group, reading: { value: 6, max: 40, text: '6.0 dB', label: 'Gain reduction' } } : group))
      const { container, rerender } = render(<ModulePanel name="Compressor" drawerHeight={240} groups={withReading()} screen={screen} />)
      const meter = container.querySelector<HTMLElement>('[data-slot="module-panel-group-reading"]')!
      expect(meter.getAttribute('aria-valuetext')).toBe('6.0 dB')
      expect(meter.getAttribute('aria-label')).toBe('Gain reduction')
      // With room for the screen, the screen says it: no reading in the title.
      rerender(<ModulePanel name="Compressor" drawerHeight={400} groups={withReading()} screen={screen} />)
      expect(container.querySelector('[data-slot="module-panel-group-reading"]')).toBeNull()
      spy.mockRestore()
    })

    it('gives the screen what is left, at most a 116 px plot', () => {
      const spy = layout()
      // 400 − 39 − 150 − 43 = 168, clamped to 116.
      const { container } = render(<ModulePanel name="Bitcrusher" drawerHeight={400} groups={groups()} screen={screen} />)
      const plot = container.querySelector<HTMLElement>('[data-slot="module-screen-plot"]')!
      expect(plot.style.height).toBe('116px')
      spy.mockRestore()
    })

    it('measures again when the controls change, not when overlays do', async () => {
      const spy = layout()
      const assign = () => <span>assign</span>
      const panel = (props: Partial<React.ComponentProps<typeof ModulePanel>>) => (
        <ModulePanel name="Bitcrusher" drawerHeight={400} groups={groups()} screen={screen} {...props} />
      )
      const { rerender } = render(panel({}))
      const measures = () => spy.mock.calls.length
      // Mutation records arrive in a microtask: flush them inside act.
      const settle = (ui: React.ReactElement) => act(async () => { rerender(ui) })
      await settle(panel({}))

      let before = measures()
      await settle(panel({ controlOverlay: assign }))
      await settle(panel({ controlOverlay: () => <b>picked</b> }))
      await settle(panel({}))
      expect(measures()).toBe(before)

      await settle(panel({ groups: groups().slice(1) }))
      expect(measures()).toBeGreaterThan(before)
      spy.mockRestore()
    })
  })

  it('draws its own controls in place of the groups', () => {
    const { container, getByText } = render(
      <ModulePanel name="Macros">
        <div data-mp-tile="">own controls</div>
      </ModulePanel>,
    )
    expect(getByText('own controls').closest('[data-slot="module-panel-groups"]')).toBeTruthy()
    expect(container.querySelector('[data-slot="module-panel-group"]')).toBeNull()
  })

  it('draws the host overlay over the controls it asks for', () => {
    const onPick = vi.fn()
    const { container, getAllByRole } = render(
      <ModulePanel
        name="Bitcrusher"
        groups={groups()}
        controlOverlay={(control) => <button type="button" onClick={() => onPick(control.id)}>assign</button>}
      />,
    )
    const overlays = container.querySelectorAll('[data-slot="module-panel-overlay"]')
    expect(overlays.length).toBe(container.querySelectorAll('[data-slot="module-panel-control"]').length)
    fireEvent.click(getAllByRole('button', { name: 'assign' })[0])
    expect(onPick).toHaveBeenCalledTimes(1)
  })

  it('draws each control with its kind: stepped knob, number box, small knob, sliders', () => {
    const { container } = render(
      <ModulePanel
        name="Bitcrusher"
        groups={[
          {
            id: 'crush',
            title: 'Crush',
            stack: true,
            controls: [
              { id: 'bits', kind: 'stepped', label: 'Resolution', value: 24, min: 1, max: 24, step: 1 },
              { id: 'down', kind: 'box', label: 'Downsampling', value: 1, min: 1, max: 100, step: 1, format: (v) => `${v}×` },
            ],
          },
          {
            id: 'output',
            title: 'Output',
            stack: true,
            controls: [
              { id: 'mix', kind: 'knob-s', label: 'Dry/wet', value: 100, min: 0, max: 100, step: 1 },
              { id: 'level', kind: 'slider', label: 'Level', value: 0.5, min: 0, max: 1 },
              { id: 'pan', kind: 'vslider', label: 'Pan', value: 0.5, min: 0, max: 1 },
            ],
          },
        ]}
      />,
    )
    const kinds = [...container.querySelectorAll('[data-slot="module-panel-control"]')].map(el => el.getAttribute('data-kind'))
    expect(kinds).toEqual(['stepped', 'box', 'knob-s', 'slider', 'vslider'])
    const box = container.querySelector('[data-kind="box"]')!
    // The number box is the value: a chip, and no ghost readout under it.
    expect(box.querySelectorAll('[data-slot="param-display"]')).toHaveLength(1)
    expect(box.querySelector('[data-slot="param-display"]')!.getAttribute('data-variant')).toBe('chip')
    expect(container.querySelector('[data-stack]')).toBeTruthy()
  })
})

it('reads a log control at its floor as a number, not as off', () => {
  const { getByText, queryByText } = render(
    <ModulePanel
      name="Bitcrusher"
      groups={[{ id: 'crush', title: 'Crush', controls: [{ id: 'down', label: 'Downsampling', value: 1, min: 1, max: 100, step: 1, log: true, format: (v) => `${v}×` }] }]}
    />,
  )
  expect(getByText('1×')).toBeTruthy()
  expect(queryByText('-∞')).toBeNull()
})

describe('ModuleGlyph', () => {
  it('knows the mode and kind glyphs, and nothing else', () => {
    expect(isModuleGlyph('fold')).toBe(true)
    expect(isModuleGlyph('slope12')).toBe(true)
    expect(isModuleGlyph('slope24')).toBe(true)
    expect(isModuleGlyph('audio-effect')).toBe(true)
    expect(isModuleGlyph('toString')).toBe(false)
    expect(isModuleGlyph(3)).toBe(false)
    // Drawn from the shared icon set, at the glyph's size.
    const { container } = render(<ModuleGlyph name="wrap" />)
    const glyph = container.querySelector<HTMLElement>('[data-slot="module-glyph"]')!
    expect(glyph.dataset.icon).toBe('module-wrap')
    expect(glyph.style.width).toBe('18px')
  })
})

describe('ModuleChain', () => {
  it('reports its sideways scrollbar\'s height: what its box takes beyond the inside', () => {
    const onScrollbarHeight = vi.fn()
    const offset = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(262)
    const client = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(256)
    const had = globalThis.ResizeObserver
    globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
    render(<ModuleChain onScrollbarHeight={onScrollbarHeight}><div>A</div></ModuleChain>)
    globalThis.ResizeObserver = had
    offset.mockRestore()
    client.mockRestore()
    expect(onScrollbarHeight).toHaveBeenCalledWith(6)
  })

  it('lists the stages in order between its in and out captions', () => {
    const { getAllByRole, getByText } = render(
      <ModuleChain inLabel="in" outLabel="out">
        <span key="a">A</span>
        <span key="b">B</span>
      </ModuleChain>,
    )
    expect(getAllByRole('listitem').map((item) => item.textContent)).toEqual(['A', 'B'])
    // The list owns only its stages.
    const list = getAllByRole('list')[0]
    expect([...list.children].every((child) => child.getAttribute('role') === 'listitem')).toBe(true)
    expect(getByText('in')).toBeTruthy()
    expect(getByText('out')).toBeTruthy()
  })

  it('names the list itself', () => {
    const { getByRole } = render(<ModuleChain aria-label="Dimension I"><span key="a">A</span></ModuleChain>)
    expect(getByRole('list', { name: 'Dimension I' })).toBeTruthy()
  })

  it('adds through a plain button that says why when it cannot', () => {
    const onClick = vi.fn()
    const { getByRole, rerender } = render(<ModuleChainAdd label="Add module" onClick={onClick} />)
    fireEvent.click(getByRole('button', { name: 'Add module' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(<ModuleChainAdd label="All three slots filled" disabled onClick={onClick} />)
    expect((getByRole('button', { name: 'All three slots filled' }) as HTMLButtonElement).disabled).toBe(true)
  })
})

function filterGroups(onSlope = vi.fn(), onCharacter = vi.fn()): ModulePanelGroup[] {
  return [
    {
      id: 'filter',
      title: 'Filter',
      modes: [
        {
          label: 'Slope',
          value: '24',
          structural: true,
          toggle: true,
          options: [
            { value: '12', label: 'Slope 12 dB/oct', icon: 'slope12', text: '12' },
            { value: '24', label: 'Slope 24 dB/oct', icon: 'slope24', text: '24' },
          ],
          onValueChange: onSlope,
        },
        {
          label: 'Character',
          value: 'clean',
          structural: true,
          toggle: true,
          options: [{ value: 'clean', label: 'Character · Clean', text: 'Clean' }, { value: 'analog', label: 'Character · Analog', text: 'Analog' }],
          onValueChange: onCharacter,
        },
      ],
      hero: {
        id: 'position', label: 'Position', value: -0.5, min: -1, max: 1, step: 0.01,
        origin: 'center', sweep: 300, detent: 0.03, side: 'Low-pass', tag: 'x', mappedRange: [-1, 0],
      },
      controls: [{ id: 'resonance', label: 'Resonance', value: 0, min: 0, max: 1, step: 0.01 }],
    },
  ]
}

describe('ModulePanel · hero and structural modes', () => {
  it('draws the hero first, with its side word and driving axis on the caption line', () => {
    const { container, getByText } = render(<ModulePanel name="Filters" groups={filterGroups()} />)
    const cells = container.querySelectorAll('[data-slot="module-panel-control"]')
    expect(cells).toHaveLength(2)
    expect(cells[0].getAttribute('data-hero')).toBe('true')
    expect(cells[0].querySelector('[data-slot="knob"]')?.getAttribute('aria-label')).toBe('Position')
    expect(getByText('Low-pass')).toBeTruthy()
    expect(container.querySelector('[data-slot="module-panel-tag"]')?.textContent).toBe('x')
  })

  it('shows one button per toggle set and flips it to the other option', () => {
    const onSlope = vi.fn()
    const onCharacter = vi.fn()
    const { getByRole, getByText } = render(<ModulePanel name="Filters" groups={filterGroups(onSlope, onCharacter)} />)
    // Slope shows its curve and its number; Character its name.
    const slope = getByRole('button', { name: 'Slope 24 dB/oct · switch to 12' })
    expect(slope.querySelector('[data-slot="module-glyph"]')).toBeTruthy()
    // Every face is laid out so the button keeps its width; only the current one shows.
    expect(slope.querySelector(':scope > span > span:not(.invisible)')!.textContent).toBe('24')
    expect(getByText('Clean')).toBeTruthy()
    fireEvent.click(getByRole('button', { name: 'Slope 24 dB/oct · switch to 12' }))
    expect(onSlope).toHaveBeenCalledWith('12')
    fireEvent.click(getByRole('button', { name: 'Character · Clean · switch to Analog' }))
    expect(onCharacter).toHaveBeenCalledWith('analog')
  })

  it('dims a toggle whose next option can\'t be picked, with that option\'s note, and not the other way', () => {
    const onRing = vi.fn()
    const ring = (value: string) => [{
      id: 'ring', title: 'Ring', controls: [],
      modes: {
        id: 'ring', label: 'Ring', value, toggle: true, enable: true, onValueChange: onRing,
        options: [
          { value: 'off', text: 'Ring', label: 'Ring · off' },
          { value: 'on', text: 'Ring', label: 'Ring · on', disabled: true, disabledNote: 'Only Triangle rings' },
        ],
      },
    }] as unknown as ModulePanelGroup[]
    const { getByRole, rerender } = render(<ModulePanel name="8-bit synth" groups={ring('off')} />)
    const off = getByRole('button', { name: 'Ring · off · Only Triangle rings' }) as HTMLButtonElement
    expect(off.disabled).toBe(true)
    fireEvent.click(off)
    expect(onRing).not.toHaveBeenCalled()
    // Already on: it can still be switched off.
    rerender(<ModulePanel name="8-bit synth" groups={ring('on')} />)
    fireEvent.click(getByRole('button', { name: 'Ring · on · switch to Ring' }))
    expect(onRing).toHaveBeenCalledWith('off')
  })

  it('locks structural sets while a voice plays, and only those', () => {
    const onSlope = vi.fn()
    const { container, getByRole } = render(<ModulePanel name="Filters" playing groups={filterGroups(onSlope)} />)
    const slope = getByRole('button', { name: 'Slope 24 dB/oct · switch to 12' }) as HTMLButtonElement
    expect(slope.disabled).toBe(true)
    fireEvent.click(slope)
    expect(onSlope).not.toHaveBeenCalled()
    expect(container.querySelector('[data-slot="module-panel-lock"]')).toBeTruthy()
    expect(getByRole('slider', { name: 'Position' }).getAttribute('aria-disabled')).toBeNull()
  })

  it('puts the label above the knob and the value below it', () => {
    const { container } = render(<ModulePanel name="Filters" groups={filterGroups()} />)
    const cell = container.querySelector('[data-slot="module-panel-control"]:not([data-hero])')!
    const kids = [...cell.children]
    expect(kids[0].textContent).toContain('Resonance')
    expect(kids[1].getAttribute('data-slot')).toBe('knob')
    expect(kids.indexOf(cell.querySelector('[data-slot="knob"]')!)).toBeLessThan(kids.length - 1)
  })

  it('locks a single control on its own', () => {
    const g = filterGroups()
    const locked = [{ ...g[0], hero: { ...g[0].hero!, locked: true } }]
    const { getByRole } = render(<ModulePanel name="Filters" groups={locked} />)
    expect(getByRole('slider', { name: 'Position' }).getAttribute('aria-disabled')).toBe('true')
    expect(getByRole('slider', { name: 'Resonance' }).getAttribute('aria-disabled')).toBeNull()
  })
})

describe('ModulePanel · rows and pages picked elsewhere', () => {
  const knob = (id: string) => ({ id, kind: 'knob' as const, label: id, value: 0, min: 0, max: 1 })
  it('lays a group\'s controls in rows, the same size in any drawer', () => {
    const kit: ModulePanelGroup[] = [{ id: 'kit', title: 'Kit', rows: 2, controls: ['a', 'b', 'c', 'd'].map(knob) }]
    const { container, rerender } = render(<ModulePanel name="Kit" groups={kit} />)
    const grid = container.querySelector('[data-slot="module-panel-group"] .grid') as HTMLElement
    expect(grid.style.gridTemplateColumns).toContain('repeat(2,')
    expect(container.querySelectorAll('[data-kind="knob"]')).toHaveLength(4)
    rerender(<ModulePanel name="Kit" groups={kit} drawerHeight={240} />)
    expect(container.querySelectorAll('[data-kind="knob"]')).toHaveLength(4)
  })

  it('lays a group\'s controls in the columns it gives, filled row by row', () => {
    const axes: ModulePanelGroup[] = [{ id: 'axes', title: 'World', cols: 6, controls: ['1x', '1y', '1z', '3x', '3y', '3z', '2x', '2y', '2z'].map(knob) }]
    const { container } = render(<ModulePanel name="Body axes" groups={axes} />)
    const grid = container.querySelector('[data-slot="module-panel-group"] .grid') as HTMLElement
    expect(grid.style.gridTemplateColumns).toContain('repeat(6,')
    expect(container.querySelectorAll('[data-kind="knob"]')).toHaveLength(9)
  })

  const kitPads = (onPageChange = vi.fn()): ModulePanelGroup[] => {
    const TYPES = [{ value: 'kick', label: 'Type · Kick', name: 'Kick', text: 'Kick' }, { value: 'snare', label: 'Type · Snare', name: 'Snare', text: 'Snare' }]
    return [{
      id: 'pad', title: 'Pad', controls: [], strip: 'none', page: 1, onPageChange,
      pages: [1, 2].map(n => ({
        title: String(n).padStart(2, '0'), cols: 4,
        modes: [{ label: 'Type', value: n === 1 ? 'kick' : 'snare', options: TYPES, menu: true, onValueChange: vi.fn() }],
        // The second pad has fewer controls: the group keeps the first's width.
        controls: ['tune', 'decay', 'tone', 'snap', 'body', 'noise', 'level', 'pan'].slice(0, n === 1 ? 8 : 4).map(k => knob(`${k}0${n}`)),
      })),
    }]
  }
  // The controls' grid (the title row's menus stack their faces in a grid too).
  const groupRow = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('[data-slot="module-panel-group"] .grid')].find(el => el.style.gridTemplateColumns)!

  it('names the selected page in the title with its choices beside it, and draws no strip', () => {
    const { container } = render(<ModulePanel name="Kit" groups={kitPads()} screen={{ label: 'Kit' }} />)
    expect(container.querySelector('[data-slot="module-panel-group-title"]')!.textContent).toBe('Pad 02')
    expect(container.querySelectorAll('[data-slot="module-panel-strip-column"]')).toHaveLength(0)
    expect(container.querySelector('[data-slot="module-panel-group"]')!.textContent).toContain('Snare')
    expect(container.querySelectorAll('[data-kind="knob"]')).toHaveLength(4)
  })

  it('is as wide as its widest page, whichever page is picked', () => {
    const { container, rerender } = render(<ModulePanel name="Kit" groups={kitPads()} screen={{ label: 'Kit' }} />)
    const second = groupRow(container).style.minWidth
    rerender(<ModulePanel name="Kit" groups={kitPads().map(g => ({ ...g, page: 0 }))} screen={{ label: 'Kit' }} />)
    expect(Number.parseFloat(second)).toBeGreaterThan(0)
    expect(groupRow(container).style.minWidth).toBe(second)
  })

  it('keeps that width in a short drawer, its knobs the same size', () => {
    const { container, rerender } = render(<ModulePanel name="Kit" groups={kitPads()} screen={{ label: 'Kit' }} />)
    const medium = groupRow(container).style.minWidth
    rerender(<ModulePanel name="Kit" groups={kitPads()} screen={{ label: 'Kit' }} drawerHeight={240} />)
    expect(container.querySelectorAll('[data-kind="knob-s"]')).toHaveLength(0)
    expect(groupRow(container).style.minWidth).toBe(medium)
  })

  it('names an untitled group\'s page with no leading space, and its page menu "Page"', () => {
    const untitled = kitPads().map(g => ({ ...g, title: '' }))
    const { container, unmount } = render(<ModulePanel name="Kit" groups={untitled} screen={{ label: 'Kit' }} />)
    expect(container.querySelector('[data-slot="module-panel-group-title"]')!.textContent).toBe('02')
    unmount()
    const hidden = render(<ModulePanel name="Kit" groups={untitled} />)
    expect(hidden.getByRole('button', { name: 'Page: 02' })).toBeTruthy()
  })

  it('picks the page from a menu in the title row when the screen can\'t: hidden, or locked', async () => {
    const onPageChange = vi.fn()
    const hidden = render(<ModulePanel name="Kit" groups={kitPads(onPageChange)} />)
    expect(hidden.container.querySelector('[data-slot="module-panel-group-title"]')!.textContent).toBe('Pad')
    fireEvent.pointerDown(hidden.getByRole('button', { name: 'Pad: 02' }), { button: 0, ctrlKey: false, pointerType: 'mouse' })
    fireEvent.click(await hidden.findByRole('menuitemradio', { name: /01/ }))
    expect(onPageChange).toHaveBeenCalledWith(0)
    hidden.unmount()
    // A locked panel still picks: a page is a view, nothing is edited.
    const locked = render(<ModulePanel name="Kit" locked groups={kitPads()} screen={{ label: 'Kit' }} />)
    expect(locked.getByRole<HTMLButtonElement>('button', { name: 'Pad: 02' }).disabled).toBe(false)
    locked.unmount()
    // A screen that takes taps picks: no menu.
    const live = render(<ModulePanel name="Kit" groups={kitPads()} screen={{ label: 'Kit' }} />)
    expect(live.queryByRole('button', { name: 'Pad: 02' })).toBeNull()
  })
})

describe('ModulePanel · strip', () => {
  const SHAPES = [
    { value: 'lowShelf', label: 'Shape · Low shelf', name: 'Low shelf', icon: 'lowshelf' as const },
    { value: 'bell', label: 'Shape · Bell', name: 'Bell', icon: 'bell' as const },
  ]
  function bands({ onShape = vi.fn(), onOn = vi.fn(), page, onPageChange }: {
    onShape?: (n: number, v: string) => void; onOn?: (n: number, v: string) => void; page?: number; onPageChange?: (i: number) => void
  } = {}): ModulePanelGroup[] {
    return [{
      id: 'band', title: 'Band', controls: [], strip: 'top', page, onPageChange,
      pages: [1, 2, 3].map(n => ({
        title: String(n),
        modes: [
          { label: 'Shape', value: n === 2 ? 'bell' : 'lowShelf', options: SHAPES, menu: true, structural: true, onValueChange: (v: string) => onShape(n, v) },
          { label: 'On', value: n === 3 ? 'off' : 'on', toggle: true, enable: true, structural: true,
            options: [{ value: 'off', label: 'Off', text: 'Off' }, { value: 'on', label: 'On', text: 'On' }], onValueChange: (v: string) => onOn(n, v) },
        ],
        controls: [
          { id: `band${n}Freq`, kind: 'knob' as const, label: 'Freq', value: 100 * n, min: 20, max: 20000, log: true },
          { id: `band${n}Gain`, kind: 'knob' as const, label: 'Gain', value: 0, min: -15, max: 15, na: n === 3, naNote: 'not used by cuts or the notch' },
        ],
      })),
    }]
  }
  const title = (c: HTMLElement) => c.querySelector('[data-slot="module-panel-group-title"]')!.textContent

  it('shows a column per page, and the selected page in the title and the knobs', () => {
    const { container, getByRole } = render(<ModulePanel name="Parametric EQ" groups={bands()} />)
    expect(container.querySelectorAll('[data-slot="module-panel-strip-column"]')).toHaveLength(3)
    expect(title(container)).toBe('Band 1 · Low shelf')
    expect(container.querySelector('[data-kind="knob"]')).toBeTruthy()
    fireEvent.click(getByRole('button', { name: 'Show band 2' }))
    expect(title(container)).toBe('Band 2 · Bell')
    expect(container.querySelector('[data-slot="module-panel-strip-column"][data-selected]')!.textContent).toContain('2')
  })

  it('switches a page on or off from its toggle, which also selects it', () => {
    const onOn = vi.fn()
    const onPageChange = vi.fn()
    const { getByRole } = render(<ModulePanel name="Parametric EQ" groups={bands({ onOn, onPageChange })} />)
    fireEvent.click(getByRole('button', { name: 'Band 3 · off, switch on' }))
    expect(onOn).toHaveBeenCalledWith(3, 'on')
    expect(onPageChange).toHaveBeenCalledWith(2)
  })

  it('follows a controlled page', () => {
    const { container, rerender } = render(<ModulePanel name="Parametric EQ" groups={bands({ page: 2 })} />)
    expect(title(container)).toBe('Band 3 · Low shelf · off')
    rerender(<ModulePanel name="Parametric EQ" groups={bands({ page: 1 })} />)
    expect(title(container)).toBe('Band 2 · Bell')
  })

  it('locks the structural toggles and menus while a voice plays, with one padlock', () => {
    const onOn = vi.fn()
    const onPageChange = vi.fn()
    const { container, getByRole } = render(<ModulePanel name="Parametric EQ" playing groups={bands({ onOn, onPageChange })} />)
    const lock = container.querySelector<HTMLElement>('[data-slot="module-panel-strip"] [data-slot="module-panel-lock"]')!
    expect(lock.style.visibility).toBe('visible')
    fireEvent.click(getByRole('button', { name: 'Band 3 · off, switch on' }))
    expect(onOn).not.toHaveBeenCalled()
    // Selecting still works: only the structural choice is held.
    expect(onPageChange).toHaveBeenCalledWith(2)
    expect(container.querySelector<HTMLButtonElement>('[data-slot="module-panel-menu"]')!.disabled).toBe(true)
  })

  it('reads a not-applicable control as n/a, dimmed, with the reason', () => {
    const { container } = render(<ModulePanel name="Parametric EQ" groups={bands({ page: 2 })} />)
    const gain = container.querySelector<HTMLElement>('[data-slot="module-panel-control"][data-na]')!
    expect(gain.querySelector('[data-slot="knob"]')!.getAttribute('data-hint')).toBe('Gain · not used by cuts or the notch')
    expect(gain.textContent).toContain('n/a')
  })

  it('picks a shape from a column menu', async () => {
    const onShape = vi.fn()
    const { getByRole, findByRole } = render(<ModulePanel name="Parametric EQ" groups={bands({ onShape })} />)
    const trigger = getByRole('button', { name: 'Band 1 Shape: Low shelf' })
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' })
    fireEvent.click(await findByRole('menuitemradio', { name: 'Bell' }))
    expect(onShape).toHaveBeenCalledWith(1, 'bell')
  })
})

describe('ModulePanel · tabs, inline menus and kept places', () => {
  const onOff = (label: string, value: string, onValueChange = vi.fn()) => ({
    label, value, toggle: true, enable: true, structural: true, onValueChange,
    options: [{ value: 'off', label: `${label} · Off`, text: 'Off' }, { value: 'on', label: `${label} · On`, text: 'On' }],
  })
  function modulation({ onLfo = vi.fn(), onShape = vi.fn(), page, lfo = 'off' }: {
    onLfo?: (v: string) => void; onShape?: (v: string) => void; page?: number; lfo?: string
  } = {}): ModulePanelGroup {
    return {
      id: 'modulation', title: 'Modulation', controls: [], tabs: true, stripToggle: 'hexagon', page,
      pages: [
        {
          title: 'LFO',
          modes: [
            { label: 'Shape', value: 'sine', menu: true, above: true, onValueChange: onShape,
              options: [{ value: 'sine', label: 'Shape · Sine', icon: 'sine' }, { value: 'triangle', label: 'Shape · Triangle', icon: 'tri' }] },
            onOff('LFO', lfo, onLfo),
          ],
          controls: [
            { id: 'lfoAmount', label: 'Amount', value: 2, min: 0, max: 8 },
            { id: 'lfoRate', label: 'Rate', value: 1.2, min: 0.01, max: 20, log: true },
            { id: 'lfoPhase', kind: 'knob-s', label: 'Phase', value: 0, min: 0, max: 360 },
          ],
        },
        {
          title: 'Envelope',
          modes: [onOff('Envelope', 'on')],
          controls: [{ id: 'envAmount', label: 'Amount', value: 3, min: -8, max: 8 }],
        },
      ],
    }
  }
  const filter = (onType = vi.fn()): ModulePanelGroup => ({
    id: 'filter', title: 'Filter', modesInline: true,
    modes: [
      { label: 'Type', value: 'lp', menu: true, structural: true, onValueChange: onType, options: [
        { value: 'lp', label: 'Type · Low-pass', icon: 'lp' },
        { value: 'bp', label: 'Type · Band-pass', icon: 'bp', disabled: true, disabledNote: 'Clean only' },
      ] },
      { label: 'Slope', value: '12', menu: true, structural: true, options: [
        { value: '12', label: 'Slope 12 dB/oct', text: '12' }, { value: '24', label: 'Slope 24 dB/oct', text: '24' },
      ] },
    ],
    controls: [
      { id: 'resonance', label: 'Resonance', value: 20, min: 0, max: 100 },
      { id: 'morph', label: 'Morph', value: 0, min: 0, max: 1, empty: true },
    ],
  })

  it('shows the pages as tabs in place of the title, the enable toggle in each tab', () => {
    const onLfo = vi.fn()
    const { container, getByRole } = render(<ModulePanel name="Multimode Filter" groups={[modulation({ onLfo })]} />)
    expect(container.querySelectorAll('[data-slot="module-panel-tab"]')).toHaveLength(2)
    expect(container.querySelector('[data-tabs] [data-slot="module-panel-group-title"]')).toBeNull()
    fireEvent.click(getByRole('button', { name: 'LFO · off, switch on' }))
    expect(onLfo).toHaveBeenCalledWith('on')
  })

  it('selects a page from its title without switching it', () => {
    const onLfo = vi.fn()
    const { container, getByRole } = render(<ModulePanel name="Multimode Filter" groups={[modulation({ onLfo })]} />)
    fireEvent.click(getByRole('button', { name: 'Show Envelope' }))
    expect(onLfo).not.toHaveBeenCalled()
    expect(container.querySelector('[data-slot="module-panel-tab"][data-selected]')!.textContent).toBe('Envelope')
  })

  it('puts an above menu on its own captioned line, dims a page that is off, and sizes to the widest page', () => {
    const { container, rerender } = render(<ModulePanel name="Multimode Filter" groups={[modulation()]} />)
    const above = container.querySelector<HTMLElement>('[data-slot="module-panel-above"]')!
    expect(above.textContent).toContain('Shape')
    expect(above.style.opacity).toBe('0.4')
    const row = container.querySelector<HTMLElement>('[data-slot="module-panel-control"]')!.parentElement!
    // LFO: 64 + 64 + 40 and two 10 px gaps; the Envelope page is narrower.
    expect(row.style.minWidth).toBe('188px')
    rerender(<ModulePanel name="Multimode Filter" groups={[modulation({ lfo: 'on', page: 1 })]} />)
    expect(container.querySelector('[data-slot="module-panel-above"]')).toBeNull()
    expect(container.querySelector<HTMLElement>('[data-slot="module-panel-control"]')!.parentElement!.style.minWidth).toBe('188px')
  })

  it('locks the tab toggles while a voice plays, with one padlock after the tabs', () => {
    const onLfo = vi.fn()
    const { container, getByRole } = render(<ModulePanel name="Multimode Filter" playing groups={[modulation({ onLfo })]} />)
    expect(container.querySelector<HTMLElement>('[data-slot="module-panel-tabs"] [data-slot="module-panel-lock"]')!.style.visibility).toBe('visible')
    fireEvent.click(getByRole('button', { name: 'LFO · off, switch on' }))
    expect(onLfo).not.toHaveBeenCalled()
  })

  it('draws inline menus in the title row, keeping the padlock place while idle', () => {
    const { container } = render(<ModulePanel name="Multimode Filter" groups={[filter()]} />)
    const title = container.querySelector('[data-slot="module-panel-group-title"]')!
    expect(title.parentElement!.querySelectorAll('[data-slot="module-panel-menu"]')).toHaveLength(2)
    expect(container.querySelector<HTMLElement>('[data-slot="module-panel-lock"]')!.style.visibility).toBe('hidden')
  })

  it('keeps an empty place at its width', () => {
    const { container } = render(<ModulePanel name="Multimode Filter" groups={[filter()]} />)
    const empty = container.querySelector<HTMLElement>('[data-slot="module-panel-control"][data-empty]')!
    expect(empty.style.width).toBe('64px')
    expect(empty.textContent).toBe('')
  })

  it('dims an option that cannot be picked, with its reason, and never picks it', async () => {
    const onType = vi.fn()
    const { getByRole, findByRole } = render(<ModulePanel name="Multimode Filter" groups={[filter(onType)]} />)
    fireEvent.pointerDown(getByRole('button', { name: 'Type: Low-pass' }), { button: 0, ctrlKey: false, pointerType: 'mouse' })
    const bp = await findByRole('menuitemradio', { name: /Band-pass/ })
    expect(bp.getAttribute('aria-disabled')).toBe('true')
    expect(bp.textContent).toContain('Clean only')
    fireEvent.click(bp)
    expect(onType).not.toHaveBeenCalled()
  })

  it('draws a side plot beside the screen, sharing the row', () => {
    const plot = { label: 'Response', layers: [{ role: 'signal' as const, samples: [0, 0] }] }
    const { container } = render(<ModulePanel name="Multimode Filter" screen={{ ...plot, side: { ...plot, label: 'LFO' }, sideRatio: 0.4 }} groups={[filter()]} />)
    const screens = container.querySelectorAll<HTMLElement>('[data-slot="module-screen"]')
    expect(screens).toHaveLength(2)
    expect(screens[1].style.width).toBe('40%')
    expect(screens[1].getAttribute('aria-label')).toBe('LFO')
  })
})

describe('ModuleGlyph · filter responses and LFO shapes', () => {
  it('draws every glyph and mark from an icon the package already knows, so it renders offline', () => {
    const names = ['instrument', 'audio-effect', 'midi-effect', 'fold', 'clip', 'wrap', 'clean', 'analog', 'slope12', 'slope24', 'lp', 'hp', 'bp', 'hp24',
      'notch', 'lowshelf', 'bell', 'highshelf', 'morph', 'sine', 'tri', 'sawup', 'sawdown', 'square', 'shm', 'shs'] as const
    const keys = names.map((name) => {
      const { container, unmount } = render(<ModuleGlyph name={name} />)
      const key = container.querySelector<HTMLElement>('[data-slot="module-glyph"]')!.dataset.icon!
      unmount()
      return key
    })
    for (const key of [...keys, 'module-power', 'module-padlock', 'module-add']) expect(ICON_NAMES).toContain(key)
  })

  it('knows them, each an icon of its own', () => {
    for (const name of ['bp', 'morph', 'sine', 'tri', 'sawup', 'sawdown', 'square', 'shm', 'shs']) expect(isModuleGlyph(name)).toBe(true)
    const { container } = render(<ModuleGlyph name="shs" />)
    expect(container.querySelector<HTMLElement>('[data-slot="module-glyph"]')!.dataset.icon).toBe('module-lfo-sh-stereo')
  })
})

describe('ModulePanel · switch overlay', () => {
  const onOff = (id: string, label: string, value: string, onValueChange = vi.fn()) => ({
    id, label, value, toggle: true, enable: true, onValueChange,
    options: [{ value: 'off', label: `${label} · Off`, text: 'Off' }, { value: 'on', label: `${label} · On`, text: 'On' }],
  })
  const tabs: ModulePanelGroup = {
    id: 'modulation', title: 'Modulation', controls: [], tabs: true,
    pages: [
      { title: 'LFO', modes: [onOff('lfoEnabled', 'LFO', 'off')], controls: [] },
      { title: 'Envelope', modes: [onOff('envEnabled', 'Envelope', 'on')], controls: [] },
    ],
  }
  const strip: ModulePanelGroup = {
    id: 'band', title: 'Band', controls: [],
    pages: [1, 2].map(n => ({ title: String(n), modes: [onOff(`band${n}On`, 'On', 'on')], controls: [] })),
  }
  const slope: ModulePanelGroup = {
    id: 'filter', title: 'Filter', controls: [],
    modes: { id: 'slope', label: 'Slope', value: '12', toggle: true, options: [{ value: '12', label: 'Slope 12', text: '12' }, { value: '24', label: 'Slope 24', text: '24' }] },
  }
  const overlay = (target: ModulePanelSwitch) =>
    <button type="button">{target.kind === 'power' ? 'map power' : `map ${target.modes.id}`}</button>

  it('lays the host overlay over every switch it asks for: tab and strip toggles, mode toggles, power', () => {
    const { getByRole, container } = render(
      <ModulePanel name="Multimode Filter" power={{ on: true, onToggle: vi.fn() }} groups={[slope, tabs, strip]} switchOverlay={overlay} />,
    )
    for (const name of ['map power', 'map slope', 'map lfoEnabled', 'map envEnabled', 'map band1On', 'map band2On']) {
      expect(getByRole('button', { name })).toBeTruthy()
    }
    expect(container.querySelectorAll('[data-slot="module-panel-switch"] > [data-slot="module-panel-overlay"]')).toHaveLength(6)
    // The switch under a badge is inert: no focus, no key press flips it.
    const power = container.querySelector('[data-slot="module-panel-power"]')!
    expect(power.closest('[inert]')).not.toBeNull()
  })

  it('leaves a switch bare when the host returns nothing, and passes the press to its overlay', () => {
    const onPick = vi.fn()
    const { getByRole, queryByRole, container } = render(
      <ModulePanel
        name="Multimode Filter"
        groups={[tabs]}
        switchOverlay={target => target.kind === 'modes' && target.modes.id === 'envEnabled'
          ? <button type="button" onClick={() => onPick(target.modes.id)}>map</button>
          : null}
      />,
    )
    expect(container.querySelectorAll('[data-slot="module-panel-overlay"]')).toHaveLength(1)
    expect(queryByRole('button', { name: 'LFO · off, switch on' })).toBeTruthy()
    fireEvent.click(getByRole('button', { name: 'map' }))
    expect(onPick).toHaveBeenCalledWith('envEnabled')
  })
})

describe('ModulePanel requirement locks', () => {
  const player = (over: Partial<ModulePanelGroup> = {}, onStretch = vi.fn(), onSpeed = vi.fn()): ModulePanelGroup[] => [{
    id: 'speed',
    title: 'Speed & Pitch',
    modesInline: true,
    modes: {
      id: 'stretch',
      label: 'Stretch',
      value: 'stretch',
      toggle: true,
      options: [
        { value: 'tape', label: 'Tape', text: 'Tape' },
        { value: 'stretch', label: 'Stretch', text: 'Stretch' },
      ],
      onValueChange: onStretch,
      locked: true,
      lockNote: 'Needs the full track',
    },
    controls: [
      { id: 'pitch', label: 'Pitch', value: 3, min: -24, max: 24, step: 0.01, locked: true, lockNote: 'Needs the full track' },
      { id: 'speed', kind: 'box', label: 'Speed', value: 100, min: -100, max: 400, step: 1, snap: v => Math.round(v / 10) * 10, onValueChange: onSpeed },
    ],
    ...over,
  }]

  it('locks a switch with a padlock and its note, and keeps its value', () => {
    const onStretch = vi.fn()
    const { container } = render(<ModulePanel name="Track player" groups={player({}, onStretch)} />)
    const button = container.querySelector<HTMLButtonElement>('[data-slot="module-panel-modes"] button')!
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-hint')).toContain('Needs the full track')
    expect(button.hasAttribute('title')).toBe(false)
    fireEvent.click(button)
    expect(onStretch).not.toHaveBeenCalled()
    const lock = container.querySelector<HTMLElement>('[data-slot="module-panel-lock"]')!
    expect(lock.style.visibility).toBe('visible')
    expect(lock.getAttribute('data-hint')).toBe('Needs the full track')
  })

  it('names why a locked control is locked', () => {
    const { container } = render(<ModulePanel name="Track player" groups={player()} />)
    const cell = container.querySelector<HTMLElement>('[data-slot="module-panel-control"]')!
    expect(cell.querySelector('[data-hint]')!.getAttribute('data-hint')).toBe('Pitch · Needs the full track')
    expect(cell.hasAttribute('title')).toBe(false)
  })

  it('keeps a toggle as wide as its longest face', () => {
    const { container } = render(<ModulePanel name="Track player" groups={player({ modes: { label: 'Stretch', value: 'tape', toggle: true, options: [{ value: 'tape', label: 'Tape', text: 'Tape' }, { value: 'stretch', label: 'Stretch', text: 'Stretch' }] } })} />)
    const button = container.querySelector('[data-slot="module-panel-modes"] button')!
    // Both faces are laid out; only the current one shows.
    expect(button.textContent).toContain('Stretch')
    expect(button.querySelectorAll('.invisible')).toHaveLength(1)
  })

  it('shows the requirement in the header and reports its action', () => {
    const onRequirement = vi.fn()
    const { getByText, rerender } = render(
      <ModulePanel name="Track player" groups={player()} requirement={{ reason: 'Streamed', action: 'Load full track', detail: 'Load it to unlock pitch.' }} onRequirement={onRequirement} />,
    )
    expect(getByText('Streamed').closest('[data-slot="module-panel-requirement"]')!.getAttribute('data-hint')).toBe('Load it to unlock pitch.')
    fireEvent.click(getByText('Load full track'))
    expect(onRequirement).toHaveBeenCalledTimes(1)
    rerender(<ModulePanel name="Track player" groups={player()} requirement={{ reason: 'Streamed', action: 'Loading…', busy: true }} onRequirement={onRequirement} />)
    expect((getByText('Loading…') as HTMLButtonElement).disabled).toBe(true)
  })

  it('draws flat buttons with no outline at rest', () => {
    const { container } = render(<ModulePanel name="Track player" flat groups={groups()} />)
    const idle = container.querySelector<HTMLElement>('[data-slot="module-panel-modes"] button[aria-checked="false"]')!
    expect(idle.style.borderColor).toBe('transparent')
  })

  it('snaps what a control sends', () => {
    const onSpeed = vi.fn()
    const { getAllByRole } = render(<ModulePanel name="Track player" groups={player({}, vi.fn(), onSpeed)} />)
    const box = getAllByRole('spinbutton').find(el => el.getAttribute('aria-label') === 'Speed') ?? getAllByRole('spinbutton')[0]
    // A key step of 1 would snap back to 100: it carries on to the next snapped value.
    fireEvent.keyDown(box, { key: 'ArrowUp' })
    expect(onSpeed).toHaveBeenLastCalledWith(110)
  })

  it('commits a typed value as the snap lands it', () => {
    const onCommit = vi.fn()
    const snapped = player({ controls: [{ id: 'speed', kind: 'box', label: 'Speed', value: 100, min: -100, max: 400, step: 1, snap: v => Math.round(v / 10) * 10, onValueCommit: onCommit }] })
    const { container } = render(<ModulePanel name="Track player" groups={snapped} />)
    const box = container.querySelector<HTMLElement>('[role="spinbutton"]')!
    // The readout inside the box opens the text entry.
    for (const el of [box, ...box.querySelectorAll<HTMLElement>('*')]) if (!container.querySelector('input')) fireEvent.click(el)
    const input = container.querySelector('input')
    if (!input) return expect.fail('no text entry opened')
    fireEvent.change(input, { target: { value: '147' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onCommit).toHaveBeenLastCalledWith(150)
  })

  it('holds a box inside its limit, typed or pressed', () => {
    const onSpeed = vi.fn()
    const limited = player({ controls: [{ id: 'speed', kind: 'box', label: 'Speed', value: 0, min: -100, max: 400, step: 1, limit: [0, 400], onValueChange: onSpeed }] })
    const { getAllByRole } = render(<ModulePanel name="Track player" groups={limited} />)
    const box = getAllByRole('spinbutton')[0]
    fireEvent.keyDown(box, { key: 'ArrowDown' })
    expect(onSpeed).not.toHaveBeenCalled()
    fireEvent.keyDown(box, { key: 'Home' })
    expect(onSpeed).toHaveBeenLastCalledWith(0)
  })

  it('never steps a box past a limit off its step grid', () => {
    const onSpeed = vi.fn()
    const limited = player({ controls: [{ id: 'speed', kind: 'box', label: 'Speed', value: 3, min: 0, max: 10, step: 1, limit: [0, 3.5], onValueChange: onSpeed }] })
    const { getAllByRole } = render(<ModulePanel name="Track player" groups={limited} />)
    fireEvent.keyDown(getAllByRole('spinbutton')[0], { key: 'ArrowUp' })
    expect(onSpeed).toHaveBeenLastCalledWith(3.5)
  })

  it('takes no requirement action while the panel is locked', () => {
    const onRequirement = vi.fn()
    const { getByText } = render(
      <ModulePanel name="Track player" locked groups={player()} requirement={{ reason: 'Streamed', action: 'Load full track' }} onRequirement={onRequirement} />,
    )
    fireEvent.click(getByText('Load full track'))
    expect(onRequirement).not.toHaveBeenCalled()
  })
})

describe('ModulePanel collapsible group', () => {
  const player = (extra: Partial<ModulePanelGroup> = {}): ModulePanelGroup => ({
    id: 'player',
    title: 'Player',
    collapsible: true,
    hero: { id: 'speed', label: 'Speed', value: 100, min: -100, max: 400, tag: 'x' },
    controls: [
      { id: 'pitch', label: 'Pitch', value: 0, min: -24, max: 24, tag: 'x' },
      { id: 'formant', label: 'Formant', value: 0, min: -12, max: 12, tag: 'z' },
    ],
    ...extra,
  })

  it('starts folded to a column that keeps the axis tags of its mapped controls', () => {
    const { container } = render(<ModulePanel name="Granular" groups={[player()]} />)
    const column = container.querySelector('[data-slot="module-panel-group"][data-folded]') as HTMLButtonElement
    expect(column).not.toBeNull()
    expect(column.getAttribute('aria-expanded')).toBe('false')
    expect([...column.querySelectorAll('[data-slot="module-panel-group-tag"]')].map((tag) => tag.textContent)).toEqual(['x', 'z'])
    expect(container.querySelectorAll('[data-slot="knob"]').length).toBe(0)
  })

  it('opens on a press and folds again from its title', () => {
    const onOpenChange = vi.fn()
    const { container } = render(<ModulePanel name="Granular" groups={[player({ onOpenChange })]} />)
    fireEvent.click(container.querySelector('[data-folded]')!)
    expect(onOpenChange).toHaveBeenLastCalledWith(true)
    expect(container.querySelector('[data-folded]')).toBeNull()
    fireEvent.click(container.querySelector('button[data-slot="module-panel-group-title"]')!)
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
    expect(container.querySelector('[data-folded]')).not.toBeNull()
  })

  it('folded, keeps the tags of every page and strikes through a muted one', () => {
    const paged = player({
      hero: undefined,
      controls: [],
      pages: [
        { title: '1', controls: [{ id: 'a', label: 'A', value: 0, min: 0, max: 1, tag: 'x', tagMuted: true }] },
        { title: '2', controls: [{ id: 'b', label: 'B', value: 0, min: 0, max: 1, tag: 'y' }] },
      ],
    })
    const { container } = render(<ModulePanel name="EQ" groups={[paged]} />)
    const tags = [...container.querySelectorAll('[data-slot="module-panel-group-tag"]')]
    expect(tags.map((tag) => [tag.textContent, tag.hasAttribute('data-muted')])).toEqual([['x', true], ['y', false]])
  })

  it('follows the host when it keeps the state', () => {
    const { container } = render(<ModulePanel name="Granular" groups={[player({ open: true })]} />)
    expect(container.querySelector('[data-folded]')).toBeNull()
  })
})

describe('ModulePanel category', () => {
  const screen = { label: 'Reduction', scene: [{ pts: [[0, 0], [1, 1]] as [number, number][] }] }
  const hero = [{ id: 'one', title: '', hero: { id: 'amount', label: 'Amount', value: 30, min: 0, max: 100 }, controls: [] }]

  it('shows the One badge in the kind glyph\'s place and keeps the scene', () => {
    const { container } = render(<ModulePanel name="Compressor" category="one" screen={screen} groups={hero} />)
    const badge = container.querySelector('[data-slot="module-panel-category"]')!
    expect(badge.textContent).toBe('One')
    expect(badge.querySelector('[data-slot="module-one-icon"]')).not.toBeNull()
    expect(container.querySelector('svg[data-scene]')).not.toBeNull()
    // An untitled group draws no title.
    expect(container.querySelector('[data-slot="module-panel-group-title"]')).toBeNull()
  })

  it('drops a scene on any other module', () => {
    const { container } = render(<ModulePanel name="Compressor" screen={screen} groups={hero} />)
    expect(container.querySelector('[data-slot="module-panel-category"]')).toBeNull()
    expect(container.querySelector('svg[data-scene]')).toBeNull()
  })

  it('shows the One mark alone when folded', () => {
    const { container } = render(<ModulePanel name="Saturator" category="one" fold={{ folded: true }} groups={hero} />)
    expect(container.querySelector('[data-slot="module-panel-category"]')).toBeNull()
    expect(container.querySelector('[data-slot="module-one-icon"]')).not.toBeNull()
  })
})

describe('ModulePanel width', () => {
  it('is at least its width, and never less than the minimum', () => {
    const { container, rerender } = render(<ModulePanel name="Saturator" width={340} groups={[]} />)
    expect(container.querySelector<HTMLElement>('[data-slot="module-panel"]')!.style.minWidth).toBe('340px')
    rerender(<ModulePanel name="Saturator" width={100} groups={[]} />)
    expect(container.querySelector<HTMLElement>('[data-slot="module-panel"]')!.style.minWidth).toBe('240px')
  })
})

describe('ModulePanel for MIDI effects (Scale, Pitch)', () => {
  const pictureScreen = {
    label: 'Notes',
    scene: ({ half }: { half: number }) => [{ rect: [-half + 0.1, 0.1, half - 0.1, 0.3] as [number, number, number, number] }],
    taps: [{ c: [0.5, 0.2] as [number, number], label: 'Flip D', onTap: vi.fn() }],
  }
  const onTap = vi.fn()
  const framed = { label: 'Notes', taps: ({ half }: { half: number }) => [{ c: [half - 0.2, 0.2] as [number, number], label: 'Flip B', onTap }] }

  it('draws a picture on a module that asks for one, from the screen\'s width, with its taps', () => {
    const { container } = render(<ModulePanel name="Scale" kind="midi-effect" picture screen={pictureScreen} groups={[]} />)
    expect(container.querySelector('svg[data-scene] path')).not.toBeNull()
    const tap = container.querySelector<HTMLButtonElement>('[data-slot="module-screen-tap"]')!
    expect(tap.getAttribute('aria-label')).toBe('Flip D')
    fireEvent.click(tap)
    expect(pictureScreen.taps[0].onTap).toHaveBeenCalledTimes(1)
  })

  it('places taps made from the screen\'s frame', () => {
    const { container } = render(<ModulePanel name="Scale" picture screen={framed} groups={[]} />)
    fireEvent.click(container.querySelector('[data-slot="module-screen-tap"]')!)
    expect(onTap).toHaveBeenCalledTimes(1)
  })

  it('takes no tap while read-only', () => {
    const { container } = render(<ModulePanel name="Scale" picture readOnly screen={pictureScreen} groups={[]} />)
    expect(container.querySelector('[data-slot="module-screen-tap"]')).toBeNull()
  })

  it('lays a set out in columns, and keeps a group light in place, lit or not', () => {
    const snap: ModulePanelGroup = {
      id: 'snap', title: 'Snap', flash: false,
      modes: { label: 'Snap', value: 'down', cols: 2, options: ['nearest', 'down', 'up', 'block'].map(value => ({ value, label: value })), onValueChange: vi.fn() },
      controls: [],
    }
    const { container, rerender } = render(<ModulePanel name="Scale" groups={[snap]} />)
    const modes = container.querySelector<HTMLElement>('[data-slot="module-panel-modes"]')!
    expect(modes.style.gridTemplateColumns).toBe('repeat(2, auto)')
    expect(container.querySelector('[data-slot="module-panel-group-flash"]')!.hasAttribute('data-lit')).toBe(false)
    rerender(<ModulePanel name="Scale" groups={[{ ...snap, flash: true }]} />)
    expect(container.querySelector('[data-slot="module-panel-group-flash"]')!.hasAttribute('data-lit')).toBe(true)
  })

  it('shows a scale on one octave of keys, and flips a note (never the root) when editable', () => {
    const onValueChange = vi.fn()
    const keys = (editable: boolean): ModulePanelGroup => ({
      id: 'tonality', title: 'Tonality',
      // D Dorian: D E F G A B C, as intervals above D.
      controls: [{ id: 'userScale', kind: 'keys', label: 'Keys', value: 1709, min: 0, max: 4095, keys: { root: 2, mask: 1709, editable }, onValueChange }],
    })
    const { container, rerender } = render(<ModulePanel name="Scale" groups={[keys(false)]} />)
    const key = (note: number) => container.querySelector<HTMLElement>(`[data-note="${note}"]`)!
    expect(container.querySelectorAll('[data-note]')).toHaveLength(12)
    expect(container.querySelectorAll('[data-slot="keys-scale-mark"]')).toHaveLength(7)
    fireEvent.pointerDown(key(51), { button: 0 })
    expect(onValueChange).not.toHaveBeenCalled()
    rerender(<ModulePanel name="Scale" groups={[keys(true)]} />)
    // D♯ (51) is a semitone above D: bit 1 joins the mask.
    fireEvent.pointerDown(key(51), { button: 0 })
    expect(onValueChange).toHaveBeenLastCalledWith(1709 | 2)
    // D (50), the root: nothing.
    fireEvent.pointerDown(key(50), { button: 0 })
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })
})

describe('ModuleMidiMeter', () => {
  it('shows a dash before any note, in the level meter\'s place', async () => {
    const { ModuleMidiMeter } = await import('../src/react/module-components')
    const { container } = render(<ModuleMidiMeter source={() => null} />)
    expect(container.querySelector('[data-slot="module-midi-meter-note"]')!.textContent).toBe('—')
    expect(container.querySelector('[data-slot="module-midi-meter"]')!.getAttribute('aria-label')).toBe('Notes')
  })

  it('is one empty bar with no note: no light, nothing filled', async () => {
    const { ModuleMidiMeter } = await import('../src/react/module-components')
    const { container } = render(<ModuleMidiMeter source={() => null} />)
    expect(container.querySelector('[data-slot="module-midi-meter-light"]')).toBeNull()
    const fill = container.querySelector('[data-slot="module-midi-meter-bar"] > span') as HTMLElement
    expect(fill.style.clipPath).toBe('inset(100% 0 0 0)')
  })
})

describe('ModulePanel: steady tabs, tab labels, button sets above, pads', () => {
  const knob = (id: string) => ({ id, label: id, value: 0, min: 0, max: 1 })
  const set = (label: string, menu: boolean, onValueChange = vi.fn()) => ({
    label, value: 'a', above: true, menu, onValueChange,
    options: [{ value: 'a', label: `${label} · A`, text: 'a' }, { value: 'b', label: `${label} · B`, text: 'b' }],
  })
  const paged = (page: number, extra: Partial<ModulePanelGroup> = {}): ModulePanelGroup => ({
    id: 'play', title: 'Play', controls: [], tabs: true, page,
    pages: [
      { title: 'Play', icon: <svg data-icon="play" />, modes: set('Order', true), controls: [knob('rate'), knob('gate'), knob('swing')] },
      { title: 'Shift', icon: <svg data-icon="shift" />, modes: set('Shift by', false), controls: [knob('steps')] },
      { title: 'Velocity', icon: <svg data-icon="velocity" />, controls: [knob('played'), knob('fixed'), knob('random')] },
    ],
    ...extra,
  })

  it('keeps the line above and pads a shorter page to the longest, steady', () => {
    const { container } = render(<ModulePanel name="Arpeggiator" groups={[paged(2, { steady: true })]} />)
    // Velocity has no set above: its line is kept, empty.
    expect(container.querySelector('[data-slot="module-panel-above"]')).toBeTruthy()
    const { container: shift } = render(<ModulePanel name="Arpeggiator" groups={[paged(1, { steady: true })]} />)
    expect(shift.querySelectorAll('[data-slot="module-panel-control"]')).toHaveLength(3)
    expect(shift.querySelectorAll('[data-slot="module-panel-control"][data-empty]')).toHaveLength(2)
    // Without steady, nothing is added.
    const { container: loose } = render(<ModulePanel name="Arpeggiator" groups={[paged(2)]} />)
    expect(loose.querySelector('[data-slot="module-panel-above"]')).toBeNull()
  })

  it('names only the selected tab with tabLabels "selected", and keeps no padlock place without toggles', () => {
    const { container } = render(<ModulePanel name="Arpeggiator" groups={[paged(0, { tabLabels: 'selected' })]} />)
    const labels = [...container.querySelectorAll('[data-slot="module-panel-tab-label"]')].map(tab => tab.textContent)
    expect(labels).toEqual(['Play', '', ''])
    expect(container.querySelectorAll('[data-slot="module-panel-tab-label"] svg')).toHaveLength(3)
    expect(container.querySelector('[data-slot="module-panel-tabs"] [data-slot="module-panel-lock"]')).toBeNull()
  })

  it('draws a button set above as buttons, without a caption', () => {
    const onShift = vi.fn()
    const group = paged(1)
    const pages = [group.pages![0], { ...group.pages![1], modes: set('Shift by', false, onShift) }, group.pages![2]]
    const { container, getByRole, queryByText } = render(<ModulePanel name="Arpeggiator" groups={[{ ...group, pages }]} />)
    const above = container.querySelector('[data-slot="module-panel-above"]')!
    expect(above.querySelectorAll('[role="radio"]')).toHaveLength(2)
    expect(queryByText('Shift by')).toBeNull()
    fireEvent.click(getByRole('radio', { name: 'Shift by · B' }))
    expect(onShift).toHaveBeenCalledWith('b')
  })

  it('stacks big Off / On pads, flips them, and shows who drives one', () => {
    const onHold = vi.fn()
    const pad = (label: string, value: string, extra = {}) => ({
      label, value, toggle: true, enable: true, big: true,
      options: [{ value: 'off', label: `${label} · off`, text: label }, { value: 'on', label: `${label} · on`, text: label }], ...extra,
    })
    const { container, getByRole } = render(<ModulePanel name="Arpeggiator" groups={[{
      id: 'switches', title: '', controls: [],
      modes: [pad('Hold', 'off', { onValueChange: onHold }), pad('Grid', 'on', { lockedBy: 'tX', onValueChange: vi.fn() })],
    }]} />)
    expect(container.querySelectorAll('[data-slot="module-panel-pads"] [data-slot="module-panel-pad"]')).toHaveLength(2)
    fireEvent.click(getByRole('button', { name: 'Hold · off' }))
    expect(onHold).toHaveBeenCalledWith('on')
    const grid = getByRole('button', { name: /Grid · on/ })
    expect(grid.getAttribute('aria-pressed')).toBe('true')
    expect((grid as HTMLButtonElement).disabled).toBe(true)
    expect(grid.textContent).toContain('tX')
    expect(container.querySelector('[data-slot="module-panel-lock"]')).toBeNull()
  })

  it('draws a two-option pad of any values: the first a wash, the second the accent, a press flips', () => {
    const onInput = vi.fn()
    const input = (value: string) => ({
      label: 'Input', value, toggle: true, big: true, onValueChange: onInput,
      options: [{ value: 'thru', label: 'Input · Thru', text: 'Thru' }, { value: 'mute', label: 'Input · Mute', text: 'Mute' }],
    })
    const { getByRole, rerender } = render(<ModulePanel name="Note Echo" groups={[{ id: 'input', title: 'Input', controls: [], modes: input('thru') }]} />)
    const thru = getByRole('button', { name: 'Input · Thru' })
    expect(thru.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(thru)
    expect(onInput).toHaveBeenCalledWith('mute')
    rerender(<ModulePanel name="Note Echo" groups={[{ id: 'input', title: 'Input', controls: [], modes: input('mute') }]} />)
    fireEvent.click(getByRole('button', { name: 'Input · Mute' }))
    expect(onInput).toHaveBeenLastCalledWith('thru')
  })

  it('says why the rest of a limited track is refused, in its tooltip', () => {
    const { container } = render(<ModulePanel name="Note Echo" groups={[{
      id: 'delay', title: 'Delay',
      controls: [{ id: 'repeats', kind: 'stepped', label: 'Repeats', value: 2, min: 1, max: 15, step: 1, limit: [1, 3], limitNote: '3 × fits the instrument\'s 16 voices' }],
    }]} />)
    expect(container.querySelector('[data-hint="Repeats · 3 × fits the instrument\'s 16 voices"]')).not.toBeNull()
  })

  it('draws picture tiles across the group, and a group power switch that dims them while off', () => {
    const onShow = vi.fn()
    const onPower = vi.fn()
    const panel = (on: boolean) => (
      <ModulePanel name="Compressor" groups={[{
        id: 'panel', title: 'Panel 2D', controls: [],
        power: { on, onToggle: onPower },
        hint: on ? 'Shows while an axis moves it' : 'Off: never shows in play',
        modes: {
          label: 'Shows', value: 'screen', tiles: true, onValueChange: onShow,
          options: [{ value: 'screen', label: 'Screen', icon: <svg data-testid="screen-glyph" /> }, { value: 'mapping', label: 'Mapping' }],
        },
      }]} />
    )
    const { container, getByRole, getByTestId, rerender } = render(panel(true))
    const tiles = container.querySelector('[data-slot="module-panel-tiles"]') as HTMLElement
    expect(tiles.querySelectorAll('[role="radio"]')).toHaveLength(2)
    expect(getByTestId('screen-glyph')).toBeTruthy()
    expect(getByRole('radio', { name: 'Screen' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(getByRole('radio', { name: 'Mapping' }))
    expect(onShow).toHaveBeenCalledWith('mapping')
    fireEvent.click(getByRole('switch', { name: 'Panel 2D' }))
    expect(onPower).toHaveBeenCalledTimes(1)
    expect(tiles.dataset.off).toBeUndefined()
    rerender(panel(false))
    const off = container.querySelector('[data-slot="module-panel-tiles"]') as HTMLElement
    expect(off.dataset.off).toBe('true')
    expect(getByRole('switch', { name: 'Panel 2D' }).getAttribute('aria-checked')).toBe('false')
    // Off keeps the choice editable.
    fireEvent.click(getByRole('radio', { name: 'Mapping' }))
    expect(onShow).toHaveBeenCalledTimes(2)
    expect(container.querySelector('[data-slot="module-panel-group-hint"]')?.textContent).toBe('Off: never shows in play')
  })

  it('puts a group power switch in a tabbed group\'s header, and names why held tiles take no press', () => {
    const onPower = vi.fn()
    const page = (title: string) => ({ title, controls: [{ id: `${title}-amt`, label: 'Amount', value: 0, min: 0, max: 1 }] })
    const { getByRole } = render(<ModulePanel name="Device" groups={[
      { id: 'mods', title: 'Mods', controls: [], tabs: true, pages: [page('LFO'), page('Env')], power: { on: false, onToggle: onPower } },
      { id: 'shows', title: 'Shows', controls: [], modes: {
        label: 'Shows', value: 'a', tiles: true, lockedBy: 'tX', onValueChange: vi.fn(),
        options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }],
      } },
    ]} />)
    fireEvent.click(getByRole('switch', { name: 'Mods' }))
    expect(onPower).toHaveBeenCalledTimes(1)
    const b = getByRole('radio', { name: /^B/ }) as HTMLButtonElement
    expect(b.disabled).toBe(true)
    expect(b.getAttribute('aria-label')).not.toBe('B')
  })
})

describe('ModuleEnvelope', () => {
  const stage = (id: string, label: string, value: number, min: number, max: number, extra: Partial<ModulePanelControl> = {}): ModulePanelControl => ({
    id, label, value, defaultValue: value, min, max, step: 1, precision: 0, ...extra,
  })
  const adsr = (handlers: Partial<ModulePanelControl> = {}, extra: Partial<ModulePanelEnvelope> = {}): ModulePanelEnvelope => ({
    stages: [
      stage('attack', 'Attack', 5, 1, 5000, { log: true, ...handlers }),
      stage('decay', 'Decay', 300, 1, 5000, { log: true, ...handlers }),
      stage('sustain', 'Sustain', 100, 0, 100, handlers),
      stage('release', 'Release', 200, 1, 10000, { log: true, ...handlers }),
    ],
    ...extra,
  })
  // jsdom does no layout: the graph's box is set by hand.
  const place = (container: HTMLElement) => {
    const graph = container.querySelector('[data-slot="module-envelope-graph"]') as HTMLElement
    graph.getBoundingClientRect = () => ({ left: 0, top: 0, right: 286, bottom: 40, width: 286, height: 40, x: 0, y: 0, toJSON: () => ({}) })
  }

  it('puts each stage on its own share of the width, a time on its log travel', () => {
    const { container } = render(<ModuleEnvelope envelope={adsr()} />)
    const point = (name: string) => container.querySelector(`[data-point="${name}"]`) as HTMLElement
    // Attack 5 ms on 1 … 5000 ms, log: 0.189 of its 74.36 px share; the point's 24 px box is centred on it.
    expect(parseFloat(point('peak').style.left) + 12).toBeCloseTo(0.26 * 286 * Math.log(5) / Math.log(5000), 1)
    // Sustain 100 %: the corner sits at the top.
    expect(parseFloat(point('corner').style.top) + 12).toBeCloseTo(4, 5)
    expect(container.querySelectorAll('[data-slot="module-envelope-cell"]')).toHaveLength(4)
  })

  it('drags the corner: Decay sideways and Sustain up and down, each committed when it lets go', () => {
    const change = vi.fn()
    const commit = vi.fn()
    const env = adsr()
    const stages = env.stages.map((c) => ({ ...c, onValueChange: (v: number) => change(c.id, v), onValueCommit: (v: number) => commit(c.id, v) })) as unknown as ModulePanelEnvelope['stages']
    const { container } = render(<ModuleEnvelope envelope={{ ...env, stages }} />)
    place(container)
    const corner = container.querySelector('[data-point="corner"]') as HTMLElement
    // Halfway along Decay's share, halfway down the graph (top 4, bottom 35).
    fireEvent.pointerDown(corner, { clientX: 0.26 * 286 + 0.13 * 286, clientY: 19.5 })
    fireEvent.pointerUp(window)
    expect(change).toHaveBeenCalledWith('decay', Math.round(Math.exp(0.5 * Math.log(5000))))
    expect(change).toHaveBeenCalledWith('sustain', 50)
    expect(commit).toHaveBeenCalledWith('decay', 71)
    expect(commit).toHaveBeenCalledWith('sustain', 50)
    expect(commit).toHaveBeenCalledTimes(2)
  })

  it('resets a point\'s stages on a double-click, and leaves a locked stage alone', () => {
    const change = vi.fn()
    const env = adsr()
    const stages = env.stages.map((c, i) => ({ ...c, value: c.value * 2, locked: i === 2, onValueChange: (v: number) => change(c.id, v) })) as unknown as ModulePanelEnvelope['stages']
    const { container } = render(<ModuleEnvelope envelope={{ ...env, stages }} />)
    fireEvent.doubleClick(container.querySelector('[data-point="corner"]') as HTMLElement)
    expect(change.mock.calls).toEqual([['decay', 300]])
  })

  it('bends attack, decay and release from their hollow handles, + fast at the start', () => {
    const change = vi.fn()
    const commit = vi.fn()
    const curve = (id: string, label: string, value = 0): ModulePanelControl => ({
      id, label, value, defaultValue: 0, min: -100, max: 100, step: 1, precision: 0,
      onValueChange: (v: number) => change(id, v), onValueCommit: (v: number) => commit(id, v),
    })
    const env = adsr()
    const stages = env.stages.map(c => c.id === 'sustain' ? { ...c, value: 50 } : c) as unknown as ModulePanelEnvelope['stages']
    const curves = [curve('attackCurve', 'Attack curve'), curve('decayCurve', 'Decay curve'), curve('releaseCurve', 'Release curve', 40)] as const
    const { container } = render(<ModuleEnvelope envelope={{ ...env, stages, curves }} />)
    const handle = (seg: string) => container.querySelector(`[data-curve="${seg}"]`) as HTMLElement
    expect(container.querySelectorAll('[data-slot="module-envelope-curve"]')).toHaveLength(3)
    expect(handle('attack').hasAttribute('data-bent')).toBe(false)
    expect(handle('release').hasAttribute('data-bent')).toBe(true)
    // Up on the attack is +; down on the decay is + too (a fast drop). 60 px bends all the way.
    fireEvent.pointerDown(handle('attack'), { clientY: 100 })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientY: 70 })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    expect(commit).toHaveBeenLastCalledWith('attackCurve', 50)
    fireEvent.pointerDown(handle('decay'), { clientY: 100 })
    act(() => { window.dispatchEvent(new PointerEvent('pointermove', { clientY: 200 })) })
    act(() => { window.dispatchEvent(new PointerEvent('pointerup', {})) })
    expect(commit).toHaveBeenLastCalledWith('decayCurve', 100)
    fireEvent.doubleClick(handle('release'))
    expect(commit).toHaveBeenLastCalledWith('releaseCurve', 0)
    // The release is drawn bent; without curves the line is straight and there are no handles.
    const line = (root: HTMLElement) => root.querySelector('[data-slot="module-envelope-graph"] svg path:nth-of-type(3)')!.getAttribute('d')
    const { container: straight } = render(<ModuleEnvelope envelope={{ ...env, stages }} />)
    expect(line(straight)).not.toBe(line(container))
    expect(straight.querySelector('[data-slot="module-envelope-curve"]')).toBeNull()
  })

  it('shows a mapped stage\'s range as a bar, and follows a sounding note with a dot', () => {
    const env = adsr()
    const stages = env.stages.map((c, i) => (i === 3 ? { ...c, mappedRange: [40, 200, 4000] as const, tag: 'X' } : c)) as unknown as ModulePanelEnvelope['stages']
    const { container, getByText, rerender } = render(<ModuleEnvelope envelope={{ ...env, stages }} />)
    expect(container.querySelector('[data-slot="module-envelope-travel"]')?.getAttribute('d')).toBe('M231.1 38.0H276.9')
    expect(getByText('X')).toBeTruthy()
    expect(container.querySelector('[data-slot="module-envelope-dot"]')).toBeNull()
    rerender(<ModuleEnvelope envelope={{ ...env, note: { t: 0.1, off: null } }} />)
    expect(container.querySelector('[data-slot="module-envelope-dot"]')).not.toBeNull()
    // Released 0.3 s ago with a 200 ms release: over.
    rerender(<ModuleEnvelope envelope={{ ...env, note: { t: 1.3, off: 1 } }} />)
    expect(container.querySelector('[data-slot="module-envelope-dot"]')).toBeNull()
  })

  it('draws an AD with two stages: the peak sets Attack, the end Decay on the floor, two curves', () => {
    const change = vi.fn()
    const curve = (id: string, label: string): ModulePanelControl => ({ id, label, value: 0, defaultValue: 0, min: -100, max: 100, step: 1, precision: 0 })
    const stages = [
      stage('fAttack', 'Attack', 5, 1, 5000, { log: true, onValueChange: (v: number) => change('fAttack', v) }),
      stage('fDecay', 'Decay', 400, 6, 10000, { log: true, onValueChange: (v: number) => change('fDecay', v) }),
    ] as const
    const env: ModulePanelEnvelope = { stages, curves: [curve('fAttackCurve', 'Attack curve'), curve('fDecayCurve', 'Decay curve')] }
    const { container, rerender } = render(<ModuleEnvelope envelope={env} />)
    place(container)
    const point = (name: string) => container.querySelector(`[data-point="${name}"]`) as HTMLElement
    expect(container.querySelectorAll('[data-slot="module-envelope-point"]')).toHaveLength(2)
    expect(point('end')).toBeNull()
    // Each stage takes half the width; the end sits on the floor (the graph's bottom, 35 px).
    expect(parseFloat(point('peak').style.left) + 12).toBeCloseTo(143 * Math.log(5) / Math.log(5000), 1)
    expect(parseFloat(point('corner').style.top) + 12).toBeCloseTo(35, 5)
    expect(container.querySelectorAll('[data-slot="module-envelope-curve"]')).toHaveLength(2)
    expect(container.querySelectorAll('[data-slot="module-envelope-cell"]')).toHaveLength(2)
    // Dragging the end moves Decay only, along its half.
    fireEvent.pointerDown(point('corner'), { clientX: 143 + 143, clientY: 0 })
    fireEvent.pointerUp(window)
    expect(change.mock.calls).toEqual([['fDecay', 10000]])
    // The dot runs on after the key is let go, and ends with the decay.
    rerender(<ModuleEnvelope envelope={{ ...env, note: { t: 0.2, off: 0.01 } }} />)
    expect(container.querySelector('[data-slot="module-envelope-dot"]')).not.toBeNull()
    rerender(<ModuleEnvelope envelope={{ ...env, note: { t: 0.5, off: 0.01 } }} />)
    expect(container.querySelector('[data-slot="module-envelope-dot"]')).toBeNull()
  })
})

describe('ModulePanel: an instrument\'s groups', () => {
  const env: ModulePanelEnvelope = {
    stages: [
      { id: 'attack', label: 'Attack', value: 5, min: 1, max: 5000, log: true },
      { id: 'decay', label: 'Decay', value: 300, min: 1, max: 5000, log: true },
      { id: 'sustain', label: 'Sustain', value: 100, min: 0, max: 100, tag: 'Y' },
      { id: 'release', label: 'Release', value: 200, min: 1, max: 10000, log: true },
    ],
  }

  it('draws the envelope above the group\'s knobs, and keeps its stages\' tags when folded', () => {
    const { container, getByRole, rerender } = render(
      <ModulePanel name="Subtractive synth" groups={[{ id: 'amp', title: 'Amp', envelope: env, controls: [{ id: 'level', label: 'Level', value: 0, min: -60, max: 6 }] }]} />,
    )
    const group = getByRole('group', { name: 'Amp' })
    expect(group.querySelector('[data-slot="module-envelope"]')).not.toBeNull()
    expect(group.querySelectorAll('[data-slot="module-panel-control"]')).toHaveLength(1)
    rerender(<ModulePanel name="Subtractive synth" groups={[{ id: 'amp', title: 'Amp', envelope: env, collapsible: true, controls: [] }]} />)
    expect(container.querySelector('[data-slot="module-panel-group-tag"]')?.textContent).toBe('Y')
  })

  it('shows a hint under the choices, and holds a fixed width', () => {
    const { getByRole, getByText } = render(
      <ModulePanel name="Subtractive synth" groups={[{ id: 'mod', title: 'Mod wheel', width: 236, hint: 'At rest the LFO plays at 50 %.', controls: [] }]} />,
    )
    expect(getByText('At rest the LFO plays at 50 %.')).toBeTruthy()
    expect(getByRole('group', { name: 'Mod wheel' }).style.width).toBe('236px')
  })

  it('locks a structural control while a voice plays, with its padlock', () => {
    const groups = [{ id: 'voice', title: 'Voice', controls: [{ id: 'polyphony', label: 'Voices', kind: 'box' as const, value: 8, min: 1, max: 16, step: 1, structural: true }] }]
    const { container, rerender } = render(<ModulePanel name="Subtractive synth" groups={groups} />)
    const cell = () => container.querySelector('[data-slot="module-panel-control"]') as HTMLElement
    expect(cell().querySelector('[data-hint]')).toBeNull()
    rerender(<ModulePanel name="Subtractive synth" groups={groups} playing />)
    expect(cell().querySelector('[data-hint]')!.getAttribute('data-hint')).toBe('Voices · locked while a voice plays')
  })
})


describe('ModulePanel: a mode grid', () => {
  const onOff = (label: string, value = 'off', onValueChange = vi.fn()) => ({
    label, value, toggle: true, enable: true, onValueChange,
    options: [{ value: 'off', label: `${label} · off`, text: label }, { value: 'on', label: `${label} · on`, text: label }],
  })
  const utility = (onChannel = vi.fn()): ModulePanelGroup[] => [{
    id: 'utility', title: 'Utility', modeGrid: 2,
    modes: [
      { label: 'Mode', value: 'stereo', options: [{ value: 'stereo', label: 'Mode · Stereo', text: 'Stereo' }, { value: 'ms', label: 'Mode · Mid/Side', text: 'Mid/Side' }], onValueChange: vi.fn() },
      onOff('Ø L'), onOff('Ø R'),
      { label: 'Channel', value: 'stereo', menu: true, options: ['stereo', 'left', 'right', 'swap'].map(value => ({ value, label: `Channel · ${value}`, text: value })), onValueChange: onChannel },
      onOff('Mono'),
    ],
    controls: [],
  }]

  it('lays the switches in equal columns: a set of buttons a cell per option, a toggle or a menu one cell', () => {
    const { container, getByRole } = render(<ModulePanel name="Utility" groups={utility()} />)
    const grid = container.querySelector('[data-slot="module-panel-mode-grid"]') as HTMLElement
    expect(grid.style.gridTemplateColumns).toBe('repeat(2, minmax(0, 1fr))')
    const cells = Array.from(grid.children) as HTMLElement[]
    expect(cells.map(cell => cell.style.gridColumn)).toEqual(['span 2', 'span 1', 'span 1', 'span 1', 'span 1'])
    expect(getByRole('button', { name: /^Ø L · off/ }).className).toContain('w-full')
    expect(getByRole('button', { name: /^Channel: / }).className).toContain('w-full')
  })

  it('keeps a set of more options than columns one cell per option, and shows a held set\'s padlock', () => {
    const wide: ModulePanelGroup[] = [{
      id: 'g', title: 'G', modeGrid: 2, controls: [],
      modes: [
        { label: 'Channel', value: 'stereo', options: ['stereo', 'left', 'right', 'swap'].map(value => ({ value, label: `Channel · ${value}`, text: value })), onValueChange: vi.fn() },
        { ...onOff('Mono'), locked: true, lockNote: 'fixed here' },
      ],
    }]
    const { container } = render(<ModulePanel name="Utility" groups={wide} />)
    const [channel, mono] = Array.from(container.querySelector('[data-slot="module-panel-mode-grid"]')!.children) as HTMLElement[]
    expect(channel.style.gridColumn).toBe('span 2')
    expect((channel.querySelector('[role="radiogroup"]') as HTMLElement).style.gridTemplateColumns).toBe('repeat(2, minmax(0, 1fr))')
    expect(mono.querySelector('[data-slot="module-panel-lock"]')).not.toBeNull()
  })

  it('leaves a group without it in one row', () => {
    const { container } = render(<ModulePanel name="Distortion" groups={groups()} />)
    expect(container.querySelector('[data-slot="module-panel-mode-grid"]')).toBeNull()
  })
})

describe('a page too tall for a short drawer (compact)', () => {
  const knob = (id: string) => ({ id, label: id, value: 0, min: 0, max: 1 })
  const box = (id: string) => ({ kind: 'box' as const, control: { ...knob(id), kind: 'box' as const } })
  const sources = (): ModulePanelGroup[] => [{
    id: 'osc', title: 'Oscillators', controls: [], strip: 'top', tabs: true, width: 336,
    table: { columns: [{ caption: 'Detune' }, { caption: 'Gain' }], rows: [{ label: '1', cells: [box('detune1'), box('gain1')] }] },
    pages: [{ title: 'Oscillators', controls: ['pos1', 'fx1', 'pos2', 'fx2'].map(knob), compact: { under: 352, cols: 2, beside: true } }],
  }]

  it('puts the knobs beside the table, two columns, in a drawer under its height', () => {
    const { container } = render(<ModulePanel name="Wavetable" drawerHeight={240} groups={sources()} />)
    const beside = container.querySelector('[data-slot="module-panel-beside"]')!
    expect(beside).not.toBeNull()
    expect(beside.querySelector('[data-slot="module-rows"]')).not.toBeNull()
    expect(beside.querySelectorAll('[data-slot="module-panel-control"][data-kind="knob"]')).toHaveLength(4)
    // The group is wider by the two knob columns and the gap before them.
    expect((container.querySelector('[data-slot="module-panel-group"]') as HTMLElement).style.width).toBe(`${336 + 12 + 2 * 64 + 10}px`)
  })

  it('keeps one width on every tab, whichever page has the side layout', () => {
    const two = (page: number): ModulePanelGroup[] => [{ ...sources()[0], page, onPageChange: vi.fn(), pages: [sources()[0].pages![0], { title: 'Plain', controls: [knob('gain')] }] }]
    const { container, rerender } = render(<ModulePanel name="Wavetable" drawerHeight={240} groups={two(0)} />)
    const width = () => (container.querySelector('[data-slot="module-panel-group"]') as HTMLElement).style.width
    const first = width()
    rerender(<ModulePanel name="Wavetable" drawerHeight={240} groups={two(1)} />)
    expect(container.querySelector('[data-slot="module-panel-beside"]')).toBeNull()
    expect(width()).toBe(first)
  })

  it('leaves the knobs under a scrolling table, in a centred group, and with columns that are no whole number', () => {
    const base = sources()[0]
    const cases: ModulePanelGroup[] = [
      { ...base, table: { ...base.table!, scroll: true } },
      { ...base, center: { row: 77 } },
      { ...base, pages: [{ ...base.pages![0], compact: { under: 352, cols: 0, beside: true } }] },
    ]
    for (const group of cases) {
      const { container, unmount } = render(<ModulePanel name="Wavetable" drawerHeight={240} groups={[group]} />)
      expect(container.querySelector('[data-slot="module-panel-beside"]')).toBeNull()
      expect((container.querySelector('[data-slot="module-panel-group"]') as HTMLElement).style.width).toBe('336px')
      unmount()
    }
  })

  it('lays a page without a table in its compact columns, under the drawer height it names', () => {
    const filter = (): ModulePanelGroup[] => [{
      id: 'filter', title: 'Filter', controls: [], strip: 'top', tabs: true, width: 206,
      pages: [{ title: 'Filter', cols: 1, controls: [knob('cutoff'), knob('resonance')], compact: { under: 296, cols: 2 } }],
    }]
    const columns = (drawerHeight: number) => {
      const { container, unmount } = render(<ModulePanel name="Wavetable" drawerHeight={drawerHeight} groups={filter()} />)
      const grid = (container.querySelector('[data-slot="module-panel-control"]')!.parentElement as HTMLElement).style.gridTemplateColumns
      unmount()
      return grid
    }
    expect(columns(240)).toContain('repeat(2,')
    expect(columns(328)).toContain('repeat(1,')
  })

  it('hides a centred group\'s hint in a drawer too short for its line', () => {
    const centred = (): ModulePanelGroup[] => [{
      id: 'mod', title: 'Mod sources', controls: [], strip: 'top', tabs: true, width: 322, center: { row: 77 },
      pages: [{ title: 'Amp', hint: 'Drag a point.', controls: [knob('velocity')] }],
    }]
    const hint = (drawerHeight?: number) => {
      const { container, unmount } = render(<ModulePanel name="Wavetable" drawerHeight={drawerHeight} groups={centred()} />)
      const found = !!container.querySelector('[data-slot="module-panel-group-hint"]')
      unmount()
      return found
    }
    expect(hint(240)).toBe(false)
    expect(hint(295)).toBe(false)
    expect(hint(296)).toBe(true)
    expect(hint(368)).toBe(true)
    expect(hint()).toBe(true)
  })

  it('keeps the knobs under the table from that height up, and without a drawer height', () => {
    for (const drawerHeight of [352, 368, undefined]) {
      const { container, unmount } = render(<ModulePanel name="Wavetable" drawerHeight={drawerHeight} groups={sources()} />)
      expect(container.querySelector('[data-slot="module-panel-beside"]')).toBeNull()
      expect((container.querySelector('[data-slot="module-panel-group"]') as HTMLElement).style.width).toBe('336px')
      unmount()
    }
  })
})

describe('ModulePanel · a menu control', () => {
  const rate = (patch: Partial<ModulePanelControl> = {}, menu: Partial<NonNullable<ModulePanelControl['menu']>> = {}): ModulePanelGroup[] => [{
    id: 'play', title: 'Play',
    controls: [{ id: 'rate', label: 'Rate', kind: 'menu', value: 0, min: 0, max: 1, menu: { text: '1/16', sub: 'I · Kick', content: <div>the list</div>, ...menu }, ...patch }],
  }]

  it('closes its list and tells the host when it turns locked, and opens on a press again once free', () => {
    const onOpenChange = vi.fn()
    const view = render(<ModulePanel name="Step sequencer" groups={rate({}, { open: true, onOpenChange })} />)
    expect(view.baseElement.textContent).toContain('the list')
    view.rerender(<ModulePanel name="Step sequencer" readOnly groups={rate({}, { open: true, onOpenChange })} />)
    expect(view.baseElement.textContent).not.toContain('the list')
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(false)
    // Held still, a new render tells the host nothing more; free again, a press opens it.
    view.rerender(<ModulePanel name="Step sequencer" readOnly groups={rate({}, { open: false, onOpenChange })} />)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    view.rerender(<ModulePanel name="Step sequencer" groups={rate({}, { open: false, onOpenChange })} />)
    fireEvent.click(view.getByLabelText('Rate · I · Kick'))
    expect(onOpenChange).toHaveBeenLastCalledWith(true)
  })

  it('reads "n/a" when it does not apply, never its live words', () => {
    const { getByText, queryByText } = render(<ModulePanel name="Step sequencer" groups={rate({ na: true })} />)
    expect(getByText('n/a')).toBeTruthy()
    expect(queryByText('I · Kick')).toBeNull()
  })
})
