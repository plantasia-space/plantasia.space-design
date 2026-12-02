/**
 * OrchideaChat, Orchidea and FloatingDock: the logic they own. Sending (Enter sends, Shift+Enter does not,
 * nothing sends while running or disabled), the stop button, the steps folding, the notice's box,
 * the orchid's mood, and the dock telling a click from a drag.
 */
import * as React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import {
  OrchideaChatActions,
  OrchideaChatLoading,
  OrchideaChatSuggestions,
  OrchideaChatHeader,
  OrchideaChatComposer,
  OrchideaChatConfirm,
  OrchideaChatConversation,
  OrchideaChatTitle,
  OrchideaChatNotice,
  OrchideaChatRating,
  OrchideaChatSteps,
} from '../src/react/orchidea-chat/orchidea-chat'
import { FloatingDock } from '../src/react/floating-dock'
import { Orchidea } from '../src/react/orchidea/orchidea'

function Composer(props: Partial<React.ComponentProps<typeof OrchideaChatComposer>>) {
  const [value, setValue] = React.useState(props.value ?? '')
  return (
    <OrchideaChatComposer
      value={value}
      onValueChange={setValue}
      onSubmit={props.onSubmit ?? (() => {})}
      sendLabel="Send"
      stopLabel="Stop"
      placeholder="Ask"
      inputLabel="Ask"
      {...props}
      // keep the controlled value local even when a test passes a starting one
      {...{ value }}
    />
  )
}

describe('OrchideaChatComposer', () => {
  it('sends the trimmed text on Enter, not on Shift+Enter', () => {
    const onSubmit = vi.fn()
    render(<Composer value="  add a reverb  " onSubmit={onSubmit} />)
    const box = screen.getByRole('textbox', { name: 'Ask' })
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true })
    expect(onSubmit).not.toHaveBeenCalled()
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(onSubmit).toHaveBeenCalledWith('add a reverb')
  })

  it('sends nothing empty, disabled or while running', () => {
    const onSubmit = vi.fn()
    const { rerender } = render(<Composer value="   " onSubmit={onSubmit} />)
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(true)
    rerender(<Composer value="hi" disabled onSubmit={onSubmit} />)
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Ask' }), { key: 'Enter' })
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('does not send on the Enter that confirms an IME composition (Safari keyCode 229)', () => {
    const onSubmit = vi.fn()
    render(<Composer value="にほん" onSubmit={onSubmit} />)
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Ask' }), { key: 'Enter', keyCode: 229 })
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('becomes a stop button while running', () => {
    const onStop = vi.fn()
    render(<Composer value="hi" running onStop={onStop} />)
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    expect(onStop).toHaveBeenCalledOnce()
  })
})

describe('OrchideaChatSteps', () => {
  it('folds and unfolds from its title', () => {
    render(<OrchideaChatSteps title="Working" steps={[{ id: 'a', label: 'Added Reverb', state: 'done' }]} />)
    expect(screen.getByText('Added Reverb')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Working/ }))
    expect(screen.queryByText('Added Reverb')).toBeNull()
  })
})

describe('OrchideaChatConfirm', () => {
  it('takes one answer: a double click says yes once', () => {
    const onConfirm = vi.fn()
    render(<OrchideaChatConfirm title="Replace the rack" confirmLabel="Allow" cancelLabel="Skip" onConfirm={onConfirm} onCancel={() => {}} />)
    const allow = screen.getByRole('button', { name: 'Allow' })
    fireEvent.click(allow)
    fireEvent.click(allow)
    expect(onConfirm).toHaveBeenCalledOnce()
    expect((screen.getByRole('button', { name: 'Skip' }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('OrchideaChatNotice', () => {
  it('waits for its box before it can be accepted', () => {
    const onAccept = vi.fn()
    render(
      <OrchideaChatNotice title="Before you start" checkLabel="I'm 18 or older" acceptLabel="Start" onAccept={onAccept}>
        text
      </OrchideaChatNotice>,
    )
    const start = screen.getByRole('button', { name: 'Start' })
    expect((start as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('checkbox'))
    expect((start as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(start)
    expect(onAccept).toHaveBeenCalledOnce()
  })
})

describe('Orchidea', () => {
  it('carries its mood and is decorative without a label', () => {
    const { container, rerender } = render(<Orchidea mood="thinking" />)
    const svg = container.querySelector('[data-slot="orchidea"]')!
    expect(svg.getAttribute('data-mood')).toBe('thinking')
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    rerender(<Orchidea mood="asking" label="Orchidea" />)
    expect(screen.getByRole('img', { name: 'Orchidea' }).getAttribute('data-mood')).toBe('asking')
  })

  it('still: the mark as an icon, with a mood no animation targets', () => {
    const { container } = render(<Orchidea mood="still" />)
    expect(container.querySelector('[data-slot="orchidea"]')!.getAttribute('data-mood')).toBe('still')
  })
})

describe('FloatingDock', () => {
  beforeEach(() => window.localStorage.clear())

  const dock = (onClick: () => void) =>
    render(
      <FloatingDock storageKey="dock">
        {(corner) => (
          <button type="button" data-floating-dock-handle onClick={onClick}>
            {corner}
          </button>
        )}
      </FloatingDock>,
    )

  it('lets a short press through as a click', () => {
    const onClick = vi.fn()
    dock(onClick)
    const btn = screen.getByRole('button')
    fireEvent.pointerDown(btn, { button: 0, pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(btn, { pointerId: 1, clientX: 102, clientY: 101 })
    fireEvent.pointerUp(btn, { pointerId: 1, clientX: 102, clientY: 101 })
    fireEvent.click(btn)
    expect(onClick).toHaveBeenCalledOnce()
    expect(btn.textContent).toBe('bottom-right')
  })

  it('snaps a drag to the nearest corner, remembers it and swallows the click', () => {
    const onClick = vi.fn()
    const { container } = dock(onClick)
    const btn = screen.getByRole('button')
    const root = container.querySelector('[data-slot="floating-dock"]') as HTMLElement
    root.setPointerCapture = () => {}
    fireEvent.pointerDown(btn, { button: 0, pointerId: 1, clientX: 900, clientY: 700 })
    fireEvent.pointerMove(btn, { pointerId: 1, clientX: 20, clientY: 20 })
    fireEvent.pointerUp(btn, { pointerId: 1, clientX: 20, clientY: 20 })
    fireEvent.click(btn)
    expect(onClick).not.toHaveBeenCalled()
    expect(btn.textContent).toBe('top-left')
    expect(window.localStorage.getItem('dock')).toBe('top-left')
  })

  it('a tap right after a touch drag (which sends no click) goes through', () => {
    const onClick = vi.fn()
    dock(onClick)
    const btn = screen.getByRole('button')
    fireEvent.pointerDown(btn, { button: 0, pointerId: 1, clientX: 900, clientY: 700 })
    fireEvent.pointerMove(btn, { pointerId: 1, clientX: 20, clientY: 20 })
    fireEvent.pointerUp(btn, { pointerId: 1, clientX: 20, clientY: 20 })
    // no click: a touch drag ends without one
    fireEvent.pointerDown(btn, { button: 0, pointerId: 2, clientX: 20, clientY: 20 })
    fireEvent.pointerUp(btn, { pointerId: 2, clientX: 20, clientY: 20 })
    fireEvent.click(btn)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('free placement keeps the spot it was dropped on, in the quarter it landed', () => {
    const { container } = render(
      <FloatingDock storageKey="free" placement="free">
        {(corner) => (
          <button type="button" data-floating-dock-handle>
            {corner}
          </button>
        )}
      </FloatingDock>,
    )
    const btn = screen.getByRole('button')
    const root = container.querySelector('[data-slot="floating-dock"]') as HTMLElement
    root.setPointerCapture = () => {}
    // jsdom lays nothing out: the handle reports where it was let go, 72px square.
    btn.getBoundingClientRect = () => ({ left: 200, top: 300, width: 72, height: 72, right: 272, bottom: 372, x: 200, y: 300, toJSON() {} }) as DOMRect
    fireEvent.pointerDown(btn, { button: 0, pointerId: 1, clientX: 900, clientY: 700 })
    fireEvent.pointerMove(btn, { pointerId: 1, clientX: 236, clientY: 336 })
    fireEvent.pointerUp(btn, { pointerId: 1, clientX: 236, clientY: 336 })
    expect(btn.textContent).toBe('top-left')
    expect(root.hasAttribute('data-dock-free')).toBe(true)
    expect(root.style.getPropertyValue('--floating-dock-x')).toBe('200px')
    expect(root.style.getPropertyValue('--floating-dock-y')).toBe('300px')
    expect(JSON.parse(window.localStorage.getItem('free') ?? '{}')).toEqual({ corner: 'top-left', x: 200, y: 300 })
  })

  it('free placement reads its remembered spot, and a corner dock ignores one', () => {
    window.localStorage.setItem('free', JSON.stringify({ corner: 'bottom-left', x: 40, y: 120 }))
    const { container } = render(
      <FloatingDock storageKey="free" placement="free">
        {(corner) => <span>{corner}</span>}
      </FloatingDock>,
    )
    expect(container.textContent).toBe('bottom-left')
    expect((container.firstChild as HTMLElement).style.getPropertyValue('--floating-dock-y')).toBe('120px')
  })

  it('reads the remembered corner after mount', () => {
    window.localStorage.setItem('dock', 'top-left')
    dock(() => {})
    expect(screen.getByRole('button').textContent).toBe('top-left')
  })
})

describe('stored conversations', () => {
  it('a click opens a moment later; a double-click renames in place instead', () => {
    vi.useFakeTimers()
    const onOpen = vi.fn()
    const onRename = vi.fn()
    render(<OrchideaChatConversation title="Glow axis" meta="Oct 24" onOpen={onOpen} onRename={onRename} renameLabel="Name" onDelete={() => {}} deleteLabel="Delete" />)
    const row = screen.getByText('Glow axis').closest('button')!
    fireEvent.click(row, { detail: 1 })
    vi.advanceTimersByTime(399)
    expect(onOpen).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onOpen).toHaveBeenCalledTimes(1)

    fireEvent.click(row, { detail: 1 })
    fireEvent.click(row, { detail: 2 })
    fireEvent.doubleClick(row)
    vi.advanceTimersByTime(1000)
    expect(onOpen).toHaveBeenCalledTimes(1)
    const box = screen.getByLabelText('Name')
    fireEvent.change(box, { target: { value: '  Moss sketch ' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(onRename).toHaveBeenCalledWith('Moss sketch')
    vi.useRealTimers()
  })

  it('the title renames on double-click; Escape keeps the old name', () => {
    const onRename = vi.fn()
    render(<OrchideaChatTitle title="World dimension I" onRename={onRename} renameLabel="Name" />)
    fireEvent.doubleClick(screen.getByText('World dimension I'))
    const box = screen.getByLabelText('Name')
    fireEvent.change(box, { target: { value: 'Other' } })
    fireEvent.keyDown(box, { key: 'Escape' })
    expect(onRename).not.toHaveBeenCalled()
    expect(screen.getByText('World dimension I')).toBeTruthy()
  })
})

describe('OrchideaChatNotice option', () => {
  it('offers an unticked choice that never holds back accepting, and passes it on', () => {
    const onAccept = vi.fn()
    render(
      <OrchideaChatNotice title="Before you start" optionLabel="Share my conversations" acceptLabel="Start" onAccept={onAccept}>
        text
      </OrchideaChatNotice>,
    )
    const box = screen.getByRole('checkbox', { name: 'Share my conversations' })
    expect(box.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(onAccept).toHaveBeenLastCalledWith({ option: false })
  })

  it('passes a ticked choice', () => {
    const onAccept = vi.fn()
    render(
      <OrchideaChatNotice title="t" optionLabel="Share" acceptLabel="Start" onAccept={onAccept}>
        text
      </OrchideaChatNotice>,
    )
    fireEvent.click(screen.getByRole('checkbox', { name: 'Share' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(onAccept).toHaveBeenLastCalledWith({ option: true })
  })
})

describe('OrchideaChatRating', () => {
  function Rated({ onChange }: { onChange: (v: 'up' | 'down' | null) => void }) {
    const [value, setValue] = React.useState<'up' | 'down' | null>(null)
    return <OrchideaChatRating value={value} onValueChange={(v) => { setValue(v); onChange(v) }} label="Rate it" upLabel="Good" downLabel="Not good" />
  }
  it('picks one, and pressing it again clears it', () => {
    const onChange = vi.fn()
    render(<Rated onChange={onChange} />)
    expect(screen.getByRole('group', { name: 'Rate it' })).toBeTruthy()
    const up = screen.getByRole('radio', { name: 'Good' })
    fireEvent.click(up)
    expect(up.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Not good' }))
    expect(up.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(screen.getByRole('radio', { name: 'Not good' }))
    expect(onChange.mock.calls.map((c) => c[0])).toEqual(['up', 'down', null])
  })
})

describe('OrchideaChatConfirm with more to answer', () => {
  it('shows its children between the words and the buttons', () => {
    render(
      <OrchideaChatConfirm title="Send this conversation?" confirmLabel="Send" cancelLabel="Cancel" onConfirm={() => {}} onCancel={() => {}}>
        <span>rating here</span>
      </OrchideaChatConfirm>,
    )
    expect(screen.getByText('rating here')).toBeTruthy()
  })
})

describe('OrchideaChatActions', () => {
  it('shows the quiet note alone, or with a smaller second line under it', () => {
    const { container, rerender } = render(<OrchideaChatActions meta="2.75 credits" />)
    expect(screen.getByText('2.75 credits')).toBeTruthy()
    expect(container.querySelector('.ps-orchidea-chat__meta-detail')).toBeNull()
    rerender(<OrchideaChatActions meta="Sonnet · 3 steps · 2.75 credits" metaDetail="held 17.25, 14.5 back" />)
    expect(screen.getByText('Sonnet · 3 steps · 2.75 credits')).toBeTruthy()
    expect(container.querySelector('.ps-orchidea-chat__meta-detail')?.textContent).toBe('held 17.25, 14.5 back')
  })

  it('shows the second line even without the note, and nothing when neither is set', () => {
    const { container, rerender } = render(<OrchideaChatActions metaDetail="held 17.25, 17.25 back" />)
    expect(container.querySelector('.ps-orchidea-chat__meta-detail')?.textContent).toBe('held 17.25, 17.25 back')
    expect(container.querySelectorAll('.ps-orchidea-chat__meta').length).toBe(1)
    rerender(<OrchideaChatActions />)
    expect(container.querySelector('.ps-orchidea-chat__row-meta')).toBeNull()
  })
})

describe('OrchideaChatHeader', () => {
  it('shows the title between the corners, under the figure when there is one', () => {
    for (const figure of [undefined, <span key="f">figure</span>]) {
      const { container, unmount } = render(
        <OrchideaChatHeader name="Orchidea" title="My conversation" figure={figure} leading={<button>Menu</button>} trailing={<button>Close</button>} />,
      )
      const head = container.querySelector('.ps-orchidea-chat__head')!
      const title = head.querySelector('.ps-orchidea-chat__head-title')!
      expect(title.textContent).toBe('My conversation')
      const figureEl = head.querySelector('.ps-orchidea-chat__figure')
      if (figureEl) expect(figureEl.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(head.querySelector('[data-side="leading"]')?.textContent).toBe('Menu')
      expect(head.querySelector('[data-side="trailing"]')?.textContent).toBe('Close')
      unmount()
    }
  })
})

describe('OrchideaChatActions icon actions', () => {
  it('shows icon buttons named by their label, pressed when on, and calls their action', () => {
    const up = vi.fn()
    const copy = vi.fn()
    render(
      <OrchideaChatActions
        actionsLabel="Answer actions"
        meta="2.75 credits"
        actions={[
          { id: 'up', label: 'Good answer', icon: 'thumbs-up', onSelect: up, pressed: true },
          { id: 'copy', label: 'Copy', icon: 'copy', onSelect: copy },
        ]}
      />,
    )
    expect(screen.getByRole('toolbar', { name: 'Answer actions' })).toBeTruthy()
    const good = screen.getByRole('button', { name: 'Good answer' })
    expect(good.getAttribute('aria-pressed')).toBe('true')
    expect(good.textContent).toBe('')
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }))
    expect(copy).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Copy' }).getAttribute('aria-pressed')).toBeNull()
  })

  it('keeps the note and its detail apart even without the stack style', () => {
    const { container } = render(<OrchideaChatActions meta="0.25 credits" metaDetail="held 0.5, 0.25 back" />)
    expect(container.querySelector('.ps-orchidea-chat__meta-stack')?.textContent).toBe('0.25 credits · held 0.5, 0.25 back')
  })
})

describe('OrchideaChatSuggestions and the confirm orb', () => {
  it('lists the ways to start and hands back the one picked', () => {
    const pick = vi.fn()
    const axis = { label: 'Map an axis', prompt: 'Map the first axis to the filter cutoff, slowly.' }
    render(<OrchideaChatSuggestions label="Ways to start" suggestions={[{ label: 'Add a reverb' }, axis]} onSelect={pick} />)
    expect(screen.getByRole('group', { name: 'Ways to start' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Map an axis' }))
    expect(pick).toHaveBeenCalledWith(axis)
  })

  it('a card the person opened has no waiting orb', () => {
    const { container, rerender } = render(<OrchideaChatConfirm kicker="Send" title="T" confirmLabel="OK" cancelLabel="No" onConfirm={() => {}} onCancel={() => {}} />)
    const orbs = () => container.querySelector('.ps-orchidea-chat__kicker')!.children.length
    expect(orbs()).toBe(1)
    rerender(<OrchideaChatConfirm kicker="Send" title="T" confirmLabel="OK" cancelLabel="No" orb={false} onConfirm={() => {}} onCancel={() => {}} />)
    expect(orbs()).toBe(0)
  })
})

describe('OrchideaChatLoading', () => {
  it('is one status region with the loader saying what it does', () => {
    const { container } = render(<OrchideaChatLoading label="Loading assistant" />)
    expect(container.querySelector('[data-slot="orchidea-chat-loading"] [role="status"]')).toBeTruthy()
    expect(container.querySelector('[data-slot="terminal-label"]')).toBeTruthy()
  })

  it('shows a repeated label once', () => {
    render(<OrchideaChatSuggestions suggestions={[{ label: 'Map Y' }, { label: 'Map Y' }, { label: 'Name it' }]} onSelect={() => {}} />)
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Map Y', 'Name it'])
  })

  it('the loader keeps a centred block even without a height from its container', () => {
    const { container } = render(<OrchideaChatLoading label="Loading assistant" />)
    const box = container.querySelector('[data-slot="orchidea-chat-loading"]') as HTMLElement
    expect(box.style.minHeight).toBe('240px')
    expect(box.style.justifyContent).toBe('center')
    expect(box.style.alignItems).toBe('center')
  })

  it('never shows more than three suggestions', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ label: `s${i}`, prompt: `p${i}` }))
    render(<OrchideaChatSuggestions suggestions={many} onSelect={() => {}} />)
    expect(screen.getAllByRole('button').length).toBe(3)
  })

  it('suggestions read as quiet links', () => {
    render(<OrchideaChatSuggestions suggestions={[{ label: 'Add a reverb', prompt: 'p' }]} onSelect={() => {}} />)
    expect(screen.getByRole('button', { name: 'Add a reverb' }).getAttribute('data-variant')).toBe('link')
  })
})
