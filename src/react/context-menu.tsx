"use client"

import * as React from "react"
import * as ContextMenuPrimitive from "@radix-ui/react-context-menu"
import { CheckIcon, ChevronRightIcon, CircleIcon } from "lucide-react"

import { cn } from "./utils"
import { Kbd } from "./kbd"

/**
 * Root component for context (right-click / long-press) menus.
 * Based on Radix UI's ContextMenu primitive — opens on right-click on desktop and on
 * long-press on touch, so it is mobile-friendly out of the box.
 */
function ContextMenu({
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Root>) {
  return <ContextMenuPrimitive.Root data-slot="context-menu" {...props} />
}

/** The area that opens the menu on right-click / long-press. Wrap your target; use `asChild`. */
function ContextMenuTrigger({
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Trigger>) {
  return <ContextMenuPrimitive.Trigger data-slot="context-menu-trigger" {...props} />
}

function ContextMenuPortal({
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Portal>) {
  return <ContextMenuPrimitive.Portal data-slot="context-menu-portal" {...props} />
}

function ContextMenuGroup({
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Group>) {
  return <ContextMenuPrimitive.Group data-slot="context-menu-group" {...props} />
}

/** Menu surface — positioned at the pointer (Radix handles placement + collisions). */
function ContextMenuContent({
  className,
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Content>) {
  return (
    <ContextMenuPrimitive.Portal>
      <ContextMenuPrimitive.Content
        data-slot="context-menu-content"
        className={cn(
          "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 max-h-(--radix-context-menu-content-available-height) min-w-[8rem] origin-(--radix-context-menu-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md p-1 shadow-md",
          className
        )}
        {...props}
      />
    </ContextMenuPrimitive.Portal>
  )
}

function ContextMenuItem({
  className,
  inset,
  variant = "default",
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Item> & {
  inset?: boolean
  variant?: "default" | "destructive"
}) {
  return (
    <ContextMenuPrimitive.Item
      data-slot="context-menu-item"
      data-inset={inset}
      data-variant={variant}
      className={cn(
        "group focus:bg-[color:var(--color-popover-foreground)] focus:text-[color:var(--color-popover)] data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10 dark:data-[variant=destructive]:focus:bg-destructive/20 data-[variant=destructive]:focus:text-destructive data-[variant=destructive]:[&_svg]:!text-destructive [&_svg:not([class*='text-'])]:text-muted-foreground focus:[&_svg:not([class*='text-'])]:text-[color:var(--color-popover)] focus:text-[color:var(--color-popover)] relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[inset]:pl-8 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
        className
      )}
      {...props}
    />
  )
}

function ContextMenuCheckboxItem({
  className,
  children,
  checked,
  indicator = "left",
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.CheckboxItem> & {
  /** Where the checkmark sits. Mirrors DropdownMenuCheckboxItem. Default "left". */
  indicator?: "left" | "right" | "none"
}) {
  return (
    <ContextMenuPrimitive.CheckboxItem
      data-slot="context-menu-checkbox-item"
      className={cn(
        "focus:bg-[color:var(--color-popover-foreground)] focus:text-[color:var(--color-popover)] relative flex cursor-default items-center gap-2 rounded-sm py-1.5 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
        indicator === "right" ? "pl-2 pr-8" : indicator === "none" ? "px-2" : "pr-2 pl-8",
        className
      )}
      checked={checked}
      {...props}
    >
      {indicator !== "none" && (
        <span
          className={cn(
            "pointer-events-none absolute flex size-3.5 items-center justify-center",
            indicator === "right" ? "right-2" : "left-2"
          )}
        >
          <ContextMenuPrimitive.ItemIndicator>
            <CheckIcon className="size-5" />
          </ContextMenuPrimitive.ItemIndicator>
        </span>
      )}
      {children}
    </ContextMenuPrimitive.CheckboxItem>
  )
}

function ContextMenuRadioGroup({
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.RadioGroup>) {
  return (
    <ContextMenuPrimitive.RadioGroup data-slot="context-menu-radio-group" {...props} />
  )
}

function ContextMenuRadioItem({
  className,
  children,
  indicator = "left",
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.RadioItem> & {
  /** Selection dot placement. Mirrors DropdownMenuRadioItem. Default "left". */
  indicator?: "left" | "right" | "none"
}) {
  return (
    <ContextMenuPrimitive.RadioItem
      data-slot="context-menu-radio-item"
      className={cn(
        "focus:bg-[color:var(--color-popover-foreground)] focus:text-[color:var(--color-popover)] relative flex cursor-default items-center gap-2 rounded-sm py-1.5 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
        indicator === "right" ? "pl-2 pr-8" : indicator === "none" ? "px-2" : "pr-2 pl-8",
        className
      )}
      {...props}
    >
      {indicator !== "none" && (
        <span
          className={cn(
            "pointer-events-none absolute flex size-3.5 items-center justify-center",
            indicator === "right" ? "right-2" : "left-2"
          )}
        >
          <ContextMenuPrimitive.ItemIndicator>
            <CircleIcon className="size-2 fill-current" />
          </ContextMenuPrimitive.ItemIndicator>
        </span>
      )}
      {children}
    </ContextMenuPrimitive.RadioItem>
  )
}

function ContextMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Label> & {
  inset?: boolean
}) {
  return (
    <ContextMenuPrimitive.Label
      data-slot="context-menu-label"
      data-inset={inset}
      className={cn("px-2 py-1.5 text-sm font-medium data-[inset]:pl-8", className)}
      {...props}
    />
  )
}

function ContextMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Separator>) {
  return (
    <ContextMenuPrimitive.Separator
      data-slot="context-menu-separator"
      className={cn("bg-[color:var(--divider)] -mx-1 my-1 h-px", className)}
      {...props}
    />
  )
}

function ContextMenuShortcut({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="context-menu-shortcut"
      className={cn("ml-auto flex items-center pointer-coarse:hidden", className)}
      {...props}
    >
      <Kbd className="group-focus:bg-[color:var(--color-popover-foreground)] group-focus:text-[color:var(--color-popover)] group-focus:border-[color:var(--color-popover)] group-data-[highlighted]:bg-[color:var(--color-popover-foreground)] group-data-[highlighted]:text-[color:var(--color-popover)] group-data-[highlighted]:border-[color:var(--color-popover)] group-hover:bg-[color:var(--color-popover-foreground)] group-hover:text-[color:var(--color-popover)] group-hover:border-[color:var(--color-popover)]">
        {children}
      </Kbd>
    </span>
  )
}

function ContextMenuSub({
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Sub>) {
  return <ContextMenuPrimitive.Sub data-slot="context-menu-sub" {...props} />
}

function ContextMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.SubTrigger> & {
  inset?: boolean
}) {
  return (
    <ContextMenuPrimitive.SubTrigger
      data-slot="context-menu-sub-trigger"
      data-inset={inset}
      className={cn(
        "focus:bg-[color:var(--color-popover-foreground)] focus:text-[color:var(--color-popover)] data-[state=open]:bg-[color:var(--color-popover-foreground)] data-[state=open]:text-[color:var(--color-popover)] flex cursor-default items-center rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[inset]:pl-8 [&_svg:not([class*='text-'])]:text-muted-foreground focus:[&_svg:not([class*='text-'])]:text-[color:var(--color-popover)] data-[state=open]:[&_svg:not([class*='text-'])]:text-[color:var(--color-popover)] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
        className
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon className="ml-auto size-5" />
    </ContextMenuPrimitive.SubTrigger>
  )
}

function ContextMenuSubContent({
  className,
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.SubContent>) {
  return (
    <ContextMenuPrimitive.SubContent
      data-slot="context-menu-sub-content"
      className={cn(
        "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 min-w-[8rem] origin-(--radix-context-menu-content-transform-origin) overflow-hidden rounded-md p-1 shadow-lg",
        className
      )}
      {...props}
    />
  )
}

/**
 * Right-click / long-press menu. Composable like the DropdownMenu.
 *
 * @example
 * <ContextMenu>
 *   <ContextMenuTrigger asChild><div className="grid">…</div></ContextMenuTrigger>
 *   <ContextMenuContent>
 *     <ContextMenuLabel>Snap</ContextMenuLabel>
 *     <ContextMenuRadioGroup value={snap} onValueChange={setSnap}>
 *       <ContextMenuRadioItem value="off">Off</ContextMenuRadioItem>
 *       <ContextMenuRadioItem value="1/4">1/4</ContextMenuRadioItem>
 *     </ContextMenuRadioGroup>
 *   </ContextMenuContent>
 * </ContextMenu>
 */
export {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuPortal,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuLabel,
  ContextMenuItem,
  ContextMenuCheckboxItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuSubContent,
}
