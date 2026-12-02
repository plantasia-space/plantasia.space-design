import * as React from 'react'

// ---- text ---------------------------------------------------------------------------------------

export interface OrchideaChatTextProps {
  /** The words, in a small Markdown set: **bold**, *italic*, `code`, `- ` and `1. ` lists, [links](https://…). */
  children: string
  /** Whether a link may be a link. One it refuses (and any that is not http/https) shows as its words
   *  only. Without one, no link is a link: model text can hold any address. */
  linkAllowed?: (href: URL) => boolean
}

type Inline = (text: string, key: string) => React.ReactNode[]

const LIST = /^\s*(?:([-*•])|(\d+)[.)])\s+(.*)$/

/**
 * What Orchidea says, lightly formatted: bold, italic, code, short lists and allowed links, so a reply
 * can lean on its key word. Built from React elements, never from HTML, so the words cannot add
 * markup of their own. Anything outside the set reads as the plain text it is.
 */
function OrchideaChatText({ children, linkAllowed }: OrchideaChatTextProps) {
  const inline: Inline = (text, key) => inlineNodes(text, key, linkAllowed)
  const blocks: React.ReactNode[] = []
  const lines = children.replace(/\r\n?/g, '\n').split('\n')
  let paragraph: string[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  const flushParagraph = () => {
    if (!paragraph.length) return
    const key = `p${blocks.length}`
    blocks.push(<p key={key} className="ps-orchidea-chat__text-p">{inline(paragraph.join('\n'), key)}</p>)
    paragraph = []
  }
  const flushList = () => {
    if (!list) return
    const key = `l${blocks.length}`
    const items = list.items.map((item, i) => <li key={i}>{inline(item, `${key}-${i}`)}</li>)
    blocks.push(list.ordered ? <ol key={key} className="ps-orchidea-chat__text-list">{items}</ol> : <ul key={key} className="ps-orchidea-chat__text-list">{items}</ul>)
    list = null
  }
  for (const line of lines) {
    const item = LIST.exec(line)
    if (item) {
      flushParagraph()
      const ordered = Boolean(item[2])
      if (list && list.ordered !== ordered) flushList()
      list ??= { ordered, items: [] }
      list.items.push(item[3])
    } else if (!line.trim()) {
      flushParagraph()
      flushList()
    } else {
      flushList()
      paragraph.push(line)
    }
  }
  flushParagraph()
  flushList()
  return <div data-slot="orchidea-chat-text" className="ps-orchidea-chat__text">{blocks}</div>
}

// `code`, **bold**, *italic* / _italic_, [words](address): the first one in the text wins, then the rest.
const TOKEN = /`([^`\n]+)`|\*\*(.+?)\*\*|(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])|(?<![\w_])_(?!\s)(.+?)(?<!\s)_(?![\w_])|\[([^\]\n]+)\]\(([^)\s]+)\)/

function inlineNodes(text: string, key: string, linkAllowed: OrchideaChatTextProps['linkAllowed']): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  let rest = text
  let n = 0
  while (rest) {
    const match = TOKEN.exec(rest)
    if (!match) {
      nodes.push(rest)
      break
    }
    if (match.index) nodes.push(rest.slice(0, match.index))
    const k = `${key}-${n++}`
    const [, code, bold, star, under, words, href] = match
    if (code !== undefined) nodes.push(<code key={k}>{code}</code>)
    else if (bold !== undefined) nodes.push(<strong key={k}>{inlineNodes(bold, k, linkAllowed)}</strong>)
    else if (star !== undefined || under !== undefined) nodes.push(<em key={k}>{inlineNodes(star ?? under, k, linkAllowed)}</em>)
    else nodes.push(link(words, href, k, linkAllowed))
    rest = rest.slice(match.index + match[0].length)
  }
  return nodes
}

function link(words: string, href: string, key: string, linkAllowed: OrchideaChatTextProps['linkAllowed']): React.ReactNode {
  let url: URL | null = null
  try {
    url = new URL(href, typeof window === 'undefined' ? undefined : window.location.href)
  } catch {
    url = null
  }
  if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:') || !linkAllowed?.(url)) return words
  const away = typeof window === 'undefined' || url.origin !== window.location.origin
  return (
    <a key={key} href={url.href} {...(away ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {words}
    </a>
  )
}

export { OrchideaChatText }
