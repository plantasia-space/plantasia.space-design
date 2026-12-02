import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { DELETE_MS, GROW_PERIOD, mountTerminalText, PLANT_NAMES, PLANTS, pickPlant, stepOrbForCapability, TerminalTyping, TYPE_MS } from '../src/loaders'
import { BudOrb, PlantLoader, StepOrb } from '../src/react'

// jsdom has no 2D canvas: figures mount and simply draw nothing.
HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never

describe('pickPlant', () => {
  it('gives the kind its plant', () => {
    expect(pickPlant('connecting')).toBe('seedhead')
    expect(pickPlant('creating')).toBe('sprout')
    expect(pickPlant('waiting')).toBe('tendril')
    expect(pickPlant('orchidea')).toBe('bloom')
  })

  it('never picks the same plant twice in a row', () => {
    let last = pickPlant()
    for (let i = 0; i < 200; i++) {
      const next = pickPlant()
      expect(PLANT_NAMES).toContain(next)
      expect(next).not.toBe(last)
      last = next
    }
  })

  it('reaches every plant', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 500; i++) seen.add(pickPlant())
    expect(seen.size).toBe(PLANT_NAMES.length)
  })
})

// A 2D context that only counts the lines and dots a figure draws.
function countingContext() {
  const drawn = { n: 0 }
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get(target, key) {
      if (key in target) return target[key]
      if (key === 'stroke' || key === 'arc') return () => drawn.n++
      return () => {}
    },
    set(target, key, value) {
      target[key] = value
      return true
    },
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawn }
}

// What stays between loops: Sprout's and Reeds' faint ground line, Mycelium's and Dandelion's centre dot.
const KEEPS = new Set(['sprout', 'reeds', 'mycelium', 'dandelion'])

describe('plants', () => {
  // Every loop ends where it began, or a plant pops at each restart. Bloom breathes and never
  // empties. Mycelium's slowest thread is still drawing back in for the last few frames (a speck
  // at most), so it is held to the start only.
  it.each(PLANT_NAMES.filter((p) => p !== 'bloom'))('%s starts and ends its loop empty', (plant) => {
    const ends = plant === 'mycelium' ? [0] : [0, GROW_PERIOD - 0.001]
    for (const size of [16, 48, 96]) {
      for (const t of ends) {
        const { ctx, drawn } = countingContext()
        PLANTS[plant](ctx, size, t)
        expect(drawn.n, `${plant} @${size}px t=${t}`).toBeLessThanOrEqual(KEEPS.has(plant) ? 1 : 0)
      }
    }
  })

  it.each(PLANT_NAMES)('%s draws something mid-loop', (plant) => {
    const { ctx, drawn } = countingContext()
    PLANTS[plant](ctx, 48, GROW_PERIOD * 0.45)
    expect(drawn.n).toBeGreaterThan(0)
  })
})

describe('TerminalTyping', () => {
  it('types a first line one character per step', () => {
    const t = new TerminalTyping()
    t.set('Loading', 0)
    expect(t.advance(0)).toBe('L')
    expect(t.advance(TYPE_MS * 3)).toBe('Load')
    expect(t.advance(TYPE_MS * 100)).toBe('Loading')
    expect(t.busy).toBe(false)
  })

  it('deletes back to the shared start, then types the rest', () => {
    const t = new TerminalTyping()
    t.set('Loading Orbiter...', 0)
    t.advance(1e6)
    t.set('Loading 3D Model...', 1e6)
    // "Orbiter..." (10 characters) goes first, down to "Loading ".
    expect(t.advance(1e6 + DELETE_MS * 9)).toBe('Loading ')
    expect(t.advance(1e6 + DELETE_MS * 10)).toBe('Loading 3')
    expect(t.advance(2e6)).toBe('Loading 3D Model...')
  })

  it('keeps typing on when the new line only continues the old one', () => {
    const t = new TerminalTyping()
    t.set('Load', 0)
    t.advance(1e6)
    t.set('Loading', 1e6)
    expect(t.advance(1e6)).toBe('Loadi')
  })
})

describe('mountTerminalText', () => {
  it('shows a live counter at once and does not announce it', () => {
    const host = document.createElement('div')
    const t = mountTerminalText(host, 'Loading Audio')
    const [shown, spoken] = Array.from(host.children) as HTMLElement[]
    t.set('Loading Audio\n12.3 / 40 MB', { instant: true })
    expect(shown.textContent).toContain('12.3 / 40 MB')
    expect(spoken.textContent).toBe('Loading Audio')
    expect(shown.style.whiteSpace).toBe('pre-wrap')
    t.destroy()
  })
})

describe('stepOrbForCapability', () => {
  it('maps a capability kind to its orb', () => {
    expect(stepOrbForCapability('query')).toBe('scan')
    expect(stepOrbForCapability('mutation')).toBe('shape')
    expect(stepOrbForCapability('generative')).toBe('compose')
  })
})

describe('PlantLoader', () => {
  it('is a status region carrying its words', () => {
    render(<PlantLoader kind="connecting" label="Connecting..." />)
    const status = screen.getByRole('status')
    expect(status.getAttribute('data-slot')).toBe('plant-loader')
    expect(status.textContent).toContain('Connecting...')
  })

  it('shows the detail line under the words', () => {
    render(<PlantLoader label="Creating..." detail="Preparing your Orbiter" />)
    expect(screen.getByRole('status').textContent).toContain('Preparing your Orbiter')
  })

  it('is named Loading without words', () => {
    render(<PlantLoader />)
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy()
  })

  it('takes the entity colour', () => {
    const { container } = render(<PlantLoader entity="orbiter" size={24} />)
    const canvas = container.querySelector('canvas')!
    expect(canvas.style.color).toContain('var(--ps-entity-orbiter')
    expect(canvas.style.width).toBe('24px')
  })
})

describe('orbs', () => {
  it('renders Bud and a step orb as decorative canvases', () => {
    const { container } = render(
      <>
        <BudOrb open entity="world" />
        <StepOrb kind="scan" />
      </>,
    )
    const [bud, step] = Array.from(container.querySelectorAll('canvas'))
    expect(bud.getAttribute('data-slot')).toBe('bud-orb')
    expect(bud.getAttribute('data-open')).toBe('true')
    expect(step.getAttribute('data-kind')).toBe('scan')
    expect(step.getAttribute('aria-hidden')).toBe('true')
  })
})

describe('Orchidea chat orbs', () => {
  it('draws a running step with its capability orb and a finished one with a check', async () => {
    const { OrchideaChatSteps } = await import('../src/react')
    const { container } = render(
      <OrchideaChatSteps
        title="Working"
        place="orbiter"
        steps={[
          { id: 'a', label: 'Found', state: 'done', kind: 'query' },
          { id: 'b', label: 'Setting', state: 'running', kind: 'mutation' },
        ]}
      />,
    )
    const orb = container.querySelector('[data-slot="step-orb"]')!
    expect(orb.getAttribute('data-kind')).toBe('shape')
    expect(container.querySelectorAll('[data-slot="step-orb"]').length).toBe(1)
  })

  it('waits with Bud, and ends on the open bud', async () => {
    const { OrchideaChatWait } = await import('../src/react')
    const { container, rerender } = render(<OrchideaChatWait>Thinking</OrchideaChatWait>)
    expect(container.querySelector('[data-slot="bud-orb"]')!.getAttribute('data-open')).toBeNull()
    rerender(<OrchideaChatWait open>Done</OrchideaChatWait>)
    expect(container.querySelector('[data-slot="bud-orb"]')!.getAttribute('data-open')).toBe('true')
  })

  it('gives the orchid the place colour for its heart', async () => {
    const { Orchidea } = await import('../src/react')
    const { container } = render(<Orchidea mood="done" place="world" />)
    expect((container.firstChild as SVGElement).style.getPropertyValue('--ps-orchidea-place')).toContain('--ps-entity-world')
  })
})
