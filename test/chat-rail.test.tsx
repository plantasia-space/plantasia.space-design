/**
 * ChatRail behaviour — the logic the component owns and no consumer can test through it: the
 * peek/unread bookkeeping, open/close, the composer callback, lazy row menus, role stamping, and
 * corner docking. jsdom does no layout, so nothing here asserts geometry — only which element and
 * which state, which is where the real logic lives.
 */
import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { ChatRail, type ChatRailMessage } from '../src/react/chat-rail/chat-rail'

const msg = (over: Partial<ChatRailMessage> & Pick<ChatRailMessage, 'id'>): ChatRailMessage => ({
  text: over.text ?? `text ${over.id}`,
  authorId: over.authorId ?? `peer-${over.id}`,
  authorName: over.authorName ?? `Peer ${over.id}`,
  ...over,
})

const rail = () => document.querySelector('.ps-chat-rail')!
const toggle = () => document.querySelector('[data-chat-rail-toggle]') as HTMLButtonElement
const badge = () => document.querySelector('[data-chat-rail-unread]')
const peek = () => document.querySelector('[data-chat-rail-peek]')
const feed = () => document.querySelector('[data-chat-rail-feed]')
const isOpen = () => rail().hasAttribute('data-open')

beforeEach(() => {
  window.localStorage.clear()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('collapsed state', () => {
  it('renders collapsed with only the dock toggle', () => {
    render(<ChatRail messages={[]} onSend={() => {}} storageKey={null} />)
    expect(toggle()).toBeTruthy()
    expect(isOpen()).toBe(false)
    expect(feed()).toBeNull()
    expect(badge()).toBeNull()
  })

  it('docks bottom-left by default and reads a stored corner', () => {
    const { unmount } = render(<ChatRail messages={[]} onSend={() => {}} storageKey={null} />)
    expect(rail().getAttribute('data-dock')).toBe('bottom-left')
    unmount()
    window.localStorage.setItem('dockpref', 'top-right')
    render(<ChatRail messages={[]} onSend={() => {}} storageKey="dockpref" />)
    expect(rail().getAttribute('data-dock')).toBe('top-right')
  })
})

describe('unread + peek', () => {
  it('messages already present at mount are context, not news', () => {
    render(
      <ChatRail messages={[msg({ id: '1' }), msg({ id: '2' })]} onSend={() => {}} storageKey={null} />,
    )
    expect(badge()).toBeNull()
    expect(peek()).toBeNull()
  })

  it('a live message while collapsed bumps the badge and flashes one peek line', () => {
    const { rerender } = render(<ChatRail messages={[msg({ id: '1' })]} onSend={() => {}} storageKey={null} />)
    rerender(
      <ChatRail
        messages={[msg({ id: '1' }), msg({ id: '2', text: 'hello', authorName: 'Ana' })]}
        onSend={() => {}}
        storageKey={null}
      />,
    )
    expect(badge()?.textContent).toBe('1')
    expect(peek()?.textContent).toContain('Ana')
    expect(peek()?.textContent).toContain('hello')
  })

  it('a peek clears itself after its lifetime, the badge does not', () => {
    vi.useFakeTimers()
    const { rerender } = render(<ChatRail messages={[msg({ id: '1' })]} onSend={() => {}} storageKey={null} />)
    rerender(<ChatRail messages={[msg({ id: '1' }), msg({ id: '2' })]} onSend={() => {}} storageKey={null} />)
    expect(peek()).toBeTruthy()
    act(() => {
      vi.advanceTimersByTime(5100)
    })
    expect(peek()).toBeNull()
    expect(badge()?.textContent).toBe('1')
  })

  it('a backlog replay counts as unread but never peeks', () => {
    const { rerender } = render(<ChatRail messages={[msg({ id: '1' })]} onSend={() => {}} storageKey={null} />)
    rerender(
      <ChatRail
        messages={[msg({ id: '1' }), msg({ id: '2', history: true })]}
        onSend={() => {}}
        storageKey={null}
      />,
    )
    expect(badge()?.textContent).toBe('1')
    expect(peek()).toBeNull()
  })

  it('your own message counts nothing', () => {
    const { rerender } = render(
      <ChatRail messages={[msg({ id: '1' })]} ownId="me" onSend={() => {}} storageKey={null} />,
    )
    rerender(
      <ChatRail
        messages={[msg({ id: '1' }), msg({ id: '2', authorId: 'me', authorName: 'you' })]}
        ownId="me"
        onSend={() => {}}
        storageKey={null}
      />,
    )
    expect(badge()).toBeNull()
    expect(peek()).toBeNull()
  })

  it('caps the peek stack rather than stacking every arrival', () => {
    const start = [msg({ id: '0' })]
    const { rerender } = render(<ChatRail messages={start} onSend={() => {}} storageKey={null} />)
    const all = [...start]
    for (let i = 1; i <= 5; i++) {
      all.push(msg({ id: String(i) }))
      rerender(<ChatRail messages={[...all]} onSend={() => {}} storageKey={null} />)
    }
    expect(within(peek() as HTMLElement).getAllByText(/text \d/).length).toBeLessThanOrEqual(3)
    expect(badge()?.textContent).toBe('5')
  })
})

describe('open / close', () => {
  it('opening clears the badge, shows the feed, and focuses the composer', () => {
    const { rerender } = render(<ChatRail messages={[msg({ id: '1' })]} onSend={() => {}} storageKey={null} />)
    rerender(<ChatRail messages={[msg({ id: '1' }), msg({ id: '2' })]} onSend={() => {}} storageKey={null} />)
    fireEvent.click(toggle())
    expect(isOpen()).toBe(true)
    expect(feed()).toBeTruthy()
    expect(badge()).toBeNull()
    expect(document.activeElement).toBe(document.querySelector('.ps-chat-rail__input'))
  })

  it('Escape closes an open rail', () => {
    render(<ChatRail messages={[msg({ id: '1' })]} onSend={() => {}} storageKey={null} />)
    fireEvent.click(toggle())
    expect(isOpen()).toBe(true)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(isOpen()).toBe(false)
  })

  // For hosts where talking IS the point of the screen. Uncontrolled: the rail still owns the
  // gesture afterwards, so it can still be closed like any other.
  it('starts open when the host asks it to, and still closes on the gesture', () => {
    render(<ChatRail messages={[msg({ id: '1' })]} onSend={() => {}} storageKey={null} defaultOpen />)
    expect(isOpen()).toBe(true)
    expect(feed()).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(isOpen()).toBe(false)
  })

  it('a rail that starts open never shows an unread badge for what arrives in it', () => {
    const { rerender } = render(
      <ChatRail messages={[msg({ id: '1' })]} onSend={() => {}} storageKey={null} defaultOpen />,
    )
    rerender(
      <ChatRail
        messages={[msg({ id: '1' }), msg({ id: '2' })]}
        onSend={() => {}}
        storageKey={null}
        defaultOpen
      />,
    )
    expect(badge()).toBeNull()
    expect(peek()).toBeNull()
  })

  it('an empty feed shows the empty note', () => {
    render(<ChatRail messages={[]} onSend={() => {}} storageKey={null} labels={{ empty: 'nothing here' }} />)
    fireEvent.click(toggle())
    expect(feed()?.textContent).toContain('nothing here')
  })
})

describe('composer', () => {
  it('sends the trimmed draft and clears the field', () => {
    const onSend = vi.fn()
    render(<ChatRail messages={[]} onSend={onSend} storageKey={null} />)
    fireEvent.click(toggle())
    const input = document.querySelector('.ps-chat-rail__input') as HTMLInputElement
    fireEvent.change(input, { target: { value: '  hi room  ' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSend).toHaveBeenCalledWith('hi room')
    expect(input.value).toBe('')
  })

  it('does not send an empty draft', () => {
    const onSend = vi.fn()
    render(<ChatRail messages={[]} onSend={onSend} storageKey={null} />)
    fireEvent.click(toggle())
    const input = document.querySelector('.ps-chat-rail__input') as HTMLInputElement
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSend).not.toHaveBeenCalled()
  })

  it('an IME composition Enter does not send', () => {
    const onSend = vi.fn()
    render(<ChatRail messages={[]} onSend={onSend} storageKey={null} />)
    fireEvent.click(toggle())
    const input = document.querySelector('.ps-chat-rail__input') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'にほ' } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(onSend).not.toHaveBeenCalled()
  })

  it('is disabled and cannot send when canWrite is false', () => {
    const onSend = vi.fn()
    render(<ChatRail messages={[]} canWrite={false} onSend={onSend} storageKey={null} />)
    fireEvent.click(toggle())
    const input = document.querySelector('.ps-chat-rail__input') as HTMLInputElement
    expect(input.disabled).toBe(true)
  })
})

describe('role stamping', () => {
  it('stamps the role onto each line; unknown reads as spectator, own as self', () => {
    render(
      <ChatRail
        ownId="me"
        messages={[
          msg({ id: '1', authorId: 'c', role: 'creator' }),
          msg({ id: '2', authorId: 'p', role: 'player' }),
          msg({ id: '3', authorId: 'x' }),
          msg({ id: '4', authorId: 'me' }),
        ]}
        onSend={() => {}}
        storageKey={null}
      />,
    )
    fireEvent.click(toggle())
    const roles = [...document.querySelectorAll('.ps-chat-rail__line')].map((n) =>
      n.getAttribute('data-role'),
    )
    expect(roles).toEqual(['creator', 'player', 'spectator', 'self'])
  })
})

describe('row menu', () => {
  const items = () => [
    { key: 'mute', label: 'Mute here', onSelect: vi.fn() },
    { key: 'block', label: 'Block', tone: 'destructive' as const, onSelect: vi.fn() },
  ]

  it('does not consult menuFor until a row is pointed at (the lazy path)', () => {
    const menuFor = vi.fn(items)
    render(
      <ChatRail
        ownId="me"
        messages={[msg({ id: '1', authorId: 'peer' })]}
        onSend={() => {}}
        menuFor={menuFor}
        storageKey={null}
      />,
    )
    fireEvent.click(toggle())
    // A trigger placeholder is present, but no items have been built for an untouched row.
    expect(document.querySelector('.ps-chat-rail__linemenu-trigger')).toBeTruthy()
    expect(menuFor).not.toHaveBeenCalled()

    const line = document.querySelector('.ps-chat-rail__line') as HTMLElement
    fireEvent.pointerEnter(line.querySelector('.ps-chat-rail__linemenu') as HTMLElement)
    expect(menuFor).toHaveBeenCalledWith(expect.objectContaining({ id: '1' }))
  })

  it('your own lines never get a menu', () => {
    const menuFor = items
    render(
      <ChatRail
        ownId="me"
        messages={[msg({ id: '1', authorId: 'me' })]}
        onSend={() => {}}
        menuFor={menuFor}
        storageKey={null}
      />,
    )
    fireEvent.click(toggle())
    expect(document.querySelector('.ps-chat-rail__linemenu')).toBeNull()
  })
})

describe('corner docking', () => {
  it('a drag snaps to the released corner and persists it', () => {
    render(<ChatRail messages={[]} onSend={() => {}} storageKey="dockpref" />)
    const icon = toggle()
    fireEvent.pointerDown(icon, { pointerId: 1, clientX: 20, clientY: 740 })
    fireEvent.pointerMove(icon, { pointerId: 1, clientX: 900, clientY: 40 })
    fireEvent.pointerUp(icon, { pointerId: 1, clientX: 900, clientY: 40 })
    // window is 1024x768 in jsdom: (900,40) → right, top.
    expect(rail().getAttribute('data-dock')).toBe('top-right')
    expect(window.localStorage.getItem('dockpref')).toBe('top-right')
  })

  it('a tap under the drag threshold toggles instead of docking', () => {
    render(<ChatRail messages={[]} onSend={() => {}} storageKey={null} />)
    const icon = toggle()
    fireEvent.pointerDown(icon, { pointerId: 1, clientX: 20, clientY: 740 })
    fireEvent.pointerMove(icon, { pointerId: 1, clientX: 23, clientY: 742 })
    fireEvent.pointerUp(icon, { pointerId: 1, clientX: 23, clientY: 742 })
    fireEvent.click(icon)
    expect(isOpen()).toBe(true)
  })
})
