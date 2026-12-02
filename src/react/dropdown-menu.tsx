"use client"

import * as React from "react"
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu"
import { CheckIcon, ChevronRightIcon, CircleIcon } from "lucide-react"

import { cn } from "./utils"
import { Kbd } from "./kbd"

/**
 * Root component for dropdown menus.
 * Based on Radix UI's DropdownMenu primitive.
 * 
 * @param {Object} props - Component props
 * @returns {JSX.Element} The dropdown menu root component
 */
function DropdownMenu({
  modal = false,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Root>) {
  return (
    <DropdownMenuPrimitive.Root
      data-slot="dropdown-menu"
      modal={modal}
      {...props}
    />
  )
}

/**
 * Portal component for dropdown menus.
 * Renders the dropdown outside the DOM hierarchy of the parent.
 * 
 * @param {Object} props - Component props
 * @returns {JSX.Element} The dropdown menu portal component
 */
function DropdownMenuPortal({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Portal>) {
  return (
    <DropdownMenuPrimitive.Portal data-slot="dropdown-menu-portal" {...props} />
  )
}

/**
 * Trigger component for dropdown menus.
 * The element that will open the dropdown when interacted with.
 * 
 * @param {Object} props - Component props
 * @returns {JSX.Element} The dropdown menu trigger component
 */
function DropdownMenuTrigger({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>) {
  return (
    <DropdownMenuPrimitive.Trigger
      data-slot="dropdown-menu-trigger"
      {...props}
    />
  )
}

/**
 * Content component for dropdown menus.
 * Contains the actual dropdown menu items and is positioned relative to the trigger.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS classes
 * @param {number} [props.sideOffset=4] - Offset from the trigger element
 * @returns {JSX.Element} The dropdown menu content component
 */
function DropdownMenuContent({
  className,
  sideOffset = 4,
  container,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content> & {
  /** Optional Radix Portal container. Defaults to `document.body`. Pass a themed element
   *  (e.g. an app's own theme-scope root) so the portalled menu inherits that scope's tokens
   *  instead of whatever theme lives on the host document. */
  container?: HTMLElement | null
}) {
  return (
    <DropdownMenuPrimitive.Portal container={container ?? undefined}>
      <DropdownMenuPrimitive.Content
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        className={cn(
          "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md p-1 shadow-md",
          className
        )}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  )
}

/**
 * Group component for dropdown menus.
 * Groups related menu items together.
 * 
 * @param {Object} props - Component props
 * @returns {JSX.Element} The dropdown menu group component
 */
function DropdownMenuGroup({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Group>) {
  return (
    <DropdownMenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />
  )
}

/**
 * Menu item component for dropdown menus.
 * Individual selectable item within the dropdown.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS classes
 * @param {boolean} [props.inset] - Whether the item should be inset
 * @param {'default' | 'destructive'} [props.variant='default'] - Item variant style
 * @returns {JSX.Element} The dropdown menu item component
 */
function DropdownMenuItem({
  className,
  inset,
  variant = "default",
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & {
  inset?: boolean
  variant?: "default" | "destructive"
}) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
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

function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  indicator = "left",
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem> & {
  /** Where the checkmark sits. "right" keeps the row's real icons left-aligned and
   *  shows the check at the trailing edge (used by ActionButtonGroup's toggle rows);
   *  "none" hides it entirely. Default "left" (standard ShadCN placement). */
  indicator?: "left" | "right" | "none"
}) {
  return (
    <DropdownMenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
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
          <DropdownMenuPrimitive.ItemIndicator>
            <CheckIcon className="size-5" />
          </DropdownMenuPrimitive.ItemIndicator>
        </span>
      )}
      {children}
    </DropdownMenuPrimitive.CheckboxItem>
  )
}

function DropdownMenuRadioGroup({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioGroup>) {
  return (
    <DropdownMenuPrimitive.RadioGroup
      data-slot="dropdown-menu-radio-group"
      {...props}
    />
  )
}

function DropdownMenuRadioItem({
  className,
  children,
  indicator = "left",
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem> & {
  /** Selection dot placement. "none" hides the dot so selection reads from the
   *  row's active ink alone (used by ActionButtonGroup's cycle menu). "right"
   *  trails the dot. Default "left" (standard ShadCN placement). */
  indicator?: "left" | "right" | "none"
}) {
  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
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
          <DropdownMenuPrimitive.ItemIndicator>
            <CircleIcon className="size-2 fill-current" />
          </DropdownMenuPrimitive.ItemIndicator>
        </span>
      )}
      {children}
    </DropdownMenuPrimitive.RadioItem>
  )
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Label> & {
  inset?: boolean
}) {
  return (
    <DropdownMenuPrimitive.Label
      data-slot="dropdown-menu-label"
      data-inset={inset}
      className={cn(
        "px-2 py-1.5 text-sm font-medium data-[inset]:pl-8",
        className
      )}
      {...props}
    />
  )
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn("bg-[color:var(--divider)] -mx-1 my-1 h-px", className)}
      {...props}
    />
  )
}

function DropdownMenuShortcut({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn(
        // Touch-only screens have no keyboard to press it with: the key cap only costs width there.
        "ml-auto flex items-center pointer-coarse:hidden",
        className
      )}
      {...props}
    >
      <Kbd className="group-focus:bg-[color:var(--color-popover-foreground)] group-focus:text-[color:var(--color-popover)] group-focus:border-[color:var(--color-popover)] group-data-[highlighted]:bg-[color:var(--color-popover-foreground)] group-data-[highlighted]:text-[color:var(--color-popover)] group-data-[highlighted]:border-[color:var(--color-popover)] group-hover:bg-[color:var(--color-popover-foreground)] group-hover:text-[color:var(--color-popover)] group-hover:border-[color:var(--color-popover)]">
        {children}
      </Kbd>
    </span>
  )
}

/** Open state of an inline submenu, read by its trigger and its content. */
const InlineSubContext = React.createContext<{
  open: boolean
  setOpen: (open: boolean) => void
  contentId: string
} | null>(null)

/**
 * Submenu root. By default its panel flies out beside the menu.
 *
 * `inline` makes it an accordion instead: the trigger opens and closes its rows in place, inside the
 * parent menu, under the trigger. Nothing is placed beside the menu, so nothing can leave the screen
 * — a fly-out has no room on a phone, where the menu already takes most of the width, and it opens
 * on hover, which touch does not have. Arrow keys and typeahead go on working across the rows. The
 * same `open`, `defaultOpen` and `onOpenChange` props apply.
 */
function DropdownMenuSub({
  inline = false,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Sub> & {
  /** Open the rows in place, under the trigger, instead of in a panel beside the menu. */
  inline?: boolean
}) {
  if (inline) return <InlineSub {...props} />
  return <DropdownMenuPrimitive.Sub data-slot="dropdown-menu-sub" {...props} />
}

function InlineSub({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  children,
}: React.ComponentProps<typeof DropdownMenuPrimitive.Sub>) {
  const [ownOpen, setOwnOpen] = React.useState(defaultOpen)
  const open = openProp ?? ownOpen
  const contentId = React.useId()
  const value = React.useMemo(
    () => ({
      open,
      contentId,
      setOpen: (next: boolean) => {
        if (openProp === undefined) setOwnOpen(next)
        onOpenChange?.(next)
      },
    }),
    [open, contentId, openProp, onOpenChange]
  )
  return (
    <InlineSubContext.Provider value={value}>
      <DropdownMenuPrimitive.Group
        data-slot="dropdown-menu-sub"
        data-inline=""
        data-state={open ? "open" : "closed"}
      >
        {children}
      </DropdownMenuPrimitive.Group>
    </InlineSubContext.Provider>
  )
}

const SUB_TRIGGER_CLASS =
  "focus:bg-[color:var(--color-popover-foreground)] focus:text-[color:var(--color-popover)] data-[state=open]:bg-[color:var(--color-popover-foreground)] data-[state=open]:text-[color:var(--color-popover)] flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[inset]:pl-8 [&_svg:not([class*='text-'])]:text-muted-foreground focus:[&_svg:not([class*='text-'])]:text-[color:var(--color-popover)] data-[state=open]:[&_svg:not([class*='text-'])]:text-[color:var(--color-popover)] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5"

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> & {
  inset?: boolean
}) {
  const inline = React.useContext(InlineSubContext)
  if (inline) {
    const { open, setOpen, contentId } = inline
    return (
      <DropdownMenuPrimitive.Item
        data-slot="dropdown-menu-sub-trigger"
        data-inset={inset}
        aria-expanded={open}
        aria-controls={contentId}
        disabled={props.disabled}
        // An item sets no `data-state`, so an open inline trigger keeps the plain row look (its rows
        // sit right under it); focus still inverts it like any row.
        className={cn(SUB_TRIGGER_CLASS, className)}
        // Picking the trigger toggles its rows and keeps the menu open.
        onSelect={(e) => {
          e.preventDefault()
          setOpen(!open)
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" && !open) {
            e.preventDefault()
            setOpen(true)
          } else if (e.key === "ArrowLeft" && open) {
            e.preventDefault()
            setOpen(false)
          }
        }}
      >
        {children}
        <ChevronRightIcon
          className={cn("ml-auto size-5 transition-transform", open && "rotate-90")}
        />
      </DropdownMenuPrimitive.Item>
    )
  }
  return (
    <DropdownMenuPrimitive.SubTrigger
      data-slot="dropdown-menu-sub-trigger"
      data-inset={inset}
      className={cn(
        // `gap-2` matches DropdownMenuItem: a submenu row carries an icon beside its label exactly like
        // the rows around it, and without the gap the icon sits flush against the text.
        SUB_TRIGGER_CLASS,
        className
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon className="ml-auto size-5" />
    </DropdownMenuPrimitive.SubTrigger>
  )
}

/**
 * Submenu panel. Portals itself, exactly like {@link DropdownMenuContent} — left un-portalled it renders
 * inside the parent menu's `overflow-hidden` box, where it is clipped at that panel's edge and the
 * collision logic can never bring it back on screen.
 *
 * Its rows are single-line: a wrapped row overflows the panel's `min-w-[8rem]` instead of widening it,
 * so a long label loses its tail. It is height-capped to the space Radix reports and scrolls, so a
 * submenu taller than the viewport keeps every row reachable.
 *
 * Inside an `inline` {@link DropdownMenuSub} it is no panel: its rows render in place under the
 * trigger, indented, while the submenu is open. `className` and `style` still apply (a height cap with
 * scrolling keeps a long list from stretching the menu); placement props are ignored.
 */
function DropdownMenuSubContent({
  className,
  container,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubContent> & {
  /** Optional Radix Portal container. Defaults to `document.body`. Same contract as
   *  {@link DropdownMenuContent} — pass a themed element so the panel inherits that scope's tokens. */
  container?: HTMLElement | null
}) {
  const inline = React.useContext(InlineSubContext)
  if (inline) {
    if (!inline.open) return null
    return (
      <div
        id={inline.contentId}
        role="group"
        data-slot="dropdown-menu-sub-content"
        data-inline=""
        className={cn("min-w-0 pl-4", className)}
        style={props.style}
      >
        {props.children}
      </div>
    )
  }
  return (
    <DropdownMenuPrimitive.Portal container={container ?? undefined}>
      <DropdownMenuPrimitive.SubContent
        data-slot="dropdown-menu-sub-content"
        className={cn(
          "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md p-1 whitespace-nowrap shadow-lg",
          className
        )}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  )
}

/**
 * Export all dropdown menu components to be used together
 * in a composable way to create dropdown menus in the UI.
 * 
 * @example
 * <DropdownMenu>
 *   <DropdownMenuTrigger>Open menu</DropdownMenuTrigger>
 *   <DropdownMenuContent>
 *     <DropdownMenuLabel>My Account</DropdownMenuLabel>
 *     <DropdownMenuSeparator />
 *     <DropdownMenuItem>Profile</DropdownMenuItem>
 *     <DropdownMenuItem>Billing</DropdownMenuItem>
 *     <DropdownMenuItem>Settings</DropdownMenuItem>
 *     <DropdownMenuItem>Logout</DropdownMenuItem>
 *   </DropdownMenuContent>
 * </DropdownMenu>
 */
export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
}
