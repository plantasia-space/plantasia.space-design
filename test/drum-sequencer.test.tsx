import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render } from '@testing-library/react'
import {
  DrumSequencerModule, DrumSequencerScreen, DrumSequencerSurface, drumEuclid, drumTuning, drumTrack, euclidTrack, mutateTrack, withBeatBars, withDrumBeat, withDrumBeatName, withDrumCell, withDrumTrack,
  type DrumPattern, type DrumSequencerControl, type DrumSequencerProps, type DrumVoice,
} from '../src/react/module-components'

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

// jsdom lays nothing out: the screen reads its box's size, so give it the drawer's Full screen (or the size a test sets).
const screenBox = { w: 492, h: 328 }
for (const [prop, of] of [['clientWidth', 'w'], ['clientHeight', 'h']] as const) {
  Object.defineProperty(HTMLElement.prototype, prop, {
    configurable: true,
    get(this: HTMLElement) { return this.dataset.slot === 'drum-sequencer-screen' ? screenBox[of] : 0 },
  })
}

const EMPTY: DrumPattern = { v: 1, beats: [] }
/** The drawer's module with its folding right column (knobs, Generate) opened, as a user would. */
const renderOpen = (ui: React.ReactElement) => {
  const result = render(ui)
  const tab = result.container.querySelector<HTMLElement>('[data-slot=drum-side-tab]')
  if (tab) fireEvent.click(tab)
  return result
}
/** The control whose tooltip hint matches. */
const byHint = (hint: RegExp | string) => [...document.querySelectorAll<HTMLElement>('[data-hint]')].find((e) => (typeof hint === 'string' ? e.dataset.hint === hint : hint.test(e.dataset.hint ?? '')))
const voices: DrumVoice[] = Array.from({ length: 32 }, (_, i) => ({ name: `V${i + 1}`, note: 36 + i, gate: 1, level: 100, muted: false }))
const props = (patch: Partial<DrumSequencerProps> = {}): DrumSequencerProps => ({
  pads: 16, pattern: EMPTY, beat: 1, voices, swing: 50, human: 0, roll: false, rollRate: 2, tuneBase: 0, tuneSpread: 1,
  strips: [{ type: 'beatRoll', amount: 0 }, { type: 'density', amount: 0 }], ...patch,
})

describe('drum pattern edits', () => {
  it('sets and clears a cell, keeping hits sorted by voice then step', () => {
    let p = withDrumCell(EMPTY, 0, 2, 5, [2, 5, 100, 100, 1, 0])
    p = withDrumCell(p, 0, 0, 9, [0, 9, 90, 100, 1, 0])
    expect(p.beats[0].hits).toEqual([[0, 9, 90, 100, 1, 0], [2, 5, 100, 100, 1, 0]])
    expect(withDrumCell(p, 0, 2, 5, null).beats[0].hits).toEqual([[0, 9, 90, 100, 1, 0]])
  })

  it('fills the beats before an edited one with empty beats', () => {
    const p = withDrumCell(EMPTY, 3, 0, 0, [0, 0, 100, 100, 1, 0])
    expect(p.beats.map((b) => b.hits.length)).toEqual([0, 0, 0, 1])
  })

  it('spreads Euclid onsets evenly and writes them in every bar', () => {
    expect(drumEuclid(4, 16, 0).map((on, i) => (on ? i : -1)).filter((i) => i >= 0)).toEqual([0, 4, 8, 12])
    expect(drumEuclid(3, 8, 0).filter(Boolean).length).toBe(3)
    expect(euclidTrack(1, 2, { hits: 4, rotate: 0, chance: 80, velocity: 110 }).map((h) => h[1])).toEqual([0, 4, 8, 12, 16, 20, 24, 28])
  })

  it('replaces one voice\'s track and keeps a shorter beat\'s hits for a longer one', () => {
    const p = withDrumTrack(withDrumCell(EMPTY, 0, 1, 3, [1, 3, 100, 100, 1, 0]), 0, 0, [[9, 2, 100, 100, 1, 0]])
    expect(p.beats[0].hits).toEqual([[0, 2, 100, 100, 1, 0], [1, 3, 100, 100, 1, 0]])
    const long = withDrumCell(withBeatBars(EMPTY, 0, 2), 0, 0, 20, [0, 20, 100, 100, 1, 0])
    expect(withBeatBars(long, 0, 1).beats[0].hits).toHaveLength(1)
  })

  it('mutates by moving hits a step and adding ghost notes, never past the beat', () => {
    const track = drumTrack(withDrumTrack(EMPTY, 0, 0, [[0, 0, 100, 100, 1, 0], [0, 8, 100, 100, 1, 0]]), 0, 0)
    const sequence = [0, 0.9, 0.99, 0.0, 0.9]
    let i = 0
    const out = mutateTrack(track, 16, 1, () => sequence[i++ % sequence.length])
    expect(out.length).toBeGreaterThanOrEqual(2)
    expect(out.every((h) => h[1] >= 0 && h[1] < 16)).toBe(true)
  })
})

describe('a hit\'s tune', () => {
  it('rides along a paste and a move, and a hit without one stays six long', () => {
    const p = withDrumCell(EMPTY, 0, 3, 4, [3, 4, 90, 100, 1, 0, 5])
    expect(p.beats[0].hits).toEqual([[3, 4, 90, 100, 1, 0, 5]])
    expect(withDrumTrack(p, 0, 7, p.beats[0].hits).beats[0].hits).toContainEqual([7, 4, 90, 100, 1, 0, 5])
    expect(withDrumCell(EMPTY, 0, 0, 0, [0, 0, 100, 100, 1, 0, 0]).beats[0].hits[0]).toHaveLength(6)
  })
})

describe('hints', () => {
  it('names what each pad function does, for the host\'s tooltips (no browser title)', () => {
    renderOpen(<DrumSequencerModule {...props()} />)
    for (const f of ['Beats', 'Mutes', 'Sound', 'Steps', 'Tunings']) expect(byHint(new RegExp(`^${f}: the pads`))).toBeDefined()
    expect(document.querySelectorAll('[data-slot=drum-sequencer] button[title]').length).toBe(0)
  })
})

describe('Roll', () => {
  it('is Beat roll in Beats and Mutes, a held pad\'s roll in the notes\' functions', () => {
    const onRollChange = vi.fn()
    const onBeatRollChange = vi.fn()
    const { getByText } = renderOpen(<DrumSequencerModule {...props({ onRollChange, onBeatRollChange })} />)
    fireEvent.click(getByText('Beats'))
    fireEvent.click(byHint(/^The beat repeats/)!)
    expect(onBeatRollChange).toHaveBeenCalledWith(true)
    fireEvent.click(getByText('Steps'))
    expect(byHint(/^The beat repeats/)).toBeUndefined()
    fireEvent.click(byHint('A held pad repeats at the roll rate')!)
    expect(onRollChange).toHaveBeenCalledWith(true)
  })
})

describe('a beat waiting for the launch grid', () => {
  it('counts down the beats left on its pad, a number alone', () => {
    const { getByText } = renderOpen(<DrumSequencerModule {...props({ beat: 1, queuedBeat: 3, queuedBeats: 3 })} />)
    fireEvent.click(getByText('Beats'))
    const pad = byHint(/^Beat 3 · waiting/)!
    expect(pad.textContent).toBe('Beat 33')
    expect(pad.className).toContain('animate-pulse')
  })
})

describe('Record', () => {
  it('tells the host the voice and tune a Tunings pad plays', () => {
    const onPadNote = vi.fn()
    const { getByText, getAllByRole } = renderOpen(<DrumSequencerModule {...props({ onPadNote, tuneBase: 0, tuneSpread: 1 })} />)
    fireEvent.click(getByText('Tunings'))
    const pad = getAllByRole('button').find((b) => b.dataset.hint?.startsWith('V1 +2 st'))!
    fireEvent.pointerDown(pad)
    expect(onPadNote).toHaveBeenCalledWith(expect.objectContaining({ down: true, voice: 0, tune: 2, key: 36 }))
  })

  it('sends the voice\'s own key whatever the pad\'s tune, so a kit keeps its drum', () => {
    const onPadNote = vi.fn()
    const { getByText, getAllByRole } = renderOpen(<DrumSequencerModule {...props({ onPadNote, tuneBase: 5, tuneSpread: 3 })} />)
    fireEvent.click(getByText('Tunings'))
    for (const pad of getAllByRole('button').filter((b) => / st, .* tap to play$/.test(b.dataset.hint ?? ''))) fireEvent.pointerDown(pad)
    expect(onPadNote).toHaveBeenCalledTimes(16)
    expect(new Set(onPadNote.mock.calls.map(([note]) => note.key))).toEqual(new Set([36]))
  })

  it('draws no Arm of its own: the host draws it beside the power', () => {
    const { queryByText } = renderOpen(<DrumSequencerModule {...props({ armed: true })} />)
    expect(queryByText('Arm')).toBeNull()
  })
})

describe('hardware control (the surface)', () => {
  const surface = (patch: Partial<DrumSequencerProps> = {}) => {
    const control: { current: DrumSequencerControl | null } = { current: null }
    const view = render(<DrumSequencerSurface {...props({ control, targetProps: (id) => ({ 'data-target': id }), ...patch })} />)
    return { control, view, act: (id: string, value: number) => act(() => control.current!.act(id, value)) }
  }

  it('marks each control it can map by its id', () => {
    const { view } = surface()
    const ids = [...view.container.querySelectorAll('[data-target]')].map((e) => e.getAttribute('data-target'))
    for (const id of ['pad.1', 'pad.16', 'fn.voices', 'fn.mutes', 'roll', 'bank', 'soft.1', 'soft.4', 'softKey', 'swing', 'fx1.type', 'fx2.amount', 'fx1.latch', 'euclid', 'gen.hits', 'apply', 'mutate', 'undo']) {
      expect(ids).toContain(id)
    }
  })

  it('strikes a pad at the note\'s velocity and lets it go at 0', () => {
    const onPadNote = vi.fn()
    const { act: hw } = surface({ onPadNote })
    hw('pad.2', 90)
    expect(onPadNote).toHaveBeenLastCalledWith(expect.objectContaining({ down: true, voice: 1, strike: 90, key: 37 }))
    hw('pad.2', 0)
    expect(onPadNote).toHaveBeenLastCalledWith(expect.objectContaining({ down: false }))
  })

  it('acts on a press, not a release, and only where the pad function lets it', () => {
    const onRollChange = vi.fn()
    const { act: hw } = surface({ onRollChange })
    hw('roll', 127)
    hw('roll', 0)
    expect(onRollChange).toHaveBeenCalledTimes(1)
  })

  it('leaves a mute a toggle owns alone, from a MIDI pad too', () => {
    const onMuteChange = vi.fn()
    const { act: hw } = surface({ onMuteChange, driven: ['mute01'] })
    hw('fn.mutes', 127)
    hw('pad.1', 100)
    hw('pad.1', 0)
    hw('pad.2', 100)
    expect(onMuteChange).toHaveBeenCalledTimes(1)
    expect(onMuteChange).toHaveBeenCalledWith(1, true)
  })

  it('sounds an armed pad even with Audition off while it records (REC on, playing)', () => {
    const onPadNote = vi.fn()
    const { act: hw, view } = surface({ onPadNote, armed: true, recording: true, transport: { playing: true, tempo: 120, position: '1.1.1' } })
    fireEvent.click(view.getByText(/Audition: on/))
    hw('pad.3', 80)
    expect(onPadNote).toHaveBeenCalledWith(expect.objectContaining({ down: true, voice: 2, strike: 80 }))
  })

  it('keeps an armed pad silent with Audition off while REC is off: nothing is recorded then', () => {
    const onPadNote = vi.fn()
    const { act: hw, view } = surface({ onPadNote, armed: true, recording: false })
    fireEvent.click(view.getByText(/Audition: on/))
    hw('pad.3', 80)
    expect(onPadNote).not.toHaveBeenCalledWith(expect.objectContaining({ down: true }))
  })

  it('sweeps a knob live, then commits once it rests', () => {
    vi.useFakeTimers()
    const onValueChange = vi.fn()
    const { act: hw } = surface({ onValueChange })
    hw('swing', 127)
    expect(onValueChange).toHaveBeenLastCalledWith('swing', 75, false)
    act(() => { vi.advanceTimersByTime(300) })
    expect(onValueChange).toHaveBeenLastCalledWith('swing', 75, true)
    vi.useRealTimers()
  })
})

describe('DrumSequencerModule', () => {
  it('sets a step on a tap in Steps, as one commit', () => {
    const onPatternCommit = vi.fn()
    const { getByText, getByLabelText } = renderOpen(<DrumSequencerModule {...props({ onPatternCommit })} />)
    fireEvent.click(getByText('Steps'))
    const pad = getByLabelText('Step 3 · tap to set, hold to edit')
    fireEvent.pointerDown(pad)
    fireEvent.pointerUp(pad)
    expect(onPatternCommit).toHaveBeenCalledWith({ v: 1, beats: [{ bars: 1, hits: [[0, 2, 100, 100, 1, 0]] }] })
  })

  it('selects without toggling on a hold', () => {
    vi.useFakeTimers()
    const onPatternCommit = vi.fn()
    const pattern = withDrumCell(EMPTY, 0, 0, 2, [0, 2, 90, 100, 1, 0])
    // Folded at first: the hold opens the knobs it edits on.
    const { getByText, getByLabelText } = render(<DrumSequencerModule {...props({ pattern, onPatternCommit })} />)
    fireEvent.click(getByText('Steps'))
    const pad = getByLabelText('Step 3 · tap to set, hold to edit')
    fireEvent.pointerDown(pad)
    act(() => { vi.advanceTimersByTime(400) })
    fireEvent.pointerUp(pad)
    expect(onPatternCommit).not.toHaveBeenCalled()
    // The screen's first knob reads the held step: its velocity.
    const screen = document.querySelector('[data-slot=drum-screen]')!
    expect(screen.textContent).toContain('Velocity90')
    vi.useRealTimers()
  })

  it('plays a voice live from its pad, and picks a beat in Beats', () => {
    const onPadNote = vi.fn()
    const onBeatPick = vi.fn()
    const { getByLabelText, getByText } = renderOpen(<DrumSequencerModule {...props({ onPadNote, onBeatPick })} />)
    const kick = getByLabelText('V1 · tap to play')
    fireEvent.pointerDown(kick)
    fireEvent.pointerUp(kick)
    expect(onPadNote).toHaveBeenNthCalledWith(1, expect.objectContaining({ key: 36, down: true }))
    expect(onPadNote).toHaveBeenNthCalledWith(2, expect.objectContaining({ down: false }))
    fireEvent.click(getByText('Beats'))
    fireEvent.pointerDown(getByLabelText(/^Beat 3 ·/))
    expect(onBeatPick).toHaveBeenCalledWith(3)
  })

  it('undoes the last edit with one commit of the pattern before it', () => {
    const onPatternCommit = vi.fn()
    const { getByText, getByLabelText } = renderOpen(<DrumSequencerModule {...props({ onPatternCommit })} />)
    fireEvent.click(getByText('Steps'))
    const pad = getByLabelText('Step 1 · tap to set, hold to edit')
    fireEvent.pointerDown(pad)
    fireEvent.pointerUp(pad)
    fireEvent.click(getByText('Undo'))
    expect(onPatternCommit).toHaveBeenLastCalledWith(EMPTY)
  })

  it('copies a whole beat in Beats and pastes it into the beat picked next, while the first still plays', () => {
    const onPatternCommit = vi.fn()
    const pattern = withDrumBeat(EMPTY, 0, { bars: 2, hits: [[0, 0, 100, 100, 1, 0], [3, 20, 90, 100, 1, 0]] })
    const { getByText, rerender } = renderOpen(<DrumSequencerModule {...props({ pattern, onPatternCommit })} />)
    fireEvent.click(getByText('Beats'))
    fireEvent.click(getByText('Copy'))
    // Beat 2 picked while playing: it waits for the launch grid, and the editor edits it.
    rerender(<DrumSequencerModule {...props({ pattern, onPatternCommit, beat: 1, queuedBeat: 2 })} />)
    fireEvent.click(getByText('Paste'))
    expect(onPatternCommit).toHaveBeenLastCalledWith({ v: 1, beats: [pattern.beats[0], pattern.beats[0]] })
    fireEvent.click(getByText('Erase'))
    expect(onPatternCommit).toHaveBeenLastCalledWith({ v: 1, beats: [pattern.beats[0], { bars: 1, hits: [] }] })
  })

  it('copies only the voice row outside Beats', () => {
    const onPatternCommit = vi.fn()
    const pattern = withDrumBeat(EMPTY, 0, { bars: 1, hits: [[0, 0, 100, 100, 1, 0], [3, 4, 90, 100, 1, 0]] })
    const { getByText, rerender } = renderOpen(<DrumSequencerModule {...props({ pattern, onPatternCommit })} />)
    fireEvent.click(getByText('Steps'))
    fireEvent.click(getByText('Copy'))
    rerender(<DrumSequencerModule {...props({ pattern, onPatternCommit, queuedBeat: 2 })} />)
    fireEvent.click(getByText('Paste'))
    expect(onPatternCommit).toHaveBeenLastCalledWith({ v: 1, beats: [pattern.beats[0], { bars: 1, hits: [[0, 0, 100, 100, 1, 0]] }] })
  })

  it('applies Euclid from the Generate group to the selected voice', () => {
    const onPatternCommit = vi.fn()
    const { getByText } = renderOpen(<DrumSequencerModule {...props({ onPatternCommit })} />)
    fireEvent.click(getByText('Apply'))
    expect(onPatternCommit).toHaveBeenCalledWith({ v: 1, beats: [{ bars: 1, hits: euclidTrack(0, 1, { hits: 4, rotate: 0, chance: 100, velocity: 100 }) }] })
  })

  it('switches live Euclid on for the selected voice, and Apply bakes it into that voice and switches it off', () => {
    const onEuclidChange = vi.fn()
    const onPatternCommit = vi.fn()
    const { getByText, getByLabelText, rerender } = renderOpen(<DrumSequencerModule {...props({ onEuclidChange, onPatternCommit })} />)
    fireEvent.pointerDown(getByLabelText('V3 · tap to play'))
    fireEvent.click(getByText('Euclid'))
    expect(onEuclidChange).toHaveBeenCalledWith(true, 2)
    const euclid = { on: true, voice: 2, hits: 3, rotate: 0, chance: 100, mutate: 0 }
    rerender(<DrumSequencerModule {...props({ onEuclidChange, onPatternCommit, euclid })} />)
    fireEvent.click(getByText('Apply'))
    expect(onPatternCommit).toHaveBeenCalledWith({ v: 1, beats: [{ bars: 1, hits: euclidTrack(2, 1, { hits: 3, rotate: 0, chance: 100, velocity: 100 }) }] })
    expect(onEuclidChange).toHaveBeenLastCalledWith(false, 2)
  })

  it('leaves Euclid on when a toggle holds it, and offers no Mutate of the written row while it plays live', () => {
    const onEuclidChange = vi.fn()
    const euclid = { on: true, voice: 0, hits: 4, rotate: 0, chance: 100, mutate: 30 }
    const { getByText } = renderOpen(<DrumSequencerModule {...props({ onEuclidChange, onPatternCommit: vi.fn(), euclid, driven: ['euclid'] })} />)
    fireEvent.click(getByText('Apply'))
    expect(onEuclidChange).not.toHaveBeenCalled()
    expect((getByText('Mutate', { selector: 'button' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('keeps its own Generate values without a host', () => {
    const onPatternCommit = vi.fn()
    const { getByText, getByLabelText } = renderOpen(<DrumSequencerModule {...props({ onPatternCommit })} />)
    fireEvent.keyDown(getByLabelText('Hits'), { key: 'ArrowUp' })
    fireEvent.click(getByText('Apply'))
    expect(onPatternCommit).toHaveBeenCalledWith({ v: 1, beats: [{ bars: 1, hits: euclidTrack(0, 1, { hits: 5, rotate: 0, chance: 100, velocity: 100 }) }] })
  })

  it('lays the host badges over its mappable controls and switches, by parameter key', () => {
    const controls: string[] = []
    const switches: string[] = []
    renderOpen(<DrumSequencerModule {...props({
      controlOverlay: (control) => { controls.push(control.id); return <span>map</span> },
      switchOverlay: (target) => { if (target.kind === 'modes' && target.modes.id) switches.push(target.modes.id); return <span>map</span> },
    })} />)
    expect(new Set(controls)).toEqual(new Set(['fx1Amount', 'fx2Amount', 'euclidHits', 'euclidRotate', 'euclidChance', 'euclidMutate']))
    expect(switches.sort()).toEqual(['euclid', 'fx1Latch', 'fx2Latch', 'roll'])
  })

  it('lays a mute badge over each Mutes pad, by its key', () => {
    const switches: string[] = []
    const { getByText } = renderOpen(<DrumSequencerModule {...props({
      switchOverlay: (target) => { if (target.kind === 'modes' && target.modes.id) switches.push(target.modes.id); return <span>map</span> },
    })} />)
    switches.length = 0
    fireEvent.click(getByText('Mutes'))
    expect(switches.filter((id) => id.startsWith('mute'))).toEqual(Array.from({ length: 16 }, (_, i) => `mute${String(i + 1).padStart(2, '0')}`))
  })

  it('leaves a strip alone on a right-click: it is the host\'s menu', () => {
    const onStripAmountChange = vi.fn()
    const onControlMenu = vi.fn()
    const { getByLabelText } = renderOpen(<DrumSequencerModule {...props({ onStripAmountChange, onControlMenu })} />)
    fireEvent.pointerDown(getByLabelText('FX 1 amount'), { button: 2 })
    fireEvent.contextMenu(getByLabelText('FX 1 amount'))
    expect(onStripAmountChange).not.toHaveBeenCalled()
    expect(onControlMenu).toHaveBeenCalledWith(expect.objectContaining({ id: 'fx1Amount' }), expect.anything())
  })

  it('locks a strip an axis drives', () => {
    const onStripAmountChange = vi.fn()
    const { getByLabelText } = renderOpen(<DrumSequencerModule {...props({ onStripAmountChange, driven: ['fx1Amount'] })} />)
    fireEvent.pointerDown(getByLabelText('FX 1 amount'))
    expect(onStripAmountChange).not.toHaveBeenCalled()
  })

  it('names the voice and its note range in Tunings', () => {
    const { getByText, getAllByText } = renderOpen(<DrumSequencerModule {...props()} />)
    fireEvent.click(getByText('Tunings'))
    expect(getAllByText('V1 E0 … G1').length).toBe(1)
  })

  it('names an active strip on the screen', () => {
    const { getByText } = renderOpen(<DrumSequencerModule {...props({ strips: [{ type: 'beatRoll', amount: 60 }, { type: 'density', amount: 0 }] })} />)
    expect(getByText('FX1 Beat roll 1/8')).toBeTruthy()
  })
})

describe('DrumSequencerScreen', () => {
  it('draws the rows of the playing beat and live Euclid, and names the beat waiting and the strips', () => {
    const pattern = withDrumBeat(EMPTY, 0, { bars: 1, hits: [[0, 0, 100, 100, 1, 0], [4, 2, 90, 100, 1, 0]] })
    const { getByText, container } = render(<DrumSequencerScreen {...props({
      pattern, queuedBeat: 3, playhead: 2, euclid: { on: true, voice: 1, hits: 3, rotate: 0, chance: 100, mutate: 0 },
      strips: [{ type: 'stutter', amount: 50 }, { type: 'density', amount: 0 }],
    })} />)
    expect(getByText('01 → 03')).toBeTruthy()
    expect(getByText('Stutter').parentElement?.textContent).toBe('FX 1Stutter×5Latch')
    expect(['V1', 'V2', 'V5'].every((name) => getByText(name))).toBe(true)
    expect(container.querySelectorAll('[data-cell]').length).toBe(3 * 16)
    expect(container.querySelector('[data-slot=drum-sequencer-playhead]')).toBeTruthy()
  })

  it('picks a beat from its tile, and turns the page of eight with the bank switch', () => {
    const onBeatPick = vi.fn()
    const { getByLabelText, queryByLabelText } = render(<DrumSequencerScreen {...props({ onBeatPick })} />)
    fireEvent.click(getByLabelText('Beat 3'))
    expect(onBeatPick).toHaveBeenCalledWith(3)
    expect(queryByLabelText('Beat 9')).toBeNull()
    fireEvent.click(getByLabelText('Bank B: beats 9–16'))
    fireEvent.click(getByLabelText('Beat 9'))
    expect(onBeatPick).toHaveBeenLastCalledWith(9)
  })

  it('bends the notes while a strip is held, and lets it fall back to 0 unless latched', () => {
    const onStripAmountChange = vi.fn()
    const { getByLabelText, rerender } = render(<DrumSequencerScreen {...props({ onStripAmountChange })} />)
    fireEvent.pointerDown(getByLabelText('FX 1 amount'), { button: 0, clientY: 0 })
    expect(onStripAmountChange).toHaveBeenLastCalledWith(0, expect.any(Number), false)
    fireEvent.pointerUp(window)
    expect(onStripAmountChange).toHaveBeenLastCalledWith(0, 0, true)
    rerender(<DrumSequencerScreen {...props({ onStripAmountChange, latch: [false, true] })} />)
    fireEvent.pointerDown(getByLabelText('FX 2 amount'), { button: 0, clientY: 0, timeStamp: 5000 })
    fireEvent.pointerUp(window)
    expect(onStripAmountChange.mock.lastCall?.[0]).toBe(1)
    expect(onStripAmountChange.mock.lastCall?.[2]).toBe(true)
  })

  it('latches from the word in its caption, and steps the effect from its name', () => {
    const onLatchChange = vi.fn()
    const onStripTypeChange = vi.fn()
    const { getByLabelText, getByText } = render(<DrumSequencerScreen {...props({ onLatchChange, onStripTypeChange })} />)
    fireEvent.click(getByLabelText('FX 1 latch'))
    expect(onLatchChange).toHaveBeenCalledWith(0, true)
    fireEvent.click(getByText('Density'))
    expect(onStripTypeChange).toHaveBeenCalledWith(1, 'velocity')
  })

  it('mutes a voice from its name', () => {
    const onMuteChange = vi.fn()
    const pattern = withDrumBeat(EMPTY, 0, { bars: 1, hits: [[0, 0, 100, 100, 1, 0]] })
    const { getByLabelText } = render(<DrumSequencerScreen {...props({ pattern, onMuteChange })} />)
    fireEvent.click(getByLabelText('V1 · mute'))
    expect(onMuteChange).toHaveBeenCalledWith(0, true)
  })

  it('turns to the page of the beat playing or waiting', () => {
    const { getByLabelText, queryByLabelText, rerender } = render(<DrumSequencerScreen {...props({ onBeatPick: () => {} })} />)
    expect(getByLabelText('Beat 1')).toBeTruthy()
    rerender(<DrumSequencerScreen {...props({ onBeatPick: () => {}, queuedBeat: 12 })} />)
    expect(queryByLabelText('Beat 1')).toBeNull()
    expect(getByLabelText('Beat 12').dataset.waiting).toBe('true')
  })

  it('writes Swing once for a drag, and nothing for a tap', () => {
    const onValueChange = vi.fn()
    const { getByLabelText } = render(<DrumSequencerScreen {...props({ onValueChange })} />)
    fireEvent.pointerDown(getByLabelText('Swing'), { button: 0, clientY: 100 })
    fireEvent.pointerUp(window)
    expect(onValueChange).not.toHaveBeenCalled()
    fireEvent.pointerDown(getByLabelText('Swing'), { button: 0, clientY: 100 })
    fireEvent.pointerMove(window, { clientY: 60 })
    fireEvent.pointerUp(window)
    expect(onValueChange.mock.calls.filter((c) => c[2])).toEqual([['swing', 60, true]])
  })

  it('keeps the beat tiles at least 12 px tall in a small box', () => {
    screenBox.w = 359
    screenBox.h = 120
    try {
      const { getByLabelText } = render(<DrumSequencerScreen {...props()} />)
      expect(parseFloat(getByLabelText('Beat 1').style.height)).toBeGreaterThanOrEqual(12)
    } finally {
      screenBox.w = 492
      screenBox.h = 328
    }
  })

  it('keeps every part inside a very small box', () => {
    screenBox.w = 300
    screenBox.h = 50
    try {
      const { getByLabelText } = render(<DrumSequencerScreen {...props()} />)
      for (const label of ['FX 1 amount', 'FX 2 amount', 'Beat 1']) {
        const style = (getByLabelText(label).closest('[style*="top"]') as HTMLElement).style
        expect(parseFloat(style.top)).toBeGreaterThanOrEqual(0)
        expect(parseFloat(style.height) || 0).toBeGreaterThanOrEqual(0)
      }
    } finally {
      screenBox.w = 492
      screenBox.h = 328
    }
  })

  it('drops its captions in a box under 120 px and keeps its parts', () => {
    screenBox.w = 359
    screenBox.h = 95
    try {
      const { queryByText, getByLabelText } = render(<DrumSequencerScreen {...props()} />)
      expect(queryByText('Swing')).toBeNull()
      expect(getByLabelText('FX 1 amount')).toBeTruthy()
      expect(getByLabelText('Beat 1')).toBeTruthy()
    } finally {
      screenBox.w = 492
      screenBox.h = 328
    }
  })
})

describe('the drawer\'s screen', () => {
  it('opens its knobs while the host maps', () => {
    const mapping = render(<DrumSequencerModule {...props({ controlOverlay: () => null })} />)
    expect(mapping.container.querySelector('[data-slot=drum-screen]')).toBeTruthy()
  })

  it('folds its knobs and Generate behind a tab, and opens them on a tap', () => {
    const { container, getByText } = render(<DrumSequencerModule {...props()} />)
    expect(container.querySelector('[data-slot=drum-screen]')).toBeNull()
    fireEvent.click(container.querySelector<HTMLElement>('[data-slot=drum-side-tab]')!)
    expect(container.querySelector('[data-slot=drum-screen]')).toBeTruthy()
    expect(getByText('Euclid')).toBeTruthy()
  })

  it('only reads while the module is bypassed', () => {
    const onBeatPick = vi.fn()
    const onStripAmountChange = vi.fn()
    const { getByLabelText } = renderOpen(<DrumSequencerModule {...props({ onBeatPick, onStripAmountChange, disabled: true })} />)
    fireEvent.click(getByLabelText('Beat 2'))
    fireEvent.pointerDown(getByLabelText('FX 1 amount'), { button: 0 })
    expect(onBeatPick).not.toHaveBeenCalled()
    expect(onStripAmountChange).not.toHaveBeenCalled()
  })

  it('latches on its own when the host keeps no latch', () => {
    const { getByLabelText } = renderOpen(<DrumSequencerModule {...props()} />)
    fireEvent.click(getByLabelText('FX 1 latch'))
    expect(getByLabelText('FX 1 latch').getAttribute('aria-pressed')).toBe('true')
  })
})

describe('DrumSequencerSurface', () => {
  it('its power takes no press read-only, locked or driven, and says what drives it', () => {
    const onToggle = vi.fn()
    const power = (extra = {}) => ({ on: true, onToggle, label: 'Drum Sequencer', ...extra })
    const view = render(<DrumSequencerSurface {...props({ readOnly: true })} power={power()} />)
    expect((view.getByLabelText('Drum Sequencer') as HTMLButtonElement).disabled).toBe(true)
    view.rerender(<DrumSequencerSurface {...props()} power={power({ lockedBy: 'LFO 1' })} />)
    const button = view.getByLabelText('Drum Sequencer') as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-hint')).toContain('driven by LFO 1')
    view.rerender(<DrumSequencerSurface {...props()} power={power()} />)
    fireEvent.click(view.getByLabelText('Drum Sequencer'))
    expect(onToggle).toHaveBeenCalledTimes(1)
  })

  it('mutes a voice from Mutes, and unmutes all from the soft key', () => {
    const onMuteChange = vi.fn()
    const { getByText, getByLabelText } = render(<DrumSequencerSurface device="phone" {...props({ onMuteChange })} />)
    fireEvent.click(getByText('Mutes'))
    fireEvent.pointerDown(getByLabelText('V2 · tap to mute or unmute'))
    expect(onMuteChange).toHaveBeenCalledWith(1, true)
    fireEvent.click(getByText('Knobs'))
    fireEvent.click(getByText('Unmute all'))
    expect(onMuteChange).toHaveBeenLastCalledWith(null, false)
  })

  it('shows the view a host holds, and reports a press instead of taking it', () => {
    const onViewChange = vi.fn()
    const { getByText, getByLabelText, rerender } = render(<DrumSequencerSurface device="phone" {...props({ view: { fn: 'mutes' }, onViewChange })} />)
    // The host said Mutes: the pads mute.
    expect(getByLabelText('V2 · tap to mute or unmute')).toBeTruthy()
    fireEvent.click(getByText('Steps'))
    expect(onViewChange).toHaveBeenCalledWith({ fn: 'steps' })
    // Still the host's until it moves: a press elsewhere (a room peer) arrives as a new view.
    expect(getByLabelText('V2 · tap to mute or unmute')).toBeTruthy()
    rerender(<DrumSequencerSurface device="phone" {...props({ view: { fn: 'beats', bank: 1 }, onViewChange })} />)
    expect(() => getByLabelText('V2 · tap to mute or unmute')).toThrow()
  })

  it('keeps its own view where the host holds none, and still reports it', () => {
    const onViewChange = vi.fn()
    const { getByText, getByLabelText } = render(<DrumSequencerSurface device="phone" {...props({ onViewChange })} />)
    fireEvent.click(getByText('Mutes'))
    expect(onViewChange).toHaveBeenCalledWith({ fn: 'mutes' })
    expect(getByLabelText('V2 · tap to mute or unmute')).toBeTruthy()
  })
})

describe('beat names', () => {
  const named = withDrumBeatName(withDrumCell(EMPTY, 2, 0, 0, [0, 0, 100, 100, 1, 0]), 2, '  Main groove and more  ')

  it('trims a name to 12 characters, keeps it through edits and an erase, and carries it in a paste', () => {
    expect(named.beats[2].name).toBe('Main groove')
    expect(withDrumCell(named, 2, 1, 4, [1, 4, 100, 100, 1, 0]).beats[2].name).toBe('Main groove')
    expect(withBeatBars(named, 2, 4).beats[2].name).toBe('Main groove')
    expect(withDrumBeat(named, 2, { bars: 1, hits: [] }).beats[2].name).toBe('Main groove')
    expect(withDrumBeat(EMPTY, 0, named.beats[2]).beats[0].name).toBe('Main groove')
    expect('name' in withDrumBeatName(named, 2, ' ').beats[2]).toBe(false)
  })

  it('shows the name on its pad, the number under it, and in the status line', () => {
    const { getByText, getByLabelText } = render(<DrumSequencerSurface {...props({ pattern: named, beat: 3 })} />)
    fireEvent.click(getByText('Beats'))
    expect(getByLabelText(/^Beat 3 · Main groove/).textContent).toBe('Main groove3 · 1 bar')
    expect(getByText('3 Main groove plays · 1 bar')).toBeTruthy()
    expect(getByLabelText(/^Beat 4 ·/).textContent).toBe('Beat 41 bar')
  })

  it('names a beat on a double-click, as one commit', () => {
    const onPatternCommit = vi.fn()
    const { getByText, getByLabelText } = renderOpen(<DrumSequencerModule {...props({ onPatternCommit })} />)
    fireEvent.click(getByText('Beats'))
    fireEvent.doubleClick(getByLabelText(/^Beat 2 ·/))
    const field = getByLabelText('Name beat 2') as HTMLInputElement
    fireEvent.change(field, { target: { value: 'Break' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(onPatternCommit).toHaveBeenCalledTimes(1)
    expect(onPatternCommit.mock.calls[0][0].beats[1].name).toBe('Break')
  })

  it('names the beat being edited on Ctrl+R, and leaves it on Escape', () => {
    const onPatternCommit = vi.fn()
    const { getByText, getByLabelText, queryByLabelText } = renderOpen(<DrumSequencerModule {...props({ onPatternCommit, beat: 5 })} />)
    fireEvent.click(getByText('Beats'))
    fireEvent.keyDown(getByText('Beats'), { key: 'r', ctrlKey: true })
    fireEvent.keyDown(getByLabelText('Name beat 5'), { key: 'Escape' })
    expect(queryByLabelText('Name beat 5')).toBeNull()
    expect(onPatternCommit).not.toHaveBeenCalled()
  })

  it('waits for a finger to lift before picking, and names instead when it is held', () => {
    vi.useFakeTimers()
    const onBeatPick = vi.fn()
    const { getByText, getByLabelText } = renderOpen(<DrumSequencerModule {...props({ onBeatPick, onPatternCommit: vi.fn() })} />)
    fireEvent.click(getByText('Beats'))
    fireEvent.pointerDown(getByLabelText(/^Beat 3 ·/), { pointerType: 'touch' })
    expect(onBeatPick).not.toHaveBeenCalled()
    fireEvent.pointerUp(getByLabelText(/^Beat 3 ·/), { pointerType: 'touch' })
    expect(onBeatPick).toHaveBeenCalledWith(3)
    fireEvent.pointerDown(getByLabelText(/^Beat 4 ·/), { pointerType: 'touch' })
    act(() => { vi.advanceTimersByTime(600) })
    expect(getByLabelText('Name beat 4')).toBeTruthy()
    expect(onBeatPick).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })
})

describe('Shift', () => {
  const grid = { labels: ['None', '1 bar'], index: 1 }
  const transport = { playing: true, tempo: 120, position: '1.1.1' }
  const readout = () => document.querySelector('[data-slot=drum-tap-readout]')!.textContent

  it('says what a tap does, and flips it while it is on', () => {
    const { getByText } = render(<DrumSequencerSurface {...props({ launchGrid: grid, transport })} />)
    fireEvent.click(getByText('Beats'))
    expect(readout()).toBe('Tap launches in 1 bar')
    fireEvent.keyDown(window, { key: 'Shift' })
    expect(readout()).toBe('Tap launches now')
    fireEvent.keyUp(window, { key: 'Shift' })
    fireEvent.click(getByText('Mutes'))
    expect(readout()).toBe('Tap mutes in 1 bar')
  })

  it('waits for the next bar when there is no grid, and changes nothing while stopped', () => {
    const { getByText, rerender } = render(<DrumSequencerSurface {...props({ launchGrid: { ...grid, index: 0 }, transport })} />)
    fireEvent.click(getByText('Beats'))
    expect(readout()).toBe('Tap launches now')
    fireEvent.keyDown(window, { key: 'Shift' })
    expect(readout()).toBe('Tap launches next bar')
    rerender(<DrumSequencerSurface {...props({ launchGrid: grid, transport: { ...transport, playing: false } })} />)
    expect(readout()).toBe('Tap launches now')
    fireEvent.keyUp(window, { key: 'Shift' })
  })

  it('tells the host a pick or a mute was shifted, latched by a tap on its button', () => {
    const onBeatPick = vi.fn()
    const onMuteChange = vi.fn()
    const { getByText, getByLabelText } = render(<DrumSequencerSurface {...props({ onBeatPick, onMuteChange, launchGrid: grid, transport })} />)
    fireEvent.click(getByText('Beats'))
    fireEvent.pointerDown(getByText('Shift'))
    fireEvent.pointerUp(getByText('Shift'))
    expect(getByText('Shift').getAttribute('aria-pressed')).toBe('true')
    fireEvent.pointerDown(getByLabelText(/^Beat 3 ·/))
    expect(onBeatPick).toHaveBeenCalledWith(3, true)
    fireEvent.click(getByText('Mutes'))
    fireEvent.pointerDown(getByLabelText('V2 · tap to mute or unmute'))
    expect(onMuteChange).toHaveBeenCalledWith(1, true, true)
  })

  it('flips Audition for the tap in Sound, and rests in Steps', () => {
    const onPadNote = vi.fn()
    const { getByText, getByLabelText } = render(<DrumSequencerSurface {...props({ onPadNote })} />)
    expect(readout()).toBe('Tap plays and selects')
    fireEvent.keyDown(window, { key: 'Shift' })
    expect(readout()).toBe('Tap selects, silent')
    fireEvent.pointerDown(getByLabelText('V1 · tap to play'))
    expect(onPadNote).not.toHaveBeenCalled()
    fireEvent.click(getByText('Steps'))
    expect((getByText('Shift') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.keyUp(window, { key: 'Shift' })
  })

  it('latches from the keyboard, on Enter or Space', () => {
    const { getByText } = render(<DrumSequencerSurface {...props({ launchGrid: grid, transport })} />)
    fireEvent.click(getByText('Beats'))
    fireEvent.keyDown(getByText('Shift'), { key: 'Enter' })
    expect(readout()).toBe('Tap launches now')
    fireEvent.keyDown(getByText('Shift'), { key: ' ' })
    expect(readout()).toBe('Tap launches in 1 bar')
  })

  it('follows the host\'s Shift when it holds one, and asks it to flip on a tap of the button', () => {
    const onShiftToggle = vi.fn()
    const { getByText, rerender } = render(<DrumSequencerSurface {...props({ launchGrid: grid, transport, shift: false, onShiftToggle })} />)
    fireEvent.click(getByText('Beats'))
    fireEvent.keyDown(window, { key: 'Shift' })
    expect(readout()).toBe('Tap launches in 1 bar')
    fireEvent.keyUp(window, { key: 'Shift' })
    fireEvent.pointerDown(getByText('Shift'))
    fireEvent.pointerUp(getByText('Shift'))
    expect(onShiftToggle).toHaveBeenCalledTimes(1)
    rerender(<DrumSequencerSurface {...props({ launchGrid: grid, transport, shift: true, onShiftToggle })} />)
    expect(readout()).toBe('Tap launches now')
  })

  it('stays on while another source still holds it', () => {
    const { getByText } = render(<DrumSequencerSurface {...props({ launchGrid: grid, transport })} />)
    fireEvent.click(getByText('Beats'))
    fireEvent.keyDown(window, { key: 'Shift', shiftKey: true })
    fireEvent.pointerDown(getByText('Shift'))
    act(() => { vi.useFakeTimers(); vi.advanceTimersByTime(0); vi.useRealTimers() })
    fireEvent.pointerCancel(getByText('Shift'))
    expect(readout()).toBe('Tap launches now')
    fireEvent.keyUp(window, { key: 'Shift', shiftKey: false })
    expect(readout()).toBe('Tap launches in 1 bar')
  })
})

describe('two fingers on Beats pads', () => {
  it('each keeps its own hold: the first names its beat, the second still picks', () => {
    vi.useFakeTimers()
    const onBeatPick = vi.fn()
    const { getByText, getByLabelText } = renderOpen(<DrumSequencerModule {...props({ onBeatPick, onPatternCommit: vi.fn() })} />)
    fireEvent.click(getByText('Beats'))
    fireEvent.pointerDown(getByLabelText(/^Beat 3 ·/), { pointerType: 'touch' })
    act(() => { vi.advanceTimersByTime(400) })
    fireEvent.pointerDown(getByLabelText(/^Beat 4 ·/), { pointerType: 'touch' })
    fireEvent.pointerUp(getByLabelText(/^Beat 4 ·/), { pointerType: 'touch' })
    expect(onBeatPick).toHaveBeenCalledWith(4)
    act(() => { vi.advanceTimersByTime(200) })
    expect(getByLabelText('Name beat 3')).toBeTruthy()
    vi.useRealTimers()
  })
})

describe('editing on the screen', () => {
  const one = withDrumCell(EMPTY, 0, 2, 4, [2, 4, 90, 100, 1, 0])

  it('only reads without a host for its edits', () => {
    render(<DrumSequencerScreen {...props({ pattern: one })} />)
    expect(document.querySelectorAll('[data-slot=drum-sequencer-screen] button[data-cell]').length).toBe(0)
    expect([...document.querySelectorAll<HTMLButtonElement>('[aria-label^="Beat "]')].every((b) => b.disabled)).toBe(true)
  })

  it('sets a hit on a tap and clears one, each as one commit, in the playing beat', () => {
    const onPatternCommit = vi.fn()
    const { getByLabelText } = render(<DrumSequencerScreen {...props({ pattern: one, onPatternCommit })} />)
    fireEvent.click(getByLabelText('V1 · step 1'))
    expect(onPatternCommit.mock.calls[0][0].beats[0].hits).toEqual([[0, 0, 100, 100, 1, 0], [2, 4, 90, 100, 1, 0]])
    fireEvent.click(getByLabelText('V3 · step 5'))
    expect(onPatternCommit.mock.calls[1][0].beats[0].hits).toEqual([])
  })

  it('offers rows to write in on an empty beat, and leaves live Euclid\'s row to its knobs', () => {
    const onPatternCommit = vi.fn()
    const { getByLabelText, queryByLabelText } = render(<DrumSequencerScreen {...props({ onPatternCommit, euclid: { on: true, voice: 1, hits: 4, rotate: 0, chance: 100, mutate: 0 } })} />)
    expect(getByLabelText('V8 · step 16')).toBeTruthy()
    expect(queryByLabelText('V2 · step 1')).toBeNull()
  })
})


describe('Tunings in a scale', () => {
  const C_MINOR = [0, 2, 3, 5, 7, 8, 10]

  it('counts steps as semitones without a scale', () => {
    for (const steps of [-13, -1, 0, 1, 7, 24]) {
      expect(drumTuning(38, steps)).toBe(steps)
      expect(drumTuning(38, steps, null)).toBe(steps)
      expect(drumTuning(38, steps, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])).toBe(steps)
    }
  })

  it('reads a step count left between two whole ones as the nearer', () => {
    expect(drumTuning(36, 2.4, C_MINOR)).toBe(3)
    expect(drumTuning(36, 2.5, C_MINOR)).toBe(5)
    expect(drumTuning(36, 0.2, C_MINOR)).toBe(0)
    expect(drumTuning(36, Number.NaN, C_MINOR)).toBe(0)
    expect(drumTuning(36, 1.6)).toBe(2)
  })

  it('walks the scale from a note it holds', () => {
    // C: up a scale and an octave, down a scale.
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((s) => drumTuning(36, s, C_MINOR))).toEqual([0, 2, 3, 5, 7, 8, 10, 12, 14])
    expect([-1, -2, -3, -7, -8].map((s) => drumTuning(36, s, C_MINOR))).toEqual([-2, -4, -5, -12, -14])
  })

  it('keeps a note outside the scale as step 0 and lands every other step on the scale', () => {
    // C# (37) is not in C minor: the next step up is D, the next down is C.
    expect(drumTuning(37, 0, C_MINOR)).toBe(0)
    expect(drumTuning(37, 1, C_MINOR)).toBe(1)
    expect(drumTuning(37, -1, C_MINOR)).toBe(-1)
    for (const note of [36, 37, 38, 42, 59, 61]) {
      for (let steps = -24; steps <= 24; steps += 1) {
        if (steps) expect(C_MINOR, `note ${note}, step ${steps}`).toContain((((note + drumTuning(note, steps, C_MINOR)) % 12) + 12) % 12)
      }
    }
  })

  it('never repeats or skips a scale note between neighbouring steps', () => {
    for (const note of [36, 37, 47]) {
      for (let steps = -20; steps < 20; steps += 1) {
        const a = note + drumTuning(note, steps, C_MINOR)
        const b = note + drumTuning(note, steps + 1, C_MINOR)
        expect(b).toBeGreaterThan(a)
        expect(b - a).toBeLessThanOrEqual(2)
      }
    }
  })

  it('plays only notes of the scale on the pads, and reads Base and Spread in steps', () => {
    const onPadNote = vi.fn()
    const { getByText, getAllByRole, getAllByText } = renderOpen(<DrumSequencerModule {...props({ onPadNote, scale: C_MINOR, tuneBase: 0, tuneSpread: 1 })} />)
    fireEvent.click(getByText('Tunings'))
    for (const pad of getAllByRole('button').filter((b) => / st, .* tap to play$/.test(b.dataset.hint ?? ''))) fireEvent.pointerDown(pad)
    expect(onPadNote).toHaveBeenCalledTimes(16)
    for (const [note] of onPadNote.mock.calls) {
      expect(note.key).toBe(36)
      expect(C_MINOR).toContain((((note.key + note.tune) % 12) + 12) % 12)
    }
    // Eight steps under C1 to seven over it: the B flat under C0 … C2.
    expect(getAllByText(/^V1 \S+ … C2$/).length).toBe(1)
    expect(getAllByText('1 step').length).toBeGreaterThan(0)
  })
})
