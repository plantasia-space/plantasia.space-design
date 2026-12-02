'use client'

import * as React from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'

import { cn } from './utils'

const HINT_HOVER_DELAY_MS = 1000

const tooltipContentClass =
  'bg-primary text-primary-foreground animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 w-fit origin-(--radix-tooltip-content-transform-origin) rounded-md px-3 py-1.5 text-xs text-balance'

type TooltipConfig = {
  /** Globally enable/disable tooltips (e.g. bound to an app-level user setting). */
  enabled: boolean
}

const TooltipConfigContext = React.createContext<TooltipConfig>({ enabled: true })
const TooltipInteractionContext = React.createContext<{ dismiss: () => void; reset: () => void; isSuppressed: () => boolean; arm: () => void }>({
  dismiss: () => {},
  reset: () => {},
  isSuppressed: () => false,
  arm: () => {},
})

/**
 * Optional app-level switch for every package-rendered tooltip below it
 * (including tooltips inside composed components such as the sidebar).
 * Without it, tooltips are always enabled.
 */
function TooltipConfigProvider({
  enabled = true,
  children,
}: Partial<TooltipConfig> & { children: React.ReactNode }) {
  const value = React.useMemo(() => ({ enabled }), [enabled])
  return <TooltipConfigContext.Provider value={value}>{children}</TooltipConfigContext.Provider>
}

function useTooltipConfig() {
  return React.useContext(TooltipConfigContext)
}

function TooltipProvider({
  delayDuration = HINT_HOVER_DELAY_MS,
  skipDelayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      skipDelayDuration={skipDelayDuration}
      {...props}
    />
  )
}

function Tooltip({
  enabled: enabledProp,
  open,
  defaultOpen,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root> & {
  /** Overrides the TooltipConfigProvider value for this tooltip only. */
  enabled?: boolean
}) {
  const { enabled: enabledFromConfig } = useTooltipConfig()
  const enabled = enabledProp ?? enabledFromConfig
  const enabledRef = React.useRef(enabled)
  enabledRef.current = enabled
  const suppressedRef = React.useRef(false)

  // Keep `open` always defined so the Radix root never flips between controlled
  // (`false`) and uncontrolled (`undefined`), which triggers React's
  // "changing from uncontrolled to controlled" warning whenever `enabled`
  // settles asynchronously (store hydration, media-query effects).
  const isControlled = open !== undefined
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen ?? false)
  const currentOpen = isControlled ? open : internalOpen
  const escapeRef = React.useRef<((event: KeyboardEvent) => void) | null>(null)
  const disarm = React.useCallback(() => {
    if (escapeRef.current) document.removeEventListener('keydown', escapeRef.current, true)
    escapeRef.current = null
  }, [])
  React.useEffect(() => disarm, [disarm])
  React.useEffect(() => {
    if (!enabled) {
      if (currentOpen || escapeRef.current) suppressedRef.current = true
      disarm()
      setInternalOpen(false)
    }
  }, [enabled, currentOpen, disarm])
  const interaction = React.useMemo(() => ({
    dismiss: () => {
      disarm()
      suppressedRef.current = true
      setInternalOpen(false)
      onOpenChange?.(false)
    },
    reset: () => { disarm(); suppressedRef.current = false },
    isSuppressed: () => suppressedRef.current || !enabledRef.current,
    arm: () => {
      if (escapeRef.current) return
      escapeRef.current = (event) => {
        if (event.key !== 'Escape') return
        suppressedRef.current = true
        setInternalOpen(false)
        onOpenChange?.(false)
        disarm()
      }
      document.addEventListener('keydown', escapeRef.current, true)
    },
  }), [onOpenChange, disarm])

  return (
    <TooltipInteractionContext.Provider value={interaction}>
      <TooltipPrimitive.Root
        data-slot="tooltip"
        open={enabled ? currentOpen : false}
        onOpenChange={(next) => {
          if (next && (!enabledRef.current || suppressedRef.current)) return
          if (!isControlled) setInternalOpen(next)
          onOpenChange?.(next)
        }}
        {...props}
      />
    </TooltipInteractionContext.Provider>
  )
}

function TooltipTrigger({ onPointerDown, onPointerMove, onPointerLeave, onBlur, onKeyDown, ...props }: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  const interaction = React.useContext(TooltipInteractionContext)
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props}
    onPointerDown={(event) => { interaction.dismiss(); onPointerDown?.(event) }}
    onPointerMove={(event) => {
      onPointerMove?.(event)
      if (event.buttons) interaction.dismiss()
      if (interaction.isSuppressed()) event.preventDefault()
      else if (event.pointerType !== 'touch') interaction.arm()
    }}
    onPointerLeave={(event) => { interaction.reset(); onPointerLeave?.(event) }}
    onBlur={(event) => { interaction.reset(); onBlur?.(event) }}
    onKeyDown={(event) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') interaction.dismiss()
      onKeyDown?.(event)
    }}
  />
}

function TooltipContent({
  className,
  sideOffset = 0,
  children,
  container,
  onEscapeKeyDown,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content> & {
  /** Optional Radix Portal container. Defaults to `document.body`. Pass a themed element
   *  so the portalled tooltip inherits that scope's tokens instead of the host document's theme. */
  container?: HTMLElement | null
}) {
  const interaction = React.useContext(TooltipInteractionContext)
  return (
    <TooltipPrimitive.Portal container={container ?? undefined}>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        className={cn(tooltipContentClass, className)}
        {...props}
        onEscapeKeyDown={(event) => { interaction.dismiss(); onEscapeKeyDown?.(event) }}
      >
        {children}
        <TooltipPrimitive.Arrow className="bg-primary fill-primary z-50 size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px]" />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
  TooltipConfigProvider,
  useTooltipConfig,
  tooltipContentClass,
  HINT_HOVER_DELAY_MS,
}
