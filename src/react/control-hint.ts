import { tooltipContentClass, HINT_HOVER_DELAY_MS } from './tooltip'

type ControlHintOptions = {
  getText: () => string
  placement?: 'top' | 'bottom' | 'auto'
  getContainer?: () => HTMLElement
  className?: string
  enabled?: boolean
}

let nextHintId = 0
let activeHint: ControlHint | null = null

/** Contextual hints for existing DOM/canvas controls that cannot be wrapped in a React trigger. */
export class ControlHint {
  private node: HTMLDivElement | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  private enabled: boolean
  private suppressed = false
  private pointerDown = false
  private focused = false
  private hovered = false
  private disposed = false
  private nativeTitle: string | null
  private addedLabel: string | null = null
  private readonly id = `control-hint-${++nextHintId}`

  constructor(private element: HTMLElement, private options: ControlHintOptions) {
    this.enabled = options.enabled ?? true
    this.nativeTitle = element.getAttribute('title')
    if (!element.hasAttribute('aria-label') && !element.hasAttribute('aria-labelledby') && !element.textContent?.trim()) {
      this.addedLabel = this.nativeTitle ?? element.getAttribute('data-hint')
      if (this.addedLabel) element.setAttribute('aria-label', this.addedLabel)
    }
    element.removeAttribute('title')
    element.addEventListener('pointerenter', this.onEnter)
    element.addEventListener('pointerleave', this.onLeave)
    element.addEventListener('pointerdown', this.onPress, true)
    element.addEventListener('click', this.onActivate, true)
    element.addEventListener('focusin', this.onFocus)
    element.addEventListener('focusout', this.onBlur)
    element.addEventListener('keydown', this.onTriggerKey, true)
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    if (!enabled) {
      if (this.hovered || this.focused || this.timer !== null || this.node) this.suppressed = true
      this.hide()
    }
  }

  private syncNativeTitle() {
    const title = this.element.getAttribute('title')
    if (title === null) return
    this.nativeTitle = title
    this.element.removeAttribute('title')
    if (this.addedLabel && this.element.getAttribute('aria-label') === this.addedLabel) {
      this.addedLabel = title
      this.element.setAttribute('aria-label', title)
    }
  }

  refresh() {
    this.syncNativeTitle()
    if (this.node) {
      this.node.textContent = this.options.getText()
      if (!this.node.textContent) this.hide()
      else this.position()
    }
  }

  private cancelTimer() {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = null
  }

  private activate() {
    if (activeHint !== this) activeHint?.dismiss()
    activeHint = this
    document.addEventListener('keydown', this.onDocumentKey, true)
    document.addEventListener('tooltip.open', this.onOtherTooltip)
    document.addEventListener('pointerdown', this.onOutsidePress, true)
    window.addEventListener('scroll', this.onActivate, true)
    window.addEventListener('resize', this.onActivate)
  }

  private show() {
    this.cancelTimer()
    if (!this.enabled || this.suppressed || this.disposed || !this.element.isConnected) { this.hide(); return }
    this.syncNativeTitle()
    const text = this.options.getText()
    if (!text) { this.hide(); return }
    this.activate()
    document.dispatchEvent(new CustomEvent('tooltip.open', { detail: this }))
    const container = this.options.getContainer?.() ?? document.body
    const node = document.createElement('div')
    node.id = this.id
    node.dataset.slot = 'control-hint'
    node.className = `${tooltipContentClass} ${this.options.className ?? ''}`
    node.setAttribute('role', 'tooltip')
    node.textContent = text
    Object.assign(node.style, {
      position: 'fixed', zIndex: '2000', maxWidth: 'min(18rem, 80vw)',
      pointerEvents: 'auto', padding: '0.375rem 0.75rem',
      borderRadius: 'calc(var(--radius, 0.625rem) - 2px)',
    })
    this.node?.remove()
    container.appendChild(node)
    this.node = node
    const descriptions = (this.element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
    this.element.setAttribute('aria-describedby', [...new Set([...descriptions, this.id])].join(' '))
    this.position()
    document.addEventListener('pointermove', this.onMove)
  }

  private position() {
    if (!this.node) return
    const rect = this.element.getBoundingClientRect()
    const tip = this.node.getBoundingClientRect()
    const margin = 10
    let side = this.options.placement ?? 'top'
    if (side === 'auto') side = rect.top >= tip.height + margin ? 'top' : 'bottom'
    if (side === 'top' && rect.top < tip.height + margin) side = 'bottom'
    if (side === 'bottom' && rect.bottom + tip.height + margin > window.innerHeight) side = 'top'
    const left = Math.max(margin, Math.min(rect.left + rect.width / 2 - tip.width / 2, window.innerWidth - tip.width - margin))
    const top = Math.max(margin, Math.min(side === 'bottom' ? rect.bottom + margin : rect.top - tip.height - margin, window.innerHeight - tip.height - margin))
    this.node.dataset.side = side
    this.node.style.left = `${left}px`
    this.node.style.top = `${top}px`
  }

  private hide() {
    this.cancelTimer()
    this.node?.remove()
    this.node = null
    const descriptions = (this.element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(id => id && id !== this.id)
    if (descriptions.length) this.element.setAttribute('aria-describedby', descriptions.join(' '))
    else this.element.removeAttribute('aria-describedby')
    document.removeEventListener('pointermove', this.onMove)
    document.removeEventListener('keydown', this.onDocumentKey, true)
    document.removeEventListener('tooltip.open', this.onOtherTooltip)
    document.removeEventListener('pointerdown', this.onOutsidePress, true)
    window.removeEventListener('scroll', this.onActivate, true)
    window.removeEventListener('resize', this.onActivate)
    if (activeHint === this) activeHint = null
  }

  private dismiss() { this.suppressed = true; this.hide() }
  private onEnter = (event: PointerEvent) => {
    if (event.pointerType === 'touch' || event.buttons || !this.enabled || this.suppressed) return
    this.hovered = true
    this.activate()
    this.timer = setTimeout(() => this.show(), HINT_HOVER_DELAY_MS)
  }
  private onLeave = () => {
    this.hovered = false
    this.pointerDown = false
    this.suppressed = false
    this.cancelTimer()
    if (!this.node && !this.focused) this.hide()
    // Once visible, the document pointer handler keeps the bridge to the hint hoverable.
  }
  private onPress = () => { this.pointerDown = true; this.dismiss() }
  private onActivate = () => this.dismiss()
  private onFocus = () => {
    this.focused = true
    if (!this.pointerDown) this.show()
  }
  private onBlur = () => {
    this.focused = false
    this.pointerDown = false
    this.suppressed = false
    this.hide()
  }
  private onTriggerKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') this.dismiss()
  }
  private onDocumentKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') this.dismiss()
  }
  private onOtherTooltip = (event: Event) => { if ((event as CustomEvent).detail !== this) this.dismiss() }
  private onOutsidePress = (event: PointerEvent) => {
    if (!this.element.contains(event.target as Node)) this.dismiss()
  }
  private onMove = (event: PointerEvent) => {
    if (!this.node || this.hovered || this.focused) return
    const trigger = this.element.getBoundingClientRect()
    const tip = this.node.getBoundingClientRect()
    // The bounding corridor includes the small gap between the trigger and hint.
    const left = Math.min(trigger.left, tip.left)
    const right = Math.max(trigger.right, tip.right)
    const top = Math.min(trigger.top, tip.top)
    const bottom = Math.max(trigger.bottom, tip.bottom)
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) this.hide()
  }

  dispose() {
    this.disposed = true
    this.hide()
    this.element.removeEventListener('pointerenter', this.onEnter)
    this.element.removeEventListener('pointerleave', this.onLeave)
    this.element.removeEventListener('pointerdown', this.onPress, true)
    this.element.removeEventListener('click', this.onActivate, true)
    this.element.removeEventListener('focusin', this.onFocus)
    this.element.removeEventListener('focusout', this.onBlur)
    this.element.removeEventListener('keydown', this.onTriggerKey, true)
    if (this.addedLabel && this.element.getAttribute('aria-label') === this.addedLabel) this.element.removeAttribute('aria-label')
    if (this.nativeTitle !== null && !this.element.hasAttribute('title')) this.element.setAttribute('title', this.nativeTitle)
  }
}
