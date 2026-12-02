/**
 * ChatRail demo. The rail is `position: fixed`, so each preview is given its own containing block
 * (a `transform` on the frame does that) — that way four docked rails can sit side by side on one
 * page instead of fighting over the viewport corners.
 *
 * The live frame is wired to a fake transport so the whole behaviour is exercisable: send a line,
 * watch a peer arrive as a peek while collapsed, drag the icon between corners, open the row menu.
 */
import * as React from 'react'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  ChatRail,
  type ChatRailMessage,
  type ChatRailMenuItem,
} from '../../../src/react'

const SEED: ChatRailMessage[] = [
  { id: 'm1', text: 'welcome to the room', authorId: 'a', authorName: 'Bruna', role: 'creator' },
  { id: 'm2', text: 'this world is beautiful', authorId: 'b', authorName: 'Maar', role: 'player' },
  { id: 'm3', text: 'just watching', authorId: 'c', authorName: 'kepler_7', role: 'spectator' },
  { id: 'm4', text: 'great', authorId: 'me', authorName: 'you' },
]

const PEERS = [
  { authorId: 'a', authorName: 'Bruna', role: 'creator' as const, text: 'anyone on the pad?' },
  { authorId: 'b', authorName: 'Maar', role: 'player' as const, text: 'switching to the moon' },
  { authorId: 'c', authorName: 'kepler_7', role: 'spectator' as const, text: 'sounds huge' },
]

/**
 * A face per author, the way a consumer would supply one: a picture where there is one, an initial
 * where there is not. `size` is set to `100%` rather than a pixel count — the rail sizes its slot
 * off the line's own text, and `Avatar` writes its size as an inline style that a class cannot beat.
 */
const FACES: Record<string, string | null> = {
  a: 'https://i.pravatar.cc/64?img=47',
  b: 'https://i.pravatar.cc/64?img=12',
  c: null, // no picture — a guest falls back to an initial
  me: 'https://i.pravatar.cc/64?img=31',
}

function avatarFor(message: ChatRailMessage) {
  const src = message.authorId ? FACES[message.authorId] : null
  return (
    <Avatar style={{ width: '100%', height: '100%' }}>
      {src ? <AvatarImage src={src} alt="" /> : null}
      <AvatarFallback>{message.authorName.trim().charAt(0).toUpperCase()}</AvatarFallback>
    </Avatar>
  )
}

function Frame({
  label,
  height = 260,
  children,
}: {
  label: string
  height?: number
  children: React.ReactNode
}) {
  return (
    <div>
      <div
        style={{
          fontFamily: 'ui-monospace, monospace',
          fontSize: 10,
          letterSpacing: '.12em',
          textTransform: 'uppercase',
          opacity: 0.45,
          marginBottom: 8,
        }}
      >
        {label}
      </div>
      <div
        style={{
          position: 'relative',
          transform: 'translateZ(0)',
          overflow: 'hidden',
          width: 420,
          height,
          border: '1px solid var(--border)',
          background: 'radial-gradient(120% 90% at 40% 70%, #12261f, #07080b 70%)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: '38%',
            top: '22%',
            width: 104,
            height: 104,
            borderRadius: '50%',
            background: 'radial-gradient(circle at 35% 30%, #3f7a5b, #0d1a14)',
            opacity: 0.7,
          }}
        />
        {children}
      </div>
    </div>
  )
}

export function ChatRailDemo() {
  const [messages, setMessages] = React.useState<ChatRailMessage[]>(SEED)
  const nextId = React.useRef(5)
  const nextPeer = React.useRef(0)

  const send = React.useCallback((text: string) => {
    const id = `m${nextId.current++}`
    setMessages((prev) => [...prev, { id, text, authorId: 'me', authorName: 'you' }])
  }, [])

  const incoming = React.useCallback(() => {
    const peer = PEERS[nextPeer.current++ % PEERS.length]
    const id = `m${nextId.current++}`
    setMessages((prev) => [...prev, { id, ...peer }])
  }, [])

  const menuFor = React.useCallback(
    (message: ChatRailMessage): ChatRailMenuItem[] => [
      { key: 'mute', label: 'Mute here', onSelect: () => {} },
      { key: 'report', label: 'Report message', onSelect: () => {} },
      {
        key: 'block',
        label: `Block ${message.authorName}`,
        tone: 'destructive',
        onSelect: () => {},
      },
    ],
    [],
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      <p style={{ fontSize: 14, lineHeight: 1.6, opacity: 0.7, maxWidth: 660, margin: 0 }}>
        A chat that lays over a live surface instead of boxing it in. Collapsed it is one dockable
        icon with a soft unread badge; a new message flashes as a compact line and clears itself;
        opening gives a feed with a compose bar beside the icon. Every line sits on its own opaque
        slab, sized to its words — a small footprint that stays readable over anything. Sender
        identity is name colour only — creator, player, spectator, you.
      </p>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <button type="button" onClick={incoming} style={{ padding: '6px 12px', fontSize: 13 }}>
          simulate an incoming message
        </button>
        <span style={{ fontSize: 12, opacity: 0.55 }}>
          collapse the live rail first to see it peek · drag the icon to re-dock
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22 }}>
        <Frame label="Live · bottom-left" height={300}>
          <ChatRail
            messages={messages}
            ownId="me"
            onSend={send}
            menuFor={menuFor}
            avatarFor={avatarFor}
            storageKey={null}
            defaultCorner="bottom-left"
          />
        </Frame>

        <Frame label="Docked top-right (mirrored)" height={300}>
          <ChatRail
            messages={SEED}
            ownId="me"
            onSend={() => {}}
            menuFor={menuFor}
            avatarFor={avatarFor}
            storageKey={null}
            defaultCorner="top-right"
          />
        </Frame>

        {/* No `avatarFor` — the rail's original look, name colour alone. */}
        <Frame label="Read-only · no row menu · no faces">
          <ChatRail messages={SEED} ownId="me" onSend={() => {}} storageKey={null} />
        </Frame>

        <Frame label="Cannot write yet">
          <ChatRail
            messages={SEED}
            ownId="me"
            canWrite={false}
            onSend={() => {}}
            storageKey={null}
            defaultCorner="bottom-right"
          />
        </Frame>
      </div>
    </div>
  )
}
