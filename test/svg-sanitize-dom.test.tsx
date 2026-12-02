import { describe, expect, it } from 'vitest'
import { sanitizeSvg, normalizeSvg } from '../src/react/icons/svg-transform'

// Inline the result the way <Icon> does and look at what the browser would hold.
function inline(markup: string): HTMLSpanElement {
  const span = document.createElement('span')
  span.innerHTML = markup
  return span
}

function attrs(root: Element): string[] {
  return [root, ...Array.from(root.querySelectorAll('*'))].flatMap((el) =>
    Array.from(el.attributes).map((a) => `${a.name}=${a.value}`),
  )
}

describe('sanitizeSvg with a DOM', () => {
  it('drops script, handlers and javascript: links in every spelling', () => {
    const out = sanitizeSvg(
      '<svg/onload=alert(1) viewBox="0 0 24 24">' +
        '<script>alert(2)</script>' +
        '<path d="M0 0"onclick="a()" fill="red"/>' +
        '<a href="&#106;avascript:alert(3)"><path d="M1 1"/></a>' +
        '<a xlink:href="java&#x09;script:alert(4)"><path d="M2 2"/></a>' +
        '</svg>',
    )
    const span = inline(out)
    expect(span.querySelector('script')).toBeNull()
    expect(Array.from(span.querySelectorAll('a')).some((a) => a.hasAttribute('href') || a.hasAttribute('xlink:href'))).toBe(false)
    expect(attrs(span).some((a) => /^on/i.test(a) || /javascript/i.test(a))).toBe(false)
    expect(span.querySelector('path[d="M0 0"]')?.getAttribute('fill')).toBe('red')
    expect(span.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 24 24')
  })

  it('drops foreignObject and HTML that breaks out of the svg', () => {
    const out = sanitizeSvg(
      '<svg viewBox="0 0 24 24"><foreignObject><iframe src="https://example.com"></iframe>' +
        '<img src=x onerror=alert(1)></foreignObject><path d="M0 0"/><p>hi</p><img src=x></svg>',
    )
    const span = inline(out)
    expect(span.querySelector('foreignObject, iframe, img, p')).toBeNull()
    expect(span.querySelector('path')).toBeTruthy()
  })

  it('keeps references inside the icon and drops external ones', () => {
    const out = sanitizeSvg(
      '<svg viewBox="0 0 24 24"><defs><path id="p" d="M0 0"/></defs>' +
        '<use href="#p"/><use xlink:href="#p"/>' +
        '<use href="https://evil.example/sprite.svg#p"/><use href="data:image/svg+xml,&lt;svg/&gt;"/>' +
        '<rect mask="url(#m)" fill="url(https://evil.example/x)" width="1" height="1"/></svg>',
    )
    const span = inline(out)
    const uses = Array.from(span.querySelectorAll('use'))
    const hrefs = uses.map((u) => u.getAttribute('href') ?? u.getAttribute('xlink:href'))
    expect(hrefs.filter((h) => h === '#p')).toHaveLength(2)
    expect(hrefs.some((h) => h && !h.startsWith('#'))).toBe(false)
    const rect = span.querySelector('rect')!
    expect(rect.getAttribute('mask')).toBe('url(#m)')
    expect(rect.hasAttribute('fill')).toBe(false)
  })

  it('keeps a plain style block and drops one that loads something', () => {
    const kept = inline(sanitizeSvg('<svg><style>.a{fill:currentColor}</style><path class="a" d="M0 0"/></svg>'))
    expect(kept.querySelector('style')?.textContent).toContain('currentColor')
    const dropped = inline(
      sanitizeSvg('<svg><style>@import url(https://evil.example/x.css);</style><path d="M0 0"/></svg>'),
    )
    expect(dropped.querySelector('style')).toBeNull()
    const escaped = inline(sanitizeSvg('<svg><style>.a{background:\\75rl(x)}</style></svg>'))
    expect(escaped.querySelector('style')).toBeNull()
  })

  it('takes the svg out of a full file (prolog, doctype, comments)', () => {
    const out = normalizeSvg(
      '<?xml version="1.0"?><!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x"><!-- made by -->' +
        '<svg xmlns="http://www.w3.org/2000/svg" width="20in" height="18in" viewBox="0 0 10 10">' +
        '<defs><style type="text/css"><![CDATA[ .fil0 {fill:currentColor} ]]></style></defs>' +
        '<g><metadata id="m"/><path class="fil0" d="M1 1"/></g></svg>',
    )
    expect(out.startsWith('<svg')).toBe(true)
    const svg = inline(out).querySelector('svg')!
    expect(svg.getAttribute('width')).toBe('100%')
    expect(svg.getAttribute('viewBox')).toBe('0 0 10 10')
    expect(svg.querySelector('style')?.textContent).toContain('.fil0 {fill:currentColor}')
    expect(svg.querySelector('path.fil0')).toBeTruthy()
  })

  it('returns nothing when there is no svg', () => {
    expect(sanitizeSvg('<img src=x onerror=alert(1)>')).toBe('')
  })
})

describe('sanitizeSvg keeps what icons draw with', () => {
  it('keeps a switch-wrapped drawing and a link to an inside id', () => {
    const span = inline(
      sanitizeSvg(
        '<svg viewBox="0 0 24 24"><switch><foreignObject requiredExtensions="x"/><g><path d="M0 0L24 24"/></g></switch>' +
          '<a href="#p"><path d="M1 1"/></a></svg>',
      ),
    )
    expect(span.querySelector('switch path')).toBeTruthy()
    expect(span.querySelector('foreignObject')).toBeNull()
    expect(span.querySelector('a')?.getAttribute('href')).toBe('#p')
  })

  it('keeps animations, but not one that rewrites a link or a handler', () => {
    const span = inline(
      sanitizeSvg(
        '<svg viewBox="0 0 24 24"><path d="M0 0"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1s" repeatCount="indefinite"/></path>' +
          '<a href="#p"><set attributeName="href" to="javascript:alert(1)"/><animate attributeName="xlink:href" values="javascript:alert(2)"/><set attributeName="onclick" to="alert(3)"/><path d="M1 1"/></a></svg>',
      ),
    )
    expect(span.querySelector('animateTransform')?.getAttribute('repeatCount')).toBe('indefinite')
    expect(span.querySelector('set, animate')).toBeNull()
    expect(span.innerHTML).not.toMatch(/javascript|alert/)
  })

  it('keeps presentation attributes and harmless CSS escapes', () => {
    const span = inline(
      sanitizeSvg(
        '<svg viewBox="0 0 24 24"><style>.st0{fill:#333} .q::before{content:"\\201C"}</style>' +
          '<g transform-origin="center" transform="rotate(45)" pointer-events="none"><path class="st0" d="M0 0" aria-label="a\\b"/></g></svg>',
      ),
    )
    expect(span.querySelector('style')?.textContent).toContain('.st0{fill:#333}')
    const g = span.querySelector('g')!
    expect(g.getAttribute('transform-origin')).toBe('center')
    expect(g.getAttribute('pointer-events')).toBe('none')
    expect(span.querySelector('path')?.getAttribute('aria-label')).toBe('a\\b')
  })

  it('refuses CSS that loads from outside or pins itself over the page', () => {
    const span = inline(
      sanitizeSvg(
        '<svg viewBox="0 0 24 24" style="background-image:image-set(\'https://evil.example/t.png\' 1x)">' +
          '<rect style="position:fixed;inset:0" width="1" height="1"/>' +
          '<circle style="background:-webkit-image-set(url(https://evil.example/a) 1x)" r="1"/>' +
          '<style>.a{background:\\69mage-set("https://evil.example/b" 1x)}</style></svg>',
      ),
    )
    expect(span.innerHTML).not.toContain('evil.example')
    expect(span.querySelector('rect')?.hasAttribute('style')).toBe(false)
    expect(span.querySelector('style')).toBeNull()
  })
})
