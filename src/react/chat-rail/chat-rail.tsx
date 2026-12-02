/**
 * ChatRail — a near-invisible chat that lays over a live surface instead of boxing it in.
 *
 * Three states, all of them quiet:
 *  - collapsed: one small dock icon with a soft unread badge. Drag it to snap to any of the four
 *    corners; the choice is remembered per `storageKey`.
 *  - peek: a newly arrived message flashes over the surface as a compact line and clears itself.
 *  - expanded: the same lines as a scrollable feed with a compose bar beside the icon.
 *
 * Quiet is a property of the rail's FOOTPRINT, not of its text: each line sits on its own opaque
 * slab, sized to the words on it. The rail stays small and mostly out of the way, and the part of
 * it that carries meaning stays readable over anything — including a scene that moves.
 *
 * The rail owns all of its own behaviour — dock corner, drag-to-snap, open/collapsed, unread and
 * the peek queue — so every consumer gets the same interaction without reimplementing it. It owns
 * nothing domain-specific: the transport arrives as `onSend`, sender identity as a role stamped on
 * each message, and the row menu as `menuFor`. That split is what lets a multiplayer room and a
 * website page mount the identical component.
 *
 * A sender's identity is carried by name COLOUR — `--chat-role-*` tokens, so they follow the theme
 * rather than pinning the rail to a dark surface. No timestamps, no badges. A consumer that can
 * turn an author into a picture may add one through `avatarFor`, and the rail then leads each line
 * with a face sized off the line's own text; without it the rail looks exactly as it did.
 */
import * as React from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../dropdown-menu'
import { Button } from '../button'
import { Input } from '../input'
import { cn } from '../utils'
import { DRAG_THRESHOLD_PX, containingBlockRect, cornerForPoint, readCorner, writeCorner, type DockCorner } from '../corner-dock'

export type ChatRailRole = 'creator' | 'player' | 'spectator'
export type ChatRailCorner = DockCorner
export type ChatRailStatus = 'pending' | 'delivered' | 'failed'

export type ChatRailMessage = {
  /** Stable identity — also what the rail diffs on to decide what is newly arrived. */
  id: string
  text: string
  /** Compared against `ownId` to decide whether this is your own line. */
  authorId: string | null
  authorName: string
  /**
   * The sender's standing, stamped by the consumer AT SEND/RECEIVE TIME. It belongs on the message
   * rather than being looked up live, so a member leaving never recolours what they already said.
   */
  role?: ChatRailRole | null
  status?: ChatRailStatus
  /** Arrived as backlog rather than as news: counts toward unread, never flashes a peek. */
  history?: boolean
}

export type ChatRailMenuItem = {
  key: string
  label: string
  icon?: React.ReactNode
  tone?: 'default' | 'destructive'
  disabled?: boolean
  onSelect: () => void
}

export type ChatRailLabels = {
  /** Name shown on your own lines. Default `you`. */
  self?: string
  placeholder?: string
  placeholderDisabled?: string
  send?: string
  empty?: string
  open?: string
  openUnread?: (count: number) => string
  close?: string
  menu?: string
  retry?: string
}

export type ChatRailProps = {
  messages: ChatRailMessage[]
  /** Your own author id — lines matching it render as yours and carry no row menu. */
  ownId?: string | null
  /** False disables the composer (e.g. no display name yet). */
  canWrite?: boolean
  onSend: (text: string) => void
  onRetry?: (id: string) => void
  /** Row menu contents. Omit for a read-only rail — no trigger is rendered. */
  menuFor?: (message: ChatRailMessage) => ChatRailMenuItem[]
  /**
   * A face for the sender of a line, rendered at the head of it. Supplied per row by the consumer,
   * exactly like `menuFor`, because turning an author id into a picture takes a roster, a profile
   * cache and a notion of who counts as a guest — none of which the rail can hold without becoming
   * a room component.
   *
   * Omit it and the rail looks as it always did: identity carried by name colour alone. Returning
   * null for a given row is the same as omitting it, so a consumer can face some senders and not
   * others without the rows disagreeing about their height — the slot is `1.35em` square, sized
   * off the line's own text, and it is only there when there is something in it.
   *
   * The node must be NON-INTERACTIVE. The name beside it already says who this is, so the slot is
   * hidden from assistive technology; anything focusable inside it would be a tab stop that
   * announces nothing. A picture, not a profile link — the row menu is where actions belong.
   */
  avatarFor?: (message: ChatRailMessage) => React.ReactNode
  /** A quiet line between the feed and the composer (e.g. "3 muted · unmute all"). */
  footer?: React.ReactNode
  defaultCorner?: ChatRailCorner
  /**
   * Whether the rail starts open. Uncontrolled, like `defaultCorner` — the rail still owns the
   * open/collapsed gesture from then on. For hosts where talking IS the screen's purpose (a
   * lobby, a waiting room) rather than a thing you might turn to mid-task.
   */
  defaultOpen?: boolean
  /**
   * Controlled open state. Pass it (with `onOpenChange`) when the host owns the gesture — a room
   * that has moved the chat bubble into its own chrome, say. Leave it out and the rail keeps
   * owning open/collapsed itself, seeded from `defaultOpen`.
   */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /**
   * Drop the rail's own dockable bubble. Only meaningful alongside `open`: without a host control
   * there would be no way left to open the rail at all.
   */
  hideTrigger?: boolean
  /**
   * Unread count, so a host that hid the trigger can badge its own control instead. Called only
   * when the count actually changes, so an inline arrow is fine — it does not have to be memoized.
   */
  onUnreadChange?: (unread: number) => void
  /** Where the docked corner is remembered. `null` disables persistence. */
  storageKey?: string | null
  /**
   * Extra room to leave at the bottom edge on top of the safe-area inset — a transport bar, a
   * bottom nav. Any CSS length. The rail cannot know what its host puts there, so the host says.
   */
  bottomClearance?: string
  /**
   * The same at the top edge — a transport bar, a room header. A rail docked top hangs BELOW it
   * rather than over it, which is what lets the panel sit under the control that opened it.
   */
  topClearance?: string
  /** Newest N lines kept in the DOM. The rail is a ticker, not an archive. */
  maxVisible?: number
  maxLength?: number
  labels?: ChatRailLabels
  className?: string
}

const PEEK_MS = 5_000
const PEEK_MAX = 3

const DEFAULT_LABELS: Required<Omit<ChatRailLabels, 'openUnread'>> & {
  openUnread: (count: number) => string
} = {
  self: 'you',
  placeholder: 'message the room…',
  placeholderDisabled: 'pick a display name to chat',
  send: 'send',
  empty: 'no messages yet — say hi',
  open: 'Open chat',
  openUnread: (count) => `Open chat, ${count} unread`,
  close: 'Close chat',
  menu: 'Message options',
  retry: 'not sent — retry',
}

/** One rail line: an optional face, a role-coloured name, the text, and (optionally) a menu
 *  revealed on hover. */
function ChatRailLine({
  message,
  isOwn,
  selfLabel,
  avatarFor,
  menuFor,
  menuLabel,
  retryLabel,
  onRetry,
  menuContainer,
  armed,
  onArm,
}: {
  message: ChatRailMessage
  isOwn: boolean
  selfLabel: string
  avatarFor?: (message: ChatRailMessage) => React.ReactNode
  menuFor?: (message: ChatRailMessage) => ChatRailMenuItem[]
  menuLabel: string
  retryLabel: string
  onRetry?: () => void
  /** Portal target for the row menu — the rail's own root, so the menu stays inside whatever
   *  theme the consumer wrapped the rail in. Portalled to <body> it would fall back to the light
   *  token set and render white-on-dark. */
  menuContainer?: HTMLElement | null
  /** True once this row has been pointed at or focused. Only then does it pay for a menu. */
  armed?: boolean
  onArm?: () => void
}) {
  const name = isOwn ? selfLabel : message.authorName
  // Unlike the menu this is resolved for every visible row: a face is what the line LOOKS like,
  // not something a gesture reveals, so there is nothing to defer it behind.
  const avatar = avatarFor?.(message) ?? null
  // `menuFor` is only consulted for the row actually being acted on: a full feed would otherwise
  // rebuild every row's item array on every keystroke, and mount a dropdown root per line.
  const items = armed && menuFor ? menuFor(message) : null

  return (
    <div
      className="ps-chat-rail__line"
      data-slot="chat-rail-line"
      data-role={isOwn ? 'self' : (message.role ?? 'spectator')}
      data-status={message.status ?? 'delivered'}
    >
      {avatar ? (
        /* Decorative: the name right beside it already says who, so a screen reader hearing both
           would hear the same person twice. */
        <span className="ps-chat-rail__avatar" data-slot="chat-rail-avatar" aria-hidden="true">
          {avatar}
        </span>
      ) : null}
      <span className="ps-chat-rail__name">{name}</span>{' '}
      <span className="ps-chat-rail__text">{message.text}</span>
      {message.status === 'failed' && onRetry ? (
        <>
          {' '}
          <button type="button" className="ps-chat-rail__retry" onClick={onRetry}>
            {retryLabel}
          </button>
        </>
      ) : null}
      {menuFor && !isOwn ? (
        <span
          className="ps-chat-rail__linemenu"
          onPointerEnter={armed ? undefined : onArm}
          onPointerDown={armed ? undefined : onArm}
          onFocusCapture={armed ? undefined : onArm}
        >
          {items && items.length > 0 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={menuLabel}
                  className="ps-chat-rail__linemenu-trigger"
                >
                  <MoreGlyph />
                </Button>
              </DropdownMenuTrigger>
              {/* The library's own menu surface, unrestyled — a chat row should not invent a
                  second kind of dropdown. */}
              <DropdownMenuContent align="start" container={menuContainer ?? undefined}>
                {items.map((item) => (
                  <DropdownMenuItem
                    key={item.key}
                    disabled={item.disabled}
                    onSelect={item.disabled ? undefined : item.onSelect}
                    variant={item.tone === 'destructive' ? 'destructive' : undefined}
                  >
                    {item.icon}
                    {item.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            // Placeholder trigger: same box, no dropdown machinery, until the row is pointed at.
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={menuLabel}
              className="ps-chat-rail__linemenu-trigger"
              onClick={onArm}
            >
              <MoreGlyph />
            </Button>
          )}
        </span>
      ) : null}
    </div>
  )
}

function MoreGlyph() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <circle cx="12" cy="12" r="1.5" />
      <circle cx="19" cy="12" r="1.5" />
      <circle cx="5" cy="12" r="1.5" />
    </svg>
  )
}

/**
 * The composer owns its own draft. Kept out of the rail body on purpose: typing would otherwise
 * re-render the whole feed on every keystroke, on a surface that is usually already spending its
 * frame budget on a live scene.
 */
function ChatRailComposer({
  canWrite,
  maxLength,
  labels,
  onSend,
}: {
  canWrite: boolean
  maxLength: number
  labels: typeof DEFAULT_LABELS
  onSend: (text: string) => void
}) {
  const [draft, setDraft] = React.useState('')
  const submit = React.useCallback(() => {
    const value = draft.trim()
    if (!value || !canWrite) return
    onSend(value)
    setDraft('')
  }, [draft, canWrite, onSend])

  return (
    <div className="ps-chat-rail__composer" data-slot="chat-rail-composer">
      {/* The library's own field and button — a chat composer is not a reason to grow a second
          set of primitives. (No ref here: Input is a plain function component, so the rail focuses
          it by query instead.) */}
      <Input
        type="text"
        className="ps-chat-rail__input"
        value={draft}
        maxLength={maxLength}
        disabled={!canWrite}
        placeholder={canWrite ? labels.placeholder : labels.placeholderDisabled}
        aria-label={labels.placeholder}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          // An IME's confirm-candidate Enter must not send the half-composed buffer.
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            submit()
          }
        }}
      />
      <Button
        type="button"
        size="sm"
        className="ps-chat-rail__send"
        onClick={submit}
        disabled={!canWrite || draft.trim().length === 0}
      >
        {labels.send}
      </Button>
    </div>
  )
}

export function ChatRail({
  messages,
  ownId = null,
  canWrite = true,
  onSend,
  onRetry,
  menuFor,
  avatarFor,
  footer,
  defaultCorner = 'bottom-left',
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  hideTrigger = false,
  onUnreadChange,
  storageKey = 'ps.chat-rail.dock',
  bottomClearance = '0px',
  topClearance = '0px',
  maxVisible = 60,
  maxLength = 500,
  labels,
  className,
}: ChatRailProps) {
  const text = { ...DEFAULT_LABELS, ...labels }
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const open = openProp ?? uncontrolledOpen
  // One writer for both modes: the uncontrolled copy still tracks, so a host that stops passing
  // `open` resumes from what the rail was actually showing rather than from `defaultOpen`.
  const setOpen = React.useCallback(
    (next: boolean) => {
      setUncontrolledOpen(next)
      onOpenChange?.(next)
    },
    [onOpenChange]
  )
  const [unread, setUnread] = React.useState(0)
  const [corner, setCorner] = React.useState<ChatRailCorner>(defaultCorner)
  const [dragOffset, setDragOffset] = React.useState<{ x: number; y: number } | null>(null)
  const [peeks, setPeeks] = React.useState<ChatRailMessage[]>([])
  const [armedRow, setArmedRow] = React.useState<string | null>(null)

  const rootRef = React.useRef<HTMLDivElement | null>(null)
  // The rail's root doubles as the portal target for row menus, so they inherit the consumer's
  // theme instead of <body>'s. Held in state because the portal needs it during render.
  const [portalHost, setPortalHost] = React.useState<HTMLDivElement | null>(null)
  const iconRef = React.useRef<HTMLButtonElement | null>(null)
  const listRef = React.useRef<HTMLDivElement | null>(null)
  const dragRef = React.useRef<{ startX: number; startY: number; moved: boolean } | null>(null)
  const suppressClickRef = React.useRef(false)
  const stickToBottom = React.useRef(true)
  const seenRef = React.useRef<Set<string> | null>(null)
  const openRef = React.useRef(open)
  openRef.current = open
  // Held the same way, and for the same reason as any other host callback: the count is what the
  // host is being told about, so the report has to be keyed to the count alone. Watching the
  // function's identity instead would fire the whole time on the inline arrow this prop invites.
  const unreadCallbackRef = React.useRef(onUnreadChange)
  unreadCallbackRef.current = onUnreadChange
  const peekTimers = React.useRef<Set<ReturnType<typeof setTimeout>>>(new Set())

  // Stable, so React does not detach/reattach it (and re-run the state setter) on every render —
  // which during a drag would be every pointer event.
  const setRoot = React.useCallback((el: HTMLDivElement | null) => {
    rootRef.current = el
    setPortalHost((prev) => (prev === el ? prev : el))
  }, [])

  React.useEffect(() => setCorner(readCorner(storageKey, defaultCorner)), [storageKey, defaultCorner])
  React.useEffect(
    () => () => {
      for (const timer of peekTimers.current) clearTimeout(timer)
      peekTimers.current.clear()
    },
    [],
  )

  // What is NEW since the last render decides both the badge and the peek. The very first pass
  // only seeds the seen-set: everything already on screen at mount is context, not news.
  React.useEffect(() => {
    const seen = seenRef.current
    if (seen === null) {
      seenRef.current = new Set(messages.map((m) => m.id))
      return
    }
    const arrivals: ChatRailMessage[] = []
    for (const message of messages) {
      if (seen.has(message.id)) continue
      seen.add(message.id)
      if (message.authorId !== null && message.authorId === ownId) continue
      arrivals.push(message)
    }
    if (arrivals.length === 0 || openRef.current) return
    setUnread((n) => n + arrivals.length)
    const fresh = arrivals.filter((m) => !m.history)
    if (fresh.length === 0) return
    setPeeks((prev) => [...prev, ...fresh].slice(-PEEK_MAX))
    for (const message of fresh) {
      const timer = setTimeout(() => {
        peekTimers.current.delete(timer)
        setPeeks((prev) => prev.filter((entry) => entry.id !== message.id))
      }, PEEK_MS)
      peekTimers.current.add(timer)
    }
  }, [messages, ownId])

  // Opening is a gesture, so closing is one too: Escape, or a pointer landing outside the rail.
  // Both scope their "is this ours?" test to the rail's own subtree — the rail portals its menus
  // into its own root, so a document-wide overlay query would let any unrelated dialog in the host
  // page silently disable closing. The outside listener only OBSERVES — it never preventDefaults,
  // so the surface underneath still receives the same gesture.
  //
  // A CONTROLLED rail does not close on an outside PRESS: the host owns the gesture, and its own
  // control necessarily sits outside the rail, so self-closing would fire on the press and the
  // host's toggle would reopen on the click — a button that looks dead. One owner, one driver.
  //
  // Escape is a different animal and stays registered either way. It is not a press on anything, so
  // there is no second event for a host trigger to answer, and it is the ONLY dismissal a keyboard
  // has. Dropping it alongside the pointer listener left a controlled rail with `hideTrigger` — a
  // host that draws its own button — with no way to be closed at all whenever that button is not on
  // screen. It routes through `setOpen`, so a controlled host still hears it via `onOpenChange`.
  const isOurs = React.useCallback((node: Node | null) => {
    const root = rootRef.current
    return Boolean(root && node && root.contains(node))
  }, [])

  React.useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // Escape belongs to our own row menu or a dialog it opened while focus is inside it.
      if (isOurs(document.activeElement)) {
        const el = document.activeElement as Element | null
        if (el?.closest('[role="menu"], [role="dialog"], [role="alertdialog"]')) return
      }
      setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOurs, open, setOpen])

  React.useEffect(() => {
    if (!open || openProp !== undefined) return undefined
    const onPointerDown = (event: PointerEvent) => {
      if (isOurs(event.target as Node | null)) return
      setOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [isOurs, open, openProp, setOpen])

  // Focus follows the gesture: into the composer on open, back to the icon on close — so the rail
  // is dismissable and reachable without a pointer. Queried rather than ref'd: the library's Input
  // is a plain function component and would silently drop a ref.
  // Seeded from `defaultOpen`, not from `false`: a rail that STARTS open was never opened by a
  // gesture, so there is no gesture for focus to follow. Seeding false made it grab the composer
  // on mount and talk over whatever the host was announcing.
  const wasOpen = React.useRef(defaultOpen)
  React.useEffect(() => {
    if (open && !wasOpen.current) {
      rootRef.current?.querySelector<HTMLInputElement>('.ps-chat-rail__input')?.focus()
    }
    if (!open && wasOpen.current) iconRef.current?.focus()
    wasOpen.current = open
  }, [open])

  const visible = messages.length > maxVisible ? messages.slice(-maxVisible) : messages

  const handleScroll = React.useCallback(() => {
    const el = listRef.current
    if (!el) return
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
  }, [])
  React.useEffect(() => {
    const el = listRef.current
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight
  }, [visible.length, open])

  const send = React.useCallback(
    (value: string) => {
      stickToBottom.current = true
      onSend(value)
    },
    [onSend],
  )

  React.useEffect(() => { unreadCallbackRef.current?.(unread) }, [unread])
  /**
   * A host that attaches the callback later — mounted without one, or its badge remounted while the
   * rail stayed put — has never been told the count that accumulated in the meantime, and the effect
   * above will not tell it until the next message arrives. Report once on that edge. Keyed to
   * "there is now a callback where there was none", not to the callback's identity, so an inline
   * arrow still does not fire this every render.
   */
  const hadUnreadCallback = React.useRef(Boolean(onUnreadChange))
  React.useEffect(() => {
    const has = Boolean(onUnreadChange)
    if (has && !hadUnreadCallback.current) onUnreadChange?.(unread)
    hadUnreadCallback.current = has
    // `unread` is deliberately absent: this fires on the callback appearing, never on the count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onUnreadChange])

  // A host-driven open clears the badge and the peeks the same way pressing the bubble would.
  React.useEffect(() => {
    if (!open) return
    setUnread(0)
    setPeeks([])
  }, [open])

  const toggle = React.useCallback(() => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    // Read the current state rather than nesting sibling updates inside setOpen's updater —
    // updaters must be pure, and React may run them more than once.
    const next = !openRef.current
    setOpen(next)
    if (next) {
      setUnread(0)
      setPeeks([])
    }
  }, [])

  const onPointerDown = React.useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
    // Cleared at the START of each gesture: a drag's synthetic click lands on whatever sits under
    // the release point, not on the icon, so the flag would otherwise eat the NEXT real tap.
    suppressClickRef.current = false
    dragRef.current = { startX: event.clientX, startY: event.clientY, moved: false }
    // Capture keeps the move/up on the icon once the pointer leaves its 34px box.
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }, [])

  const onPointerMove = React.useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
    drag.moved = true
    setDragOffset({ x: dx, y: dy })
  }, [])

  const onPointerUp = React.useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      const drag = dragRef.current
      dragRef.current = null
      setDragOffset(null)
      if (!drag?.moved) return
      suppressClickRef.current = true
      const next = cornerForPoint(event.clientX, event.clientY, containingBlockRect(rootRef.current))
      setCorner(next)
      writeCorner(storageKey, next)
    },
    [storageKey],
  )

  const [vertical, horizontal] = corner.split('-') as ['top' | 'bottom', 'left' | 'right']

  return (
    <div
      ref={setRoot}
      data-slot="chat-rail"
      className={cn('ps-chat-rail', className)}
      // NOT `data-corner`: that attribute already belongs to the brand corner-bracket decoration
      // in effects.css, which would style this element as a 9px bracket at opacity 0.
      data-dock={corner}
      data-side={horizontal}
      data-edge={vertical}
      data-open={open || undefined}
      style={
        {
          '--ps-chat-rail-bottom-clearance': bottomClearance,
          '--ps-chat-rail-top-clearance': topClearance,
          '--ps-chat-rail-peek-duration': `${PEEK_MS}ms`,
        } as React.CSSProperties
      }
    >
      {open ? (
        <div
          ref={listRef}
          onScroll={handleScroll}
          className="ps-chat-rail__feed"
          data-slot="chat-rail-feed"
          data-chat-rail-feed
        >
          {visible.length === 0 ? (
            <div className="ps-chat-rail__empty">{text.empty}</div>
          ) : (
            visible.map((message) => {
              const isOwn = message.authorId !== null && message.authorId === ownId
              return (
                <ChatRailLine
                  key={message.id}
                  message={message}
                  isOwn={isOwn}
                  selfLabel={text.self}
                  avatarFor={avatarFor}
                  menuFor={menuFor}
                  menuLabel={text.menu}
                  retryLabel={text.retry}
                  onRetry={onRetry ? () => onRetry(message.id) : undefined}
                  menuContainer={portalHost}
                  armed={armedRow === message.id}
                  onArm={() => setArmedRow(message.id)}
                />
              )
            })
          )}
        </div>
      ) : peeks.length > 0 ? (
        <div className="ps-chat-rail__peek" role="status" aria-live="polite" data-chat-rail-peek>
          {peeks.map((message) => (
            <ChatRailLine
              key={message.id}
              message={message}
              isOwn={false}
              selfLabel={text.self}
              avatarFor={avatarFor}
              menuLabel={text.menu}
              retryLabel={text.retry}
            />
          ))}
        </div>
      ) : null}

      {open && footer ? <div className="ps-chat-rail__footer">{footer}</div> : null}

      <div className="ps-chat-rail__bar" data-slot="chat-rail-bar">
        {hideTrigger ? null : (
        <button
          ref={iconRef}
          type="button"
          className="ps-chat-rail__icon"
          aria-label={open ? text.close : unread > 0 ? text.openUnread(unread) : text.open}
          aria-expanded={open}
          data-dragging={dragOffset !== null || undefined}
          data-chat-rail-toggle
          style={
            dragOffset ? { transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)` } : undefined
          }
          onClick={toggle}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            dragRef.current = null
            setDragOffset(null)
          }}
        >
          {/* Inline rather than an icon import so the glyph can't drift from the dock's geometry.
              Dimensions are attributes as well as CSS: a consumer whose reset reaches descendant
              svgs must not be able to leave this one unsized. */}
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.6}
            aria-hidden
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          {!open && unread > 0 ? (
            <span className="ps-chat-rail__badge" data-chat-rail-unread>
              {unread > 99 ? '99+' : unread}
            </span>
          ) : null}
        </button>
        )}

        {open ? (
          <ChatRailComposer
            canWrite={canWrite}
            maxLength={maxLength}
            labels={text}
            onSend={send}
          />
        ) : null}
      </div>
    </div>
  )
}
