'use client'

import * as React from 'react'
import * as SelectPrimitive from '@radix-ui/react-select'
import { ChevronsUpDown, ChevronDown, ChevronUp, Check } from 'lucide-react'
import { cn } from './utils'

// `modal` is accepted at runtime by radix Select but missing from its type
// declarations (root carries the same destructure with a latent type error);
// typed explicitly here so the package compiles strict.
function Select({
  modal = false,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Root> & { modal?: boolean }) {
  return <SelectPrimitive.Root {...{ modal, ...props }} />
}
const SelectGroup = SelectPrimitive.Group
const SelectValue = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Value>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Value>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Value
    ref={ref}
    className={cn('text-current', className)}
    {...props}
  />
))
SelectValue.displayName = SelectPrimitive.Value.displayName

const SelectTrigger = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    data-slot="select-trigger"
    className={cn(
      // Matches the outline combobox trigger (Button variant="outline" role="combobox"):
      // border + bg-background, no hover inversion. Hover/press feedback comes from
      // the brand corner brackets below (geometry in styles/effects.css, keyed off [data-corner]).
      'group relative overflow-visible flex h-9 w-full items-center justify-between rounded-md border border-[var(--border)] bg-background px-3 py-2 text-sm shadow-sm ring-offset-background text-foreground [&>span]:text-current data-[placeholder]:text-foreground/75 data-[placeholder]:[&>span:first-child]:text-foreground/75 focus:outline-none focus:ring-1 focus:ring-highlight disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    {...props}
  >
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronsUpDown className="h-4 w-4 text-current opacity-60" />
    </SelectPrimitive.Icon>
    <span data-corner="tl" aria-hidden="true" />
    <span data-corner="tr" aria-hidden="true" />
    <span data-corner="bl" aria-hidden="true" />
    <span data-corner="br" aria-hidden="true" />
  </SelectPrimitive.Trigger>
))
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName

const SelectContent = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content> & {
    /** Optional Radix Portal container. Defaults to `document.body`. Pass a themed element
     *  so the portalled listbox inherits that scope's tokens instead of the host document's theme. */
    container?: HTMLElement | null
  }
>(({ className, children, position = 'popper', container, ...props }, ref) => (
  <SelectPrimitive.Portal container={container ?? undefined}>
    <SelectPrimitive.Content
      ref={ref}
      data-slot="select-content"
      className={cn(
        'relative z-50 max-h-96 min-w-[8rem] overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
        position === 'popper' &&
          'data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1',
        className,
      )}
      position={position}
      {...props}
    >
      <SelectPrimitive.ScrollUpButton className="flex cursor-default items-center justify-center py-1">
        <ChevronUp />
      </SelectPrimitive.ScrollUpButton>
      <SelectPrimitive.Viewport
        className={cn(
          'p-1',
          position === 'popper' &&
            'h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)]',
        )}
      >
        {children}
      </SelectPrimitive.Viewport>
      <SelectPrimitive.ScrollDownButton className="flex cursor-default items-center justify-center py-1">
        <ChevronDown />
      </SelectPrimitive.ScrollDownButton>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
))
SelectContent.displayName = SelectPrimitive.Content.displayName

type SelectItemProps = React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item> & {
  /**
   * A control at the row's end (a voice's sample play button). It is never copied into the closed
   * picker (only the row's text is), and pressing it neither picks the row nor closes the list.
   */
  action?: React.ReactNode
}

// Keeps a press on the row's action from reaching the row (which would pick it and close the list).
const keepToAction = (event: React.SyntheticEvent) => event.stopPropagation()
// Only the keys that press the action stay with it: arrows and typing still move through the list.
const keepPressKeys = (event: React.KeyboardEvent) => {
  if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
}

const SelectItem = React.forwardRef<React.ElementRef<typeof SelectPrimitive.Item>, SelectItemProps>(({ className, children, action, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    data-slot="select-item"
    className={cn(
      'relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-sm outline-none focus:bg-[color:var(--color-popover-foreground)] focus:text-[color:var(--color-popover)] data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className,
    )}
    {...props}
  >
    <span className="absolute right-2 flex h-3.5 w-3.5 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="h-4 w-4" />
      </SelectPrimitive.ItemIndicator>
    </span>
    <SelectPrimitive.ItemText className="w-full text-left">{children}</SelectPrimitive.ItemText>
    {action ? (
      <span
        data-slot="select-item-action"
        className="ml-auto flex shrink-0 items-center pl-2"
        onPointerDown={keepToAction}
        onPointerUp={keepToAction}
        onClick={keepToAction}
        onKeyDown={keepPressKeys}
      >
        {action}
      </span>
    ) : null}
  </SelectPrimitive.Item>
))
SelectItem.displayName = SelectPrimitive.Item.displayName

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectItem,
}
