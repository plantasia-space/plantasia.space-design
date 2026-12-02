"use client"

import * as React from "react"
import { Drawer as DrawerPrimitive } from "vaul"

import { cn } from "./utils"

function Drawer({
  modal,
  open,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  // `modal={false}` promises the page BEHIND the drawer stays interactive. Underneath, the drawer is
  // a modal Radix dialog layer, which disables outside pointer events by setting
  // `pointer-events: none` on <body> — and it does that again on EVERY open. Vaul undoes it only
  // once, when the drawer first mounts, so a non-modal drawer honours the promise on its first open
  // and silently freezes the page on every open after that.
  //
  // So own that one style for as long as a non-modal drawer is open. It has to be OWNED, not just
  // cleared once: a genuinely modal layer opened FROM the drawer (a Select, an on-screen numeric
  // keypad, a confirm dialog) does still want the page blocked, and Radix only writes
  // `pointer-events: none` for the FIRST such layer — which the drawer already is — so that layer
  // would arrive to find the page open and have no way to close it. Track both and write whichever
  // the top layer asks for.
  React.useEffect(() => {
    if (modal !== false) return
    const { body } = document
    // `open` when controlled; otherwise fall back to the DOM, so trigger-driven drawers are covered
    // too — the promise is about `modal={false}`, not about how the drawer is opened.
    const drawerIsOpen = () =>
      open ?? Boolean(document.querySelector('[data-slot="drawer-content"][data-state="open"]'))
    // Any open dialog layer that is NOT a drawer, i.e. one stacked on top of this one. A popover's
    // content also carries role="dialog", but it is not modal: counting it would block the page under
    // it, and the popover itself (which inherits pointer-events from <body>) could not be tapped.
    const modalAbove = () =>
      Boolean(
        document.querySelector(
          '[role="dialog"][data-state="open"]:not([data-vaul-drawer]):not([data-slot="popover-content"]),[role="alertdialog"][data-state="open"]:not([data-vaul-drawer])'
        )
      )
    const sync = () => {
      if (!drawerIsOpen()) return
      const wanted = modalAbove() ? "none" : "auto"
      if (body.style.pointerEvents !== wanted) body.style.pointerEvents = wanted
    }
    sync()
    // `style` catches the layer writing `pointer-events`; `childList` catches a portal mounting or
    // unmounting directly under <body>, which is how those stacked layers come and go.
    const observer = new MutationObserver(sync)
    observer.observe(body, { childList: true, attributes: true, attributeFilter: ["style"] })
    return () => observer.disconnect()
  }, [modal, open])

  return <DrawerPrimitive.Root data-slot="drawer" modal={modal} open={open} {...props} />
}

function DrawerTrigger({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Trigger>) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />
}

function DrawerPortal({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Portal>) {
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />
}

function DrawerClose({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Close>) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />
}

function DrawerOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Overlay>) {
  return (
    <DrawerPrimitive.Overlay
      data-slot="drawer-overlay"
      className={cn(
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/50",
        className
      )}
      {...props}
    />
  )
}

function DrawerContent({
  className,
  children,
  aboveBar = false,
  overlay = true,
  overlayClassName,
  surface = "solid",
  style,
  onInteractOutside,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content> & {
  /** Dock a BOTTOM drawer ABOVE the mobile bottom nav bar so the bar stays VISIBLE + tappable instead
   *  of being covered. Offsets the bottom of BOTH the content AND the overlay by `--nav-mobile-bar-height`,
   *  and drops Vaul's `::after` overscroll filler (which would otherwise extend down over the bar).
   *  Mirrors `SheetContent`'s `aboveBar`. No-op for non-bottom drawers. */
  aboveBar?: boolean
  /** Render the scrim. false (+ `<Drawer modal={false}>`) = non-modal: the page behind stays
   *  interactive. true keeps the modal click-outside-to-close; pair with `overlayClassName="bg-transparent"`
   *  to keep the page VISIBLE (no dim) while still dismissing on an outside tap. */
  overlay?: boolean
  /** Class for the scrim (e.g. `bg-transparent` for a see-through, click-to-dismiss overlay). */
  overlayClassName?: string
  /** Surface treatment: "solid" (opaque, default) | "frosted" | "glass" | "clear" (mirrors Sheet/Panel). */
  surface?: "solid" | "frosted" | "glass" | "clear"
}) {
  const surfaceClass =
    surface === "frosted" ? "surface-frosted"
      : surface === "glass" ? "surface-glass"
      : surface === "clear" ? "surface-clear"
      : "bg-background"
  // Above the bar: lift the content + the scrim so the bottom-bar strip stays uncovered (visible +
  // clickable), exactly like the vanilla studio sheet did. The translateY open/drag math is relative,
  // so shifting the anchor up doesn't disturb it.
  const aboveBarStyle = aboveBar ? { bottom: "var(--nav-mobile-bar-height, 64px)" } : undefined
  return (
    <DrawerPortal data-slot="drawer-portal">
      {overlay && <DrawerOverlay className={overlayClassName} style={aboveBarStyle} />}
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        style={aboveBar ? { ...style, ...aboveBarStyle } : style}
        className={cn(
          "group/drawer-content fixed z-50 flex h-auto flex-col text-foreground",
          surfaceClass,
          "data-[vaul-drawer-direction=top]:inset-x-0 data-[vaul-drawer-direction=top]:top-0 data-[vaul-drawer-direction=top]:mb-24 data-[vaul-drawer-direction=top]:max-h-[80vh] data-[vaul-drawer-direction=top]:rounded-b-lg data-[vaul-drawer-direction=top]:border-b",
          "data-[vaul-drawer-direction=bottom]:inset-x-0 data-[vaul-drawer-direction=bottom]:bottom-0 data-[vaul-drawer-direction=bottom]:mt-24 data-[vaul-drawer-direction=bottom]:max-h-[80vh] data-[vaul-drawer-direction=bottom]:rounded-t-lg",
          "data-[vaul-drawer-direction=right]:inset-y-0 data-[vaul-drawer-direction=right]:right-0 data-[vaul-drawer-direction=right]:w-3/4 data-[vaul-drawer-direction=right]:border-l data-[vaul-drawer-direction=right]:sm:max-w-sm",
          "data-[vaul-drawer-direction=left]:inset-y-0 data-[vaul-drawer-direction=left]:left-0 data-[vaul-drawer-direction=left]:w-3/4 data-[vaul-drawer-direction=left]:border-r data-[vaul-drawer-direction=left]:sm:max-w-sm",
          // Drop Vaul's ::after overscroll filler when docked above the bar — it would cover the bar.
          aboveBar && "after:!hidden",
          className
        )}
        onInteractOutside={(e) => {
          // A control INSIDE the drawer opens its UI in a Radix PORTAL on <body> — outside the drawer's
          // DOM — so a tap there reads as an "outside press" and dismisses the drawer. Covers both
          // portalled POPPERS (DropdownMenu / Select / combobox), portalled DIALOGS (e.g. an
          // on-screen numeric keypad or a focused-field editor opened from a drawer row), and the
          // portalled bottom nav paired with aboveBar drawers: treat presses inside them as INSIDE so
          // the drawer stays open; only then defer to the consumer's handler.
          const node =
            (e as CustomEvent<{ originalEvent?: Event }>).detail?.originalEvent?.target ?? e.target
          if (
            node instanceof HTMLElement &&
            node.closest(
              '[data-radix-popper-content-wrapper],[role="menu"],[role="listbox"],[role="dialog"],[data-slot="dialog-content"],[data-slot="bottom-nav-bar"],[data-slot="bottom-nav-bar-surface"]',
            )
          ) {
            e.preventDefault()
            return
          }
          onInteractOutside?.(e)
        }}
        {...props}
      >
        <div className="bg-muted mx-auto mt-4 hidden h-2 w-[100px] shrink-0 rounded-full group-data-[vaul-drawer-direction=bottom]/drawer-content:block" />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  )
}

function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        "flex flex-col gap-0.5 p-4 group-data-[vaul-drawer-direction=bottom]/drawer-content:text-center group-data-[vaul-drawer-direction=top]/drawer-content:text-center md:gap-1.5",
        className
      )}
      {...props}
    />
  )
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  )
}

function DrawerTitle({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn("text-foreground font-semibold", className)}
      {...props}
    />
  )
}

function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  )
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
}
