import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { OrbiterEntityCard, readOrbiterArchitecture, type OrbiterModuleCatalog } from '../src/react'

const modules: OrbiterModuleCatalog = {
  'ps.analog': { kind: 'instrument', plays: 'notes', params: { f1Cutoff: 'Cutoff' } },
  'ps.sampler': { kind: 'instrument', plays: 'track', params: {} },
}
const themeColors = () => ({ primary: '#fff', secondary: '#000', highlight: '#0f0' })

const session = (moduleId: string, axes: Record<string, unknown> = {}) => ({
  orbiterSession: {
    bodies: {
      world: { dimensions: [{ id: 'I', sound: { rack: [{ slotId: 'world.I.sound.0', moduleId }] }, axes }] },
      moon: { dimensions: [{ id: 'I', enabled: false, sound: { rack: [{ slotId: 'm', moduleId }] } }] },
    },
  },
})

describe('readOrbiterArchitecture', () => {
  it('reads what World I plays and names an unnamed axis after what it drives', () => {
    const arch = readOrbiterArchitecture(
      session('ps.analog', {
        x: { mappings: [{ module: 'world.I.sound.0', parameter: 'f1Cutoff' }, { module: 'world.I.sound.0', parameter: 'drift' }] },
        y: { name: ' Sky ' },
      }),
      { modules, themeColors }
    )
    expect(arch?.plays).toBe('notes')
    // A switched-off dimension is no part of how it is built.
    expect(arch?.bodies.map((b) => b.id)).toEqual(['world'])
    expect(arch?.bodies[0].dimensions[0].axes).toEqual({ x: 'Cutoff +1', y: 'Sky', z: null })
    expect(arch?.bodies[0].dimensions[0].colors).toEqual({ primary: '#fff', secondary: '#000' })
  })

  it('says an Orbiter whose World I plays an audio plays audio', () => {
    expect(readOrbiterArchitecture(session('ps.sampler'), { modules, themeColors })?.plays).toBe('audio')
  })

  it('is null for a release that kept no session', () => {
    expect(readOrbiterArchitecture({}, { modules, themeColors })).toBeNull()
  })
})

describe('OrbiterEntityCard', () => {
  const props = {
    name: 'Fern',
    cover: <div />,
    description: 'Grows slowly.',
    plays: { value: 'notes' as const, label: 'Notes' },
    load: { total: 40, step: 'light' as const, label: 'Light', hint: 'Asks little.' },
  }

  it('folds its details while browsing', () => {
    render(
      <OrbiterEntityCard
        {...props}
        fold={{ expanded: false, onExpandedChange: () => {}, expandLabel: 'Show details', collapseLabel: 'Hide details' }}
      />
    )
    expect(screen.queryByText('Grows slowly.')).toBeNull()
    expect(screen.getByRole('button', { name: 'Show details' })).toBeTruthy()
    expect(screen.getByText('Notes')).toBeTruthy()
  })

  it('opens its details in place, the flask at the end of the label row', () => {
    render(
      <OrbiterEntityCard
        {...props}
        fold={{ expanded: true, onExpandedChange: () => {}, expandLabel: 'Show details', collapseLabel: 'Hide details' }}
      />
    )
    expect(screen.getByText('Grows slowly.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Hide details' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Light' })).toBeTruthy()
  })
})
