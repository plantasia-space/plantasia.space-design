/**
 * jsdom shims for the component suite. jsdom implements the DOM tree but not the parts of the
 * pointer, capture, and scroll APIs that interactive components call — left undefined they throw
 * mid-render. These are no-ops good enough to test behaviour (which element, which state), not
 * layout (jsdom does no layout, so geometry is never asserted here).
 */
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => cleanup())

if (!('PointerEvent' in window)) {
  // @testing-library/user-event and manual pointer dispatch both need a constructable PointerEvent.
  class PointerEventPolyfill extends MouseEvent {
    pointerId: number
    constructor(type: string, params: PointerEventInit = {}) {
      super(type, params)
      this.pointerId = params.pointerId ?? 1
    }
  }
  // @ts-expect-error assigning onto the jsdom window
  window.PointerEvent = PointerEventPolyfill
}

for (const method of ['setPointerCapture', 'releasePointerCapture', 'hasPointerCapture'] as const) {
  if (!(method in Element.prototype)) {
    // @ts-expect-error patching the prototype for jsdom
    Element.prototype[method] = () => {}
  }
}

if (!Element.prototype.scrollTo) {
  Element.prototype.scrollTo = () => {}
}

if (!('scrollIntoView' in Element.prototype)) {
  // Components that bring an element on screen (the tutorial runner) call it on every step.
  Element.prototype.scrollIntoView = () => {}
}
