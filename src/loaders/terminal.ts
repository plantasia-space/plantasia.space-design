// The loader's words, as an old-machine terminal: a block cursor that keeps blinking while it
// waits. On a new line it deletes back to what the two lines share ("Loading ") and types the rest.
// Built from the Typewriter text effect Entangled Worlds Studio already has.
//
// Light: the blink is a compositor animation, and the line is on the frame clock only while it types.

import { onFrame, prefersReducedMotion } from './clock'

/** Milliseconds per character deleted. */
export const DELETE_MS = 28
/** Milliseconds per character typed. */
export const TYPE_MS = 62
/** One blink of the cursor: shown for the first half. */
const BLINK_MS = 1000

/**
 * The typing itself, without a DOM: what is shown at a moment. `set` starts a new line;
 * `advance(now)` moves it on to `now` and returns the text shown.
 */
export class TerminalTyping {
  shown = ''
  target = ''
  private next = 0
  private phase: 'idle' | 'delete' | 'type' = 'idle'

  set(line: string, now: number): void {
    if (line === this.target) return
    this.target = line
    this.next = now
    this.phase = line.startsWith(this.shown) ? 'type' : 'delete'
  }

  /** Skip to the whole line, as with reduced motion. */
  finish(): string {
    this.shown = this.target
    this.phase = 'idle'
    return this.shown
  }

  get busy(): boolean {
    return this.phase !== 'idle'
  }

  advance(now: number): string {
    while (now >= this.next && this.phase !== 'idle') {
      if (this.phase === 'delete') {
        this.shown = this.shown.slice(0, -1)
        this.next += DELETE_MS
        if (this.target.startsWith(this.shown)) this.phase = 'type'
      } else {
        if (this.shown.length >= this.target.length) {
          this.phase = 'idle'
          break
        }
        this.shown = this.target.slice(0, this.shown.length + 1)
        this.next += TYPE_MS
        if (this.shown.length >= this.target.length) this.phase = 'idle'
      }
    }
    return this.shown
  }
}

/** A Terminal line mounted in an element. */
export interface TerminalText {
  /**
   * Type a new line in (deleting back to what it shares with the current one first). With
   * `instant`, the line shows at once and is not announced: for a counter that changes many times
   * a second (a download's size), which would otherwise never finish typing.
   */
  set(line: string, opts?: { instant?: boolean }): void
  destroy(): void
}

const BLINK: Keyframe[] = [
  { opacity: 1, offset: 0 },
  { opacity: 1, offset: 0.5 },
  { opacity: 0, offset: 0.5 },
  { opacity: 0, offset: 1 },
]

/**
 * Mount the Terminal words in `host`: the typed text, the block cursor, and the whole line for
 * screen readers. The host keeps its own font (the title font, by the design) and alignment;
 * put it inside a `role="status"` region so the line is announced.
 */
export function mountTerminalText(host: HTMLElement, line = ''): TerminalText {
  const doc = host.ownerDocument
  const shown = doc.createElement('span')
  shown.setAttribute('aria-hidden', 'true')
  // Kept line breaks, and a long line wraps inside its box.
  shown.style.whiteSpace = 'pre-wrap'
  shown.style.overflowWrap = 'anywhere'
  const typed = doc.createElement('span')
  const cursor = doc.createElement('span')
  cursor.textContent = '█'
  cursor.style.marginLeft = '0.12em'
  cursor.style.fontSize = '0.8em'
  cursor.style.display = 'inline-block'
  shown.append(typed, cursor)
  const spoken = doc.createElement('span')
  Object.assign(spoken.style, {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)',
    whiteSpace: 'nowrap',
  })
  host.append(shown, spoken)

  const still = prefersReducedMotion()
  // The blink runs on the compositor, not on the frame clock; a still cursor with reduced motion.
  const blink = still ? null : cursor.animate?.(BLINK, { duration: BLINK_MS, iterations: Infinity })

  const typing = new TerminalTyping()
  let stop: (() => void) | null = null
  const render = (now: number): void => {
    const text = still ? typing.finish() : typing.advance(now)
    if (typed.textContent !== text) typed.textContent = text
    if (!typing.busy && stop) {
      stop()
      stop = null
    }
  }
  const set = (next: string, opts?: { instant?: boolean }): void => {
    if (opts?.instant) {
      typing.set(next, 0)
      const text = typing.finish()
      if (typed.textContent !== text) typed.textContent = text
      stop?.()
      stop = null
      return
    }
    if (spoken.textContent !== next) spoken.textContent = next
    typing.set(next, performance.now())
    render(performance.now())
    if (typing.busy && !stop) stop = onFrame(render)
  }
  set(line)

  return {
    set,
    destroy() {
      stop?.()
      stop = null
      blink?.cancel()
      shown.remove()
      spoken.remove()
    },
  }
}
