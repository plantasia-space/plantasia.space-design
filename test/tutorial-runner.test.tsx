import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Button } from '../src/react/button'
import {
  TutorialRunner,
  emitTutorialEvent,
  readTutorialPreviewParam,
  type Tutorial,
} from '../src/react/tutorial-runner'

const labels = { next: 'Next', back: 'Back', finish: 'Done', skip: 'Skip tutorial', close: 'Close', yourTurn: 'Your turn' }

const tutorial = (hideRelease = false, hideAdd = false): Tutorial => ({
  id: 'demo',
  title: 'Demo',
  steps: [
    { id: 'a', title: 'Welcome' },
    { id: 'b', target: 'add', title: 'Add an effect', waitFor: 'effectAdded', hidden: hideAdd },
    { id: 'c', target: 'pad', title: 'Move the axis' },
    { id: 'd', target: 'release', title: 'Release it', hidden: hideRelease },
  ],
})

function Page(props: Partial<React.ComponentProps<typeof TutorialRunner>> & { hideRelease?: boolean; hideAdd?: boolean }) {
  const { hideRelease, hideAdd, ...rest } = props
  return (
    <>
      <Button data-tutorial="add">Add effect</Button>
      <div data-tutorial="pad">pad</div>
      <Button data-tutorial="release">Release</Button>
      <TutorialRunner tutorial={tutorial(hideRelease, hideAdd)} labels={labels} {...rest} />
    </>
  )
}

describe('TutorialRunner', () => {
  it('reports each step, waits on "Your turn" steps, and finishes', () => {
    const onStep = vi.fn()
    const onFinish = vi.fn()
    render(<Page onStep={onStep} onFinish={onFinish} />)
    expect(onStep).toHaveBeenLastCalledWith(1)
    expect(screen.getByText('Demo · 1 / 4')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(onStep).toHaveBeenLastCalledWith(2)
    // Waiting: no Next, the target is lit with its own brackets.
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull()
    expect(screen.getByText('Your turn')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add effect' }).hasAttribute('data-tutorial-target')).toBe(true)

    act(() => emitTutorialEvent('somethingElse'))
    expect(onStep).toHaveBeenLastCalledWith(2)
    act(() => emitTutorialEvent('effectAdded'))
    expect(onStep).toHaveBeenLastCalledWith(3)
    expect(screen.getByRole('button', { name: 'Add effect' }).hasAttribute('data-tutorial-target')).toBe(false)

    // Back to a step already done: it offers Next now, and the app's events no longer move it on.
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy()
    act(() => emitTutorialEvent('effectAdded'))
    expect(onStep).toHaveBeenLastCalledWith(2)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onFinish).toHaveBeenCalledWith(4)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('leaves hidden steps out of the count but keeps their numbers', () => {
    const onStep = vi.fn()
    render(<Page hideAdd initialStep={3} onStep={onStep} />)
    // Step 3 is still "Move the axis", shown as 2 of 3.
    expect(onStep).toHaveBeenLastCalledWith(3)
    expect(screen.getByText('Move the axis')).toBeTruthy()
    expect(screen.getByText('Demo · 2 / 3')).toBeTruthy()
  })

  it('resumes a hidden step at the next shown one, and moves on when the current step is hidden', () => {
    const onStep = vi.fn()
    const { rerender } = render(<Page hideAdd initialStep={2} onStep={onStep} />)
    expect(onStep).toHaveBeenLastCalledWith(3)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Release it')).toBeTruthy()
    rerender(<Page hideAdd hideRelease initialStep={2} onStep={onStep} />)
    expect(screen.getByText('Move the axis')).toBeTruthy()
    expect(screen.getByText('Demo · 2 / 2')).toBeTruthy()
  })

  it('marks the target with an attribute that survives a className rewrite, and clears it after', () => {
    render(<Page initialStep={3} />)
    const pad = screen.getByText('pad')
    expect(pad.hasAttribute('data-tutorial-target')).toBe(true)
    pad.className = 'rewritten-by-react'
    expect(pad.hasAttribute('data-tutorial-target')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(pad.hasAttribute('data-tutorial-target')).toBe(false)
    expect(pad.className).toBe('rewritten-by-react')
  })

  it('keeps its place when the current step leaves the list', () => {
    const onStep = vi.fn()
    const base = tutorial()
    const { rerender } = render(<TutorialRunner tutorial={base} labels={labels} initialStep={3} onStep={onStep} />)
    expect(screen.getByText('Move the axis')).toBeTruthy()
    const renamed = { ...base, steps: base.steps.map((s) => (s.id === 'c' ? { ...s, id: 'c2', title: 'Move it' } : s)) }
    rerender(<TutorialRunner tutorial={renamed} labels={labels} initialStep={3} onStep={onStep} />)
    expect(screen.getByText('Move it')).toBeTruthy()
    expect(onStep).toHaveBeenLastCalledWith(3)
  })

  it('Escape closes the card like its close button, keeping the step', () => {
    const onClose = vi.fn()
    render(<Page initialStep={2} onClose={onClose} />)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledWith(2)
    expect(screen.queryByText('Add an effect')).toBeNull()
  })

  it('a click on the page (the target included) never closes the card', () => {
    const onClose = vi.fn()
    render(<Page initialStep={2} onClose={onClose} />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Add effect' }))
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByText('Add an effect')).toBeTruthy()
  })

  it('close keeps the step; skip ends it', () => {
    const onClose = vi.fn()
    const { unmount } = render(<Page initialStep={2} onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledWith(2)
    unmount()
    const onSkip = vi.fn()
    render(<Page onSkip={onSkip} />)
    fireEvent.click(screen.getByRole('button', { name: 'Skip tutorial' }))
    expect(onSkip).toHaveBeenCalledWith(1)
  })

  it('close shrinks the card to the pill, which opens it again at the same step', () => {
    const onClose = vi.fn()
    const onReopen = vi.fn()
    render(<Page initialStep={3} onClose={onClose} onReopen={onReopen} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledWith(3)
    expect(screen.queryByText('Move the axis')).toBeNull()
    // The target is no longer lit while the card is a pill.
    expect(screen.getByText('pad').hasAttribute('data-tutorial-target')).toBe(false)
    const pill = screen.getByRole('button', { name: 'Demo · 3 / 4' })
    fireEvent.click(pill)
    expect(onReopen).toHaveBeenCalledWith(3)
    expect(screen.getByText('Move the axis')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Demo · 3 / 4' })).toBeNull()
  })

  it('a step still moves on while the card is a pill', () => {
    const onStep = vi.fn()
    render(<Page initialStep={2} onStep={onStep} labels={{ ...labels, reopen: 'Open the tutorial' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    act(() => emitTutorialEvent('effectAdded'))
    expect(onStep).toHaveBeenLastCalledWith(3)
    fireEvent.click(screen.getByRole('button', { name: 'Open the tutorial' }))
    expect(screen.getByText('Move the axis')).toBeTruthy()
  })

  it('a step with a list of targets points at the first one on the page', () => {
    const listed: Tutorial = {
      id: 'list',
      title: 'List',
      steps: [{ id: 'a', target: ['missing', 'pad', 'add'], title: 'Somewhere' }],
    }
    render(
      <>
        <Button data-tutorial="add">Add effect</Button>
        <div data-tutorial="pad">pad</div>
        <TutorialRunner tutorial={listed} labels={labels} />
      </>
    )
    expect(screen.getByText('pad').hasAttribute('data-tutorial-target')).toBe(true)
    expect(screen.getByRole('button', { name: 'Add effect' }).hasAttribute('data-tutorial-target')).toBe(false)
  })

  it('reads ?tutorial=<id> for previews', () => {
    expect(readTutorialPreviewParam('?tutorial=firstOrbiter')).toBe('firstOrbiter')
    expect(readTutorialPreviewParam('?tutorial=<script>')).toBeNull()
    expect(readTutorialPreviewParam('?x=1')).toBeNull()
  })
})

describe('TutorialRunner ending', () => {
  it('finishes once when the awaited event arrives twice before a render', () => {
    const onFinish = vi.fn()
    const onClose = vi.fn()
    render(
      <TutorialRunner
        tutorial={{ id: 'one', title: 'One', steps: [{ id: 'a', title: 'Do it', waitFor: 'done' }] }}
        labels={labels}
        onFinish={onFinish}
        onClose={onClose}
      />
    )
    // Window events land outside React's batching: both arrive before the runner re-renders.
    act(() => {
      emitTutorialEvent('done')
      emitTutorialEvent('done')
    })
    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(onFinish).toHaveBeenCalledWith(1)
    expect(onClose).not.toHaveBeenCalled()
  })
})
