'use client'

import * as React from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'

import { cn } from './utils'

const tooltipContentClass =
  'bg-primary text-primary-foreground animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 w-fit origin-(--radix-tooltip-content-transform-origin) rounded-md px-3 py-1.5 text-xs text-balance'

type TooltipConfig = {
  /** Globally enable/disable tooltips (e.g. bound to an app-level user setting). */
  enabled: boolean
}

const TooltipConfigContext = React.createContext<TooltipConfig>({ enabled: true })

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
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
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

  // Keep `open` always defined so the Radix root never flips between controlled
  // (`false`) and uncontrolled (`undefined`), which triggers React's
  // "changing from uncontrolled to controlled" warning whenever `enabled`
  // settles asynchronously (store hydration, media-query effects).
  const isControlled = open !== undefined
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen ?? false)
  const currentOpen = isControlled ? open : internalOpen

  return (
    <TooltipPrimitive.Root
      data-slot="tooltip"
      open={enabled ? currentOpen : false}
      onOpenChange={(next) => {
        if (!isControlled) setInternalOpen(next)
        onOpenChange?.(next)
      }}
      {...props}
    />
  )
}

function TooltipTrigger({ ...props }: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

function TooltipContent({
  className,
  sideOffset = 0,
  children,
  container,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content> & {
  /** Optional Radix Portal container. Defaults to `document.body`. Pass a themed element
   *  so the portalled tooltip inherits that scope's tokens instead of the host document's theme. */
  container?: HTMLElement | null
}) {
  return (
    <TooltipPrimitive.Portal container={container ?? undefined}>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        className={cn(tooltipContentClass, className)}
        {...props}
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
}
