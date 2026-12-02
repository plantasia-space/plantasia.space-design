"use client"

import * as React from "react"
import { type DialogProps } from "@radix-ui/react-dialog"
import { Telescope } from "lucide-react"
import { Command as CommandPrimitive } from "cmdk"

import { cn } from "./utils"
import { Dialog, DialogContent, DialogTitle } from "./dialog"

const Command = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive>
>(({ className, ...props }, ref) => (
  <CommandPrimitive
    ref={ref}
    className={cn(
      "flex h-full w-full flex-col overflow-hidden rounded-md bg-popover text-popover-foreground",
      className
    )}
    {...props}
  />
))
Command.displayName = CommandPrimitive.displayName

interface CommandDialogProps extends DialogProps {
  /** Its name for screen readers (not shown: the input is what people see). */
  title?: string
  /** Where it is portalled (a fullscreen element, a themed scope). */
  container?: HTMLElement | null
  className?: string
  style?: React.CSSProperties
  /** How an item ranks against the search (cmdk's `filter`): its default is a fuzzy letter match. */
  filter?: React.ComponentProps<typeof CommandPrimitive>["filter"]
  /** False when the items are already the search's results (searched elsewhere): shown as given. */
  shouldFilter?: boolean
  /** The selected item's value, when the caller keeps it (cmdk's `value`); empty selects the first. */
  value?: string
  onValueChange?: (value: string) => void
  /** The X in the corner (on by default). */
  showCloseButton?: boolean
}

const CommandDialog = ({ children, title, container, className, style, filter, shouldFilter, value, onValueChange, showCloseButton = true, ...props }: CommandDialogProps) => {
  return (
    <Dialog {...props}>
      <DialogContent container={container} aria-describedby={undefined} showCloseButton={showCloseButton} className={cn("overflow-hidden p-0", className)} style={style}>
        {title ? <DialogTitle className="sr-only">{title}</DialogTitle> : null}
        <Command filter={filter} shouldFilter={shouldFilter} value={value} onValueChange={onValueChange} className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5">
          {children}
        </Command>
      </DialogContent>
    </Dialog>
  )
}

const CommandInput = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive.Input>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Input> & {
    /** Beside the field, outside it (a menu's scope buttons). */
    trailing?: React.ReactNode
    /** The glyph at the field's start (a telescope by default). */
    icon?: React.ReactNode
    wrapperClassName?: string
    /** The field itself (its glyph and its input), apart from what sits beside it. */
    fieldClassName?: string
  }
>(({ className, trailing, icon, wrapperClassName, fieldClassName, ...props }, ref) => (
  <div className={cn("flex items-center border-b px-3", wrapperClassName)} cmdk-input-wrapper="">
    <div className={cn("flex min-w-0 flex-1 items-center", fieldClassName)} data-slot="command-input-field">
      <span className="mr-2 flex shrink-0 opacity-50 [&_svg]:h-4 [&_svg]:w-4" aria-hidden="true">
        {icon ?? <Telescope />}
      </span>
      <CommandPrimitive.Input
        ref={ref}
        className={cn(
          "flex h-10 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        {...props}
      />
    </div>
    {trailing}
  </div>
))

CommandInput.displayName = CommandPrimitive.Input.displayName

const CommandList = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.List>
>(({ className, ...props }, ref) => (
  <CommandPrimitive.List
    ref={ref}
    className={cn("max-h-[300px] overflow-y-auto overflow-x-hidden overscroll-contain", className)}
    {...props}
  />
))

CommandList.displayName = CommandPrimitive.List.displayName

const CommandEmpty = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive.Empty>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Empty>
>((props, ref) => (
  <CommandPrimitive.Empty
    ref={ref}
    className="py-6 text-center text-sm"
    {...props}
  />
))

CommandEmpty.displayName = CommandPrimitive.Empty.displayName

const CommandGroup = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive.Group>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Group>
>(({ className, ...props }, ref) => (
  <CommandPrimitive.Group
    ref={ref}
    className={cn(
      "overflow-hidden p-1 text-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground",
      className
    )}
    {...props}
  />
))

CommandGroup.displayName = CommandPrimitive.Group.displayName

const CommandSeparator = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <CommandPrimitive.Separator
    ref={ref}
    className={cn("-mx-1 h-px bg-[color:var(--divider)]", className)}
    {...props}
  />
))
CommandSeparator.displayName = CommandPrimitive.Separator.displayName

const CommandItem = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Item>
>(({ className, ...props }, ref) => (
  <CommandPrimitive.Item
    ref={ref}
      className={cn(
      "relative flex cursor-default gap-2 select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none data-[disabled=true]:pointer-events-none data-[selected=true]:bg-[color:var(--color-popover-foreground)] data-[selected=true]:text-[color:var(--color-popover)] data-[selected=true]:[&_.text-muted-foreground]:text-[color:var(--color-popover)] data-[disabled=true]:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
        className
      )}
    {...props}
  />
))

CommandItem.displayName = CommandPrimitive.Item.displayName

const CommandShortcut = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) => {
  return (
    <span
      className={cn(
        "ml-auto text-xs tracking-widest text-muted-foreground pointer-coarse:hidden",
        className
      )}
      {...props}
    />
  )
}
CommandShortcut.displayName = "CommandShortcut"

export {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
}
