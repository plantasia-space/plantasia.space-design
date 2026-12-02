"use client"

import * as React from "react"
import * as SheetPrimitive from "@radix-ui/react-dialog"
import { XIcon } from "lucide-react"

import { cn } from "./utils"

/**
 * Root component for slide-in sheet dialogs.
 * Based on Radix UI's Dialog primitive.
 * 
 * @param {Object} props - Component props
 * @returns {JSX.Element} The sheet root component
 */
function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

/**
 * Trigger component for sheet dialogs.
 * Element that opens the sheet when clicked.
 * 
 * @param {Object} props - Component props
 * @returns {JSX.Element} The sheet trigger component
 */
function SheetTrigger({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

/**
 * Close button component for sheet dialogs.
 * Element that closes the sheet when clicked.
 * 
 * @param {Object} props - Component props
 * @returns {JSX.Element} The sheet close component
 */
function SheetClose({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

/**
 * Portal component for sheet dialogs.
 * Renders the sheet content in a portal to avoid z-index issues.
 * 
 * @param {Object} props - Component props
 * @returns {JSX.Element} The sheet portal component
 */
function SheetPortal({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Portal>) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

/**
 * Overlay component for sheet dialogs.
 * Provides a semi-transparent background when the sheet is open.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sheet overlay component
 */
function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn(
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/50",
        className
      )}
      {...props}
    />
  )
}

/**
 * Content component for sheet dialogs.
 * Contains the main content of the sheet.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @param {React.ReactNode} props.children - The content to display
 * @param {"top" | "right" | "bottom" | "left"} [props.side="right"] - Which side the sheet appears from
 * @returns {JSX.Element} The sheet content component
 */
function SheetContent({
  className,
  children,
  side = "right",
  overlay = true,
  aboveBar = false,
  surface = "solid",
  showClose = true,
  container,
  style,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  side?: "top" | "right" | "bottom" | "left"
  /** Render the dimming scrim. false (+ `<Sheet modal={false}>`) = non-modal: the page behind the
   *  sheet stays visible/interactive (e.g. a bottom sheet over a live 3D scene). */
  overlay?: boolean
  /** Bottom side only: dock the sheet ABOVE the mobile nav bar (offset its bottom by
   *  `--nav-mobile-bar-height`) instead of covering it — mirrors root's mini-player docking. */
  aboveBar?: boolean
  /** Surface treatment: "solid" (opaque, default) | "frosted" | "glass" | "clear" (see Panel). */
  surface?: "solid" | "frosted" | "glass" | "clear"
  /** Render the corner close button. false when the content brings its own (e.g. a step card). */
  showClose?: boolean
  /** Portal container (a themed scope); defaults to `document.body`. */
  container?: HTMLElement | null
}) {
  const dockAbove = aboveBar && side === "bottom"
  const surfaceClass =
    surface === "frosted" ? "surface-frosted"
      : surface === "glass" ? "surface-glass"
      : surface === "clear" ? "surface-clear"
      : "bg-background"
  return (
    <SheetPortal container={container ?? undefined}>
      {overlay && <SheetOverlay />}
      <SheetPrimitive.Content
        data-slot="sheet-content"
        style={dockAbove ? { ...style, bottom: "var(--nav-mobile-bar-height, 64px)" } : style}
        className={cn(
          surfaceClass,
          "data-[state=open]:animate-in data-[state=closed]:animate-out fixed z-50 flex max-w-full flex-col gap-4 shadow-lg transition ease-in-out data-[state=closed]:duration-300 data-[state=open]:duration-500",
          side === "right" &&
            "data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right inset-y-0 right-0 h-full w-3/4 border-l sm:max-w-sm",
          side === "left" &&
            "data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left inset-y-0 left-0 h-full w-3/4 border-r sm:max-w-sm",
          side === "top" &&
            "data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top inset-x-0 top-0 h-auto border-b",
          side === "bottom" &&
            "data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom inset-x-0 bottom-0 h-auto border-t",
          className
        )}
        {...props}
      >
        {children}
        {showClose && <SheetPrimitive.Close className="ring-offset-background focus:ring-highlight data-[state=open]:bg-secondary absolute top-4 right-4 rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none">
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </SheetPrimitive.Close>}
      </SheetPrimitive.Content>
    </SheetPortal>
  )
}

/**
 * Header component for sheet dialogs.
 * Contains the title and description of the sheet.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sheet header component
 */
function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-1.5 p-4", className)}
      {...props}
    />
  )
}

/**
 * Footer component for sheet dialogs.
 * Typically contains action buttons.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sheet footer component
 */
function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  )
}

/**
 * Title component for sheet dialogs.
 * Displays the main heading of the sheet.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sheet title component
 */
function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("text-foreground font-semibold", className)}
      {...props}
    />
  )
}

/**
 * Description component for sheet dialogs.
 * Provides additional context or instructions.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sheet description component
 */
function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
