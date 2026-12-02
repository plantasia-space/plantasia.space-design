/**
 * OrchideaChatText: the small Markdown set it shapes, and what it refuses. Model text is untrusted, so
 * markup never becomes elements and a link is a link only when the site allows its address.
 */
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { OrchideaChatText } from '../src/react/orchidea-chat/orchidea-chat-text'

const allowOwn = (href: URL) => href.origin === 'https://plantasia.space'

describe('OrchideaChatText', () => {
  it('shapes bold, italic and code', () => {
    const { container } = render(<OrchideaChatText>{'Turn **Glow** up, *gently*, with `glow.amount`.'}</OrchideaChatText>)
    expect(container.querySelector('strong')?.textContent).toBe('Glow')
    expect(container.querySelector('em')?.textContent).toBe('gently')
    expect(container.querySelector('code')?.textContent).toBe('glow.amount')
  })

  it('makes lists, ordered and not, and keeps paragraphs apart', () => {
    const { container } = render(<OrchideaChatText>{'Two ways:\n- first\n- **second**\n\nThen:\n1. open\n2. save'}</OrchideaChatText>)
    expect([...container.querySelectorAll('ul li')].map((li) => li.textContent)).toEqual(['first', 'second'])
    expect([...container.querySelectorAll('ol li')].map((li) => li.textContent)).toEqual(['open', 'save'])
    expect(container.querySelectorAll('p')).toHaveLength(2)
  })

  it('never turns text into markup', () => {
    const { container } = render(<OrchideaChatText>{'<img src=x onerror=alert(1)> **<b>hi</b>**'}</OrchideaChatText>)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('b')).toBeNull()
    expect(container.querySelector('strong')?.textContent).toBe('<b>hi</b>')
  })

  it('links only what the site allows, and only http(s)', () => {
    const { container } = render(
      <OrchideaChatText linkAllowed={allowOwn}>
        {'[Pricing](https://plantasia.space/en/pricing) [elsewhere](https://evil.example/) [run](javascript:alert(1))'}
      </OrchideaChatText>
    )
    const links = [...container.querySelectorAll('a')]
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['https://plantasia.space/en/pricing'])
    expect(container.textContent).toContain('elsewhere')
    expect(container.textContent).toContain('run')
  })

  it('links nothing without a rule', () => {
    const { container } = render(<OrchideaChatText>{'[Pricing](https://plantasia.space/en/pricing)'}</OrchideaChatText>)
    expect(container.querySelector('a')).toBeNull()
    expect(container.textContent).toBe('Pricing')
  })

  it('opens another site in a new tab without opener', () => {
    const { container } = render(<OrchideaChatText linkAllowed={allowOwn}>{'[Pricing](https://plantasia.space/en/pricing)'}</OrchideaChatText>)
    const a = container.querySelector('a')
    expect(a?.getAttribute('target')).toBe('_blank')
    expect(a?.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('leaves lone asterisks and snake_case alone', () => {
    const { container } = render(<OrchideaChatText>{'2 * 3 * 4 and glow_amount_max'}</OrchideaChatText>)
    expect(container.querySelector('em')).toBeNull()
    expect(container.textContent).toBe('2 * 3 * 4 and glow_amount_max')
  })
})
