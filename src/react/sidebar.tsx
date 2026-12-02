"use client"

import * as React from "react"
import { Slot, Slottable } from "@radix-ui/react-slot"
import { cva, VariantProps } from "class-variance-authority"
import { PanelLeftIcon } from "lucide-react"

import { cn } from "./utils"
import { Button } from "./button"
import { Input } from "./input"
import { Separator } from "./separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "./sheet"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip"

/**
 * Constants for sidebar configuration.
 * @constant {string} SIDEBAR_WIDTH - Width of the sidebar on desktop
 * @constant {string} SIDEBAR_WIDTH_MOBILE - Width of the sidebar on mobile
 * @constant {string} SIDEBAR_WIDTH_ICON - Width of the icon-only collapsed sidebar
 * @constant {number} SIDEBAR_MOBILE_BREAKPOINT - Default viewport width (px) under which
 * the sidebar switches to its mobile Sheet presentation; override per app via
 * SidebarProvider's `mobileBreakpoint`.
 */
const SIDEBAR_WIDTH = "16rem"
const SIDEBAR_WIDTH_MOBILE = "18rem"
const SIDEBAR_WIDTH_ICON = "3rem"
const SIDEBAR_MOBILE_BREAKPOINT = 768

// Height constants:
const SIDEBAR_ITEM_HEIGHT = "py-1.5" // vertical padding for top-level items
const SIDEBAR_SUB_ITEM_HEIGHT = "py-1.5" // vertical padding for collapsible sub-items

/**
 * Context type for the sidebar state and controls.
 *
 * @typedef {Object} SidebarContextProps
 * @property {"expanded" | "collapsed"} state - Current state of the sidebar
 * @property {boolean} open - Whether the sidebar is open on desktop
 * @property {Function} setOpen - Function to set the open state
 * @property {boolean} openMobile - Whether the sidebar is open on mobile
 * @property {Function} setOpenMobile - Function to set the mobile open state
 * @property {boolean} isMobile - Whether the current viewport is mobile
 * @property {Function} toggleSidebar - Function to toggle the sidebar state
 */
type SidebarContextProps = {
  state: "expanded" | "collapsed"
  open: boolean
  setOpen: (open: boolean) => void
  openMobile: boolean
  setOpenMobile: (open: boolean) => void
  isMobile: boolean
  toggleSidebar: () => void
}

/**
 * Context for sharing sidebar state between components.
 */
const SidebarContext = React.createContext<SidebarContextProps & { mainMenuItemCount?: number } | null>(null)

/**
 * Hook to access the sidebar context.
 *
 * @returns {SidebarContextProps} The sidebar context
 * @throws {Error} If used outside of a SidebarProvider
 */
function useSidebar() {
  const context = React.useContext(SidebarContext)
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.")
  }

  return context
}

/**
 * Provider component for sidebar state and functionality.
 * Handles both mobile and desktop sidebar states and provides context for child components.
 *
 * This component:
 * - Maintains the collapsed/expanded state of the entire sidebar
 * - Supports controlled (`open`/`onOpenChange`) and uncontrolled (`defaultOpen`) usage;
 *   apps that persist sidebar state (e.g. in a store) should drive it controlled
 * - Provides responsive behavior for desktop and mobile viewports
 * - Exposes context values to all nested sidebar components
 *
 * @param {Object} props - Component props
 * @param {boolean} [props.defaultOpen=true] - Default open state of the sidebar
 * @param {boolean} [props.open] - Controlled open state
 * @param {Function} [props.onOpenChange] - Callback when open state changes
 * @param {number} [props.mobileBreakpoint=768] - Viewport width (px) under which the
 * sidebar renders as a mobile Sheet
 * @param {boolean} [props.lockDesktopCollapsed=false] - Keep the desktop sidebar
 * permanently icon-collapsed: expansion and toggling only apply on mobile
 * @param {string} [props.className] - Additional CSS class names
 * @param {React.CSSProperties} [props.style] - Additional CSS styles
 * @param {React.ReactNode} props.children - Child components
 * @returns {JSX.Element} The sidebar provider component
 */
function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange: setOpenProp,
  mobileBreakpoint = SIDEBAR_MOBILE_BREAKPOINT,
  lockDesktopCollapsed = false,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  mobileBreakpoint?: number
  lockDesktopCollapsed?: boolean
  mainMenuItemCount?: number
}) {
  // Get viewport size for mobile detection
  const [isMobile, setIsMobile] = React.useState(false)

  // Local state for mobile sidebar
  const [openMobile, setOpenMobile] = React.useState(false)

  // Use either controlled or uncontrolled open state
  const [open, setOpen] = React.useState(defaultOpen)

  // Handle controlled state if provided
  const isControlled = openProp !== undefined
  const currentOpen = isControlled ? openProp : open

  const onOpenChange = React.useCallback(
    (open: boolean) => {
      // When desktop is locked collapsed, block expanded state outside mobile
      const nextOpen = lockDesktopCollapsed ? open && isMobile : open
      if (isControlled) {
        setOpenProp?.(nextOpen)
      } else {
        setOpen(nextOpen)
      }
    },
    [isControlled, setOpenProp, isMobile, lockDesktopCollapsed]
  )

  // Toggle sidebar between expanded and collapsed
  const toggleSidebar = React.useCallback(() => {
    // On a phone the sidebar is a sheet with its own open state: the trigger opens and closes that.
    if (isMobile) {
      setOpenMobile((o) => !o)
      return
    }
    // Disable toggle on desktop when locked (icon-only)
    if (lockDesktopCollapsed) return
    onOpenChange(!currentOpen)
  }, [currentOpen, onOpenChange, isMobile, lockDesktopCollapsed])

  // Detect viewport size changes for mobile detection
  React.useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < mobileBreakpoint)
    }

    handleResize()
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [mobileBreakpoint])

  // Enforce collapsed on desktop when locked. Guarded on currentOpen so it
  // only ever fires while actually open — without the guard, an app passing
  // an inline onOpenChange (new identity per render) re-triggers the effect
  // every render and loops via its store write-back.
  React.useEffect(() => {
    if (lockDesktopCollapsed && !isMobile && currentOpen) {
      if (isControlled) {
        setOpenProp?.(false)
      } else {
        setOpen(false)
      }
    }
  }, [lockDesktopCollapsed, isMobile, isControlled, setOpenProp, currentOpen])

  // Create the context value with all state and handlers
  const contextValue = React.useMemo(
    () => ({
      state: (currentOpen ? "expanded" : "collapsed") as "expanded" | "collapsed",
      open: currentOpen,
      setOpen: onOpenChange,
      openMobile,
      setOpenMobile,
      isMobile,
      toggleSidebar,
      mainMenuItemCount: props.mainMenuItemCount,
    }),
    [currentOpen, isMobile, onOpenChange, openMobile, toggleSidebar, props.mainMenuItemCount]
  )

  return (
    <SidebarContext.Provider value={contextValue}>
      {/* Radix tooltips require a Provider ancestor; ship one so the sidebar's
          collapsed-mode tooltips work standalone (nesting under an app-level
          TooltipProvider is fine). */}
      <TooltipProvider>
        <div
          data-state={contextValue.state}
          style={
            {
              ["--sidebar-width" as any]: SIDEBAR_WIDTH,
              ["--sidebar-width-collapsed" as any]: SIDEBAR_WIDTH_ICON,
              ["--sidebar-width-mobile" as any]: SIDEBAR_WIDTH_MOBILE,
              willChange: "width",
              ...style,
            } as React.CSSProperties
          }
          className={className}
          {...props}
        >
          {children}
        </div>
      </TooltipProvider>
    </SidebarContext.Provider>
  )
}

/**
 * Main sidebar component that handles responsive behavior.
 * Renders either a mobile Sheet component or a desktop sidebar based on viewport size.
 *
 * @param {Object} props - Component props
 * @param {"left" | "right"} [props.side="left"] - Which side the sidebar should appear on
 * @param {"sidebar" | "floating" | "inset"} [props.variant="sidebar"] - Visual variant of the sidebar
 * @param {"offcanvas" | "icon" | "none"} [props.collapsible="offcanvas"] - How the sidebar collapses
 * @param {string} [props.className] - Additional CSS class names
 * @param {React.ReactNode} props.children - Child components
 * @returns {JSX.Element} The sidebar component
 */
function Sidebar({
  side = "left",
  variant = "sidebar",
  collapsible = "offcanvas",
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  side?: "left" | "right"
  variant?: "sidebar" | "floating" | "inset"
  collapsible?: "offcanvas" | "icon" | "none"
}) {
  const { isMobile, state, openMobile, setOpenMobile } = useSidebar()

  if (collapsible === "none") {
    return (
      <div
        data-slot="sidebar"
        className={cn(
          "bg-sidebar text-sidebar-foreground flex h-full w-(--sidebar-width) flex-col",
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile} {...props}>
        <SheetContent
          data-sidebar="sidebar"
          data-slot="sidebar"
          data-mobile="true"
          className="bg-sidebar text-sidebar-foreground w-(--sidebar-width) border-r-0 border-l-0 p-0 [&>button]:hidden"
          style={
            {
              "--sidebar-width": SIDEBAR_WIDTH_MOBILE,
            } as React.CSSProperties
          }
          side={side}
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Sidebar</SheetTitle>
            <SheetDescription>Displays the mobile sidebar.</SheetDescription>
          </SheetHeader>
          <div className="flex h-full w-full flex-col">{children}</div>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <div
      className="group peer text-sidebar-foreground hidden md:block"
      data-state={state}
      data-collapsible={state === "collapsed" ? collapsible : ""}
      data-variant={variant}
      data-side={side}
      data-slot="sidebar"
    >
      {/* This is what handles the sidebar gap on desktop */}
      <div
        data-slot="sidebar-gap"
        className={cn(
          "relative w-(--sidebar-width) bg-transparent",
          "group-data-[collapsible=offcanvas]:w-0",
          "group-data-[side=right]:rotate-180",
          variant === "floating" || variant === "inset"
            ? "group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4)))]"
            : "group-data-[collapsible=icon]:w-(--sidebar-width-icon)"
        )}
      />
      <div
        data-slot="sidebar-container"
        className={cn(
          "fixed inset-y-0 z-10 hidden h-svh w-(--sidebar-width) md:flex",
          side === "left"
            ? "left-0 group-data-[collapsible=offcanvas]:left-[calc(var(--sidebar-width)*-1)]"
            : "right-0 group-data-[collapsible=offcanvas]:right-[calc(var(--sidebar-width)*-1)]",
          // Adjust the padding for floating and inset variants.
          variant === "floating" || variant === "inset"
            ? "p-2 group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)]"
            : "group-data-[collapsible=icon]:w-(--sidebar-width-icon)",
          className
        )}
        {...props}
      >
        <div
          data-sidebar="sidebar"
          data-slot="sidebar-inner"
          className="bg-sidebar group-data-[variant=floating]:border-sidebar-border flex h-full w-full flex-col group-data-[variant=floating]:rounded-lg group-data-[variant=floating]:border group-data-[variant=floating]:shadow-sm"
        >
          {children}
        </div>
      </div>
    </div>
  )
}

/**
 * Button component that triggers the sidebar toggle.
 * Usually displayed in the header or navigation area.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @param {Function} [props.onClick] - Additional click handler
 * @returns {JSX.Element} The sidebar trigger button
 */
function SidebarTrigger({
  className,
  onClick,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { toggleSidebar } = useSidebar()

  return (
    <Button
      data-sidebar="trigger"
      data-slot="sidebar-trigger"
      variant="ghost"
      size="icon"
      className={cn("size-5", className)}
      onClick={(event) => {
        onClick?.(event)
        toggleSidebar()
      }}
      {...props}
    >
      <PanelLeftIcon />
      <span className="sr-only">Toggle Sidebar</span>
    </Button>
  )
}

/**
 * Interactive rail component that allows toggling the sidebar.
 * Appears as a thin line at the edge of the sidebar that can be clicked to toggle.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar rail component
 */
function SidebarRail({ className, ...props }: React.ComponentProps<"button">) {
  // const { toggleSidebar } = useSidebar()

  return (
    <button
      data-sidebar="rail"
      data-slot="sidebar-rail"
      aria-label="Toggle Sidebar"
      tabIndex={-1}
      // onClick={toggleSidebar} // <-- Disable sidebar toggle on rail
      title="Toggle Sidebar"
      className={cn(
        "absolute inset-y-0 z-20 hidden w-4 -translate-x-1/2 transition-all ease-linear group-data-[side=left]:-right-4 group-data-[side=right]:left-0 after:absolute after:inset-y-0 after:left-1/2 after:w-[2px] sm:flex",
        "group-data-[collapsible=offcanvas]:translate-x-0 group-data-[collapsible=offcanvas]:after:left-full",
        "[[data-side=left][data-collapsible=offcanvas]_&]:-right-2",
        "[[data-side=right][data-collapsible=offcanvas]_&]:-left-2",
        className
      )}
      {...props}
    />
  )
}

/**
 * Main content area that adapts to the sidebar state.
 * Used to contain the main application content.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar inset component
 */
function SidebarInset({ className, ...props }: React.ComponentProps<"main">) {
  return (
    <main
      data-slot="sidebar-inset"
      className={cn(
        "bg-background relative flex w-full flex-1 flex-col",
        "md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ml-0 md:peer-data-[variant=inset]:rounded-xl md:peer-data-[variant=inset]:shadow-sm md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-2",
        className
      )}
      {...props}
    />
  )
}

/**
 * Styled input component for the sidebar.
 * Commonly used for search functionality within the sidebar.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar input component
 */
function SidebarInput({
  className,
  ...props
}: React.ComponentProps<typeof Input>) {
  return (
    <Input
      data-slot="sidebar-input"
      data-sidebar="input"
      className={cn("bg-background h-8 w-full shadow-none", className)}
      {...props}
    />
  )
}

/**
 * Header component for the sidebar.
 * Typically contains the logo and main navigation elements.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar header component
 */
function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      data-sidebar="header"
      className={cn("flex flex-col gap-2 p-2", className)}
      {...props}
    />
  )
}

/**
 * Footer component for the sidebar.
 * Usually contains user controls, settings, or secondary actions.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar footer component
 */
function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-footer"
      data-sidebar="footer"
      className={cn("flex flex-col gap-2 p-2", className)}
      {...props}
    />
  )
}

/**
 * Separator component for the sidebar.
 * Used to visually separate sections within the sidebar.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar separator component
 */
function SidebarSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="sidebar-separator"
      data-sidebar="separator"
      className={cn("bg-sidebar-border mx-2 w-auto", className)}
      {...props}
    />
  )
}

/**
 * Main content area for the sidebar.
 * Contains the scrollable content like navigation items.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar content component
 */
function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-content"
      data-sidebar="content"
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-2 overflow-auto group-data-[collapsible=icon]:overflow-hidden",
        className
      )}
      {...props}
    />
  )
}

/**
 * Group component for the sidebar.
 * Used to organize related navigation items or sections.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar group component
 */
function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group"
      data-sidebar="group"
      className={cn("relative flex w-full min-w-0 flex-col p-2", className)}
      {...props}
    />
  )
}

/**
 * Label component for sidebar groups.
 * Provides a heading for a group of related items.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @param {boolean} [props.asChild=false] - Whether to render as a child component using Radix UI's Slot
 * @returns {JSX.Element} The sidebar group label component
 */
function SidebarGroupLabel({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "div"

  return (
    <Comp
      data-slot="sidebar-group-label"
      data-sidebar="group-label"
      className={cn(
        "text-sidebar-foreground/70 ring-sidebar-highlight flex h-8 shrink-0 items-center rounded-md px-2 text-xs font-medium outline-hidden transition-[margin,opacity] duration-200 ease-linear focus-visible:ring-2 [&>svg]:size-6 [&>svg]:shrink-0",
        "group-data-[collapsible=icon]:-mt-8 group-data-[collapsible=icon]:opacity-0",
        className
      )}
      {...props}
    />
  )
}

/**
 * Action button component for sidebar groups.
 * Typically used for collapsing/expanding groups or other actions.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @param {boolean} [props.asChild=false] - Whether to render as a child component using Radix UI's Slot
 * @returns {JSX.Element} The sidebar group action component
 */
function SidebarGroupAction({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="sidebar-group-action"
      data-sidebar="group-action"
      className={cn(
        "text-sidebar-foreground ring-sidebar-highlight hover:bg-[color:var(--color-sidebar-foreground)] hover:text-[color:var(--color-sidebar)] absolute top-3.5 right-3 flex aspect-square w-5 items-center justify-center rounded-md p-0 outline-hidden transition-transform focus-visible:ring-2 [&>svg]:size-6 [&>svg]:shrink-0",
        // Increases the hit area of the button on mobile.
        "after:absolute after:-inset-2 md:after:hidden",
        "group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  )
}

/**
 * Content container for sidebar groups.
 * Contains the actual items within a group.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar group content component
 */
function SidebarGroupContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      className={cn("w-full text-sm", className)}
      {...props}
    />
  )
}

/**
 * Menu list component for the sidebar.
 * Contains menu items as an unordered list.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar menu component
 */
function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      data-sidebar="menu"
      className={cn(
        // Use a fixed vertical gap for consistent spacing
        "flex w-full min-w-0 flex-col gap-y-3 transition-[row-gap] duration-300 ease-in-out",
        className
      )}
      {...props}
    />
  )
}

/**
 * Menu item component for the sidebar.
 * Represents a single navigation item or action.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar menu item component
 */
function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      className={cn("group/menu-item relative", className)}
      {...props}
    />
  )
}

/**
 * Style variants for the sidebar menu button component.
 */
const sidebarMenuButtonVariants = cva(
  // inject SIDEBAR_ITEM_HEIGHT here:
  // `relative` anchors the injected [data-corner] brackets to the row;
  // `sidebar-corner-host` (defined in effects.css) sets the corner offset/size —
  // a slightly negative offset frames the icon from just OUTSIDE each edge
  // instead of crowding it, which is why the row carries `overflow-visible`.
  // Label truncation doesn't depend on the row's overflow: the `truncate` +
  // `min-w-0` live on the label span itself, so it ellipsises independently.
  //
  // Brackets-led hover (same language as the mobile bar / ghost buttons): the
  // row gets NO fill on hover — the brackets fading in ARE the affordance. The
  // active item and an open-dropdown trigger keep the accent background so they
  // stay distinct from a plain hover.
  `peer/menu-button sidebar-corner-host relative flex w-full items-center gap-2 overflow-visible rounded-md px-2 ${SIDEBAR_ITEM_HEIGHT} text-left text-sm outline-hidden ring-sidebar-highlight focus-visible:ring-2 active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:opacity-50 group-has-data-[sidebar=menu-action]/menu-item:pr-8 aria-disabled:pointer-events-none aria-disabled:opacity-50 data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-2! group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:[&>span:last-child]:sr-only [&>span:last-child]:min-w-0 [&>span:last-child]:truncate [&>svg]:size-6 [&>svg]:shrink-0`,
  {
    variants: {
      variant: {
        // default carries no hover fill — the base brackets-led hover applies.
        default: "",
        outline:
          "bg-background shadow-[0_0_0_1px_hsl(var(--sidebar-border))] hover:bg-[color:var(--color-sidebar-foreground)] hover:text-[color:var(--color-sidebar)] hover:shadow-[0_0_0_1px_hsl(var(--sidebar-accent))]",
      },
      size: {
        default: "text-sm",                // no fixed height
        sm:      "text-xs",
        lg:     "text-sm group-data-[collapsible=icon]:p-0!",
      },
    },
    defaultVariants: {
      variant: "default",
      size:    "default",
    },
  }
)

// Brand corner-bracket markers for sidebar rows — same language as <Button>
// and the segmented groups. Geometry + slide-in hover live in effects.css,
// keyed off the [data-corner] spans (slot-agnostic, so Radix `asChild`
// triggers like Tooltip/Dropdown don't break it). Prepended before the row's
// own children so the visible label stays the last <span> for the
// `[&>span:last-child]:truncate` rule. aria-hidden — purely decorative.
const SIDEBAR_MENU_CORNERS = ["tl", "tr", "bl", "br"] as const

function SidebarMenuButtonCorners() {
  return (
    <>
      {SIDEBAR_MENU_CORNERS.map((c) => (
        <span key={c} data-corner={c} aria-hidden="true" />
      ))}
    </>
  )
}

/**
 * Button component for sidebar menu items.
 * Represents an interactive element within a menu item.
 *
 * @param {Object} props - Component props
 * @param {boolean} [props.asChild=false] - Whether to render as a child component using Radix UI's Slot
 * @param {boolean} [props.isActive=false] - Whether the button is in an active state
 * @param {"default" | "outline"} [props.variant="default"] - Visual variant of the button
 * @param {"default" | "sm" | "lg"} [props.size="default"] - Size variant of the button
 * @param {string | Object} [props.tooltip] - Tooltip content or props for the button
 * @param {"auto" | "always"} [props.tooltipMode="auto"] - Whether tooltip follows the default
 * collapsed-sidebar trigger or is always available on non-mobile layouts
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar menu button component
 */
function SidebarMenuButton({
  asChild = false,
  isActive = false,
  variant = "default",
  size = "default",
  tooltip,
  tooltipMode = "auto",
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean
  isActive?: boolean
  tooltip?: string | React.ComponentProps<typeof TooltipContent>
  tooltipMode?: "auto" | "always"
} & VariantProps<typeof sidebarMenuButtonVariants>) {
  const Comp = asChild ? Slot : "button"
  const { isMobile, state, mainMenuItemCount } = useSidebar()

  // Calculate dynamic height for desktop sidebar menu buttons
  const dynamicHeightStyle =
    !isMobile && mainMenuItemCount
      ? { height: `calc(100% / ${mainMenuItemCount})`, minHeight: `calc(100% / ${mainMenuItemCount})`, maxHeight: `calc(100% / ${mainMenuItemCount})` }
      : undefined

  const button = (
    <Comp
      data-slot="sidebar-menu-button"
      data-sidebar="menu-button"
      data-size={size}
      data-active={isActive}
      className={cn(sidebarMenuButtonVariants({ variant, size }), className)}
      style={dynamicHeightStyle}
      {...props}
    >
      <SidebarMenuButtonCorners />
      {asChild ? <Slottable>{children}</Slottable> : children}
    </Comp>
  )

  if (!tooltip) {
    return button
  }

  const shouldShowTooltip =
    !isMobile && (tooltipMode === "always" || state === "collapsed")

  if (!shouldShowTooltip) {
    return button
  }

  const tooltipContent = typeof tooltip === "string" ? tooltip : tooltip.children
  const tooltipProps = typeof tooltip === "string" ? {} : tooltip

  return (
    // enabled: collapsed-mode tooltips are the item's only label, so they
    // bypass any app-level TooltipConfigProvider gate (the original used
    // HelpTooltip's ignoreGlobalTooltipSetting for the same reason).
    <Tooltip enabled>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="right" align="center" {...tooltipProps}>
        {tooltipContent}
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * Action button component for sidebar menu items.
 * Typically used for secondary actions like deleting, editing, etc.
 *
 * @param {Object} props - Component props
 * @param {boolean} [props.asChild=false] - Whether to render as a child component using Radix UI's Slot
 * @param {boolean} [props.showOnHover=false] - Whether to show the action only on hover
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar menu action component
 */
function SidebarMenuAction({
  className,
  asChild = false,
  showOnHover = false,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean
  showOnHover?: boolean
}) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="sidebar-menu-action"
      data-sidebar="menu-action"
      className={cn(
        "text-sidebar-foreground ring-sidebar-highlight hover:bg-[color:var(--color-sidebar-foreground)] hover:text-[color:var(--color-sidebar)] peer-hover/menu-button:text-[color:var(--color-sidebar)] absolute top-1.5 right-1 flex aspect-square w-5 items-center justify-center rounded-md p-0 outline-hidden transition-transform focus-visible:ring-2 [&>svg]:size-6 [&>svg]:shrink-0",
        // Increases the hit area of the button on mobile.
        "after:absolute after:-inset-2 md:after:hidden",
        "peer-data-[size=sm]/menu-button:top-1",
        "peer-data-[size=default]/menu-button:top-1.5",
        "peer-data-[size=lg]/menu-button:top-2.5",
        "group-data-[collapsible=icon]:hidden",
        showOnHover &&
          "peer-data-[active=true]/menu-button:text-sidebar-accent-foreground group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 data-[state=open]:opacity-100 md:opacity-0",
        className
      )}
      {...props}
    />
  )
}

/**
 * Badge component for sidebar menu items.
 * Used to display counts, status indicators, or other small pieces of information.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar menu badge component
 */
function SidebarMenuBadge({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-menu-badge"
      data-sidebar="menu-badge"
      className={cn(
        "text-sidebar-foreground pointer-events-none absolute right-1 flex h-5 min-w-5 items-center justify-center rounded-md px-1 text-xs font-medium tabular-nums select-none",
        "peer-hover/menu-button:text-[color:var(--color-sidebar)] peer-data-[active=true]/menu-button:text-sidebar-accent-foreground",
        "peer-data-[size=sm]/menu-button:top-1",
        "peer-data-[size=default]/menu-button:top-1.5",
        "peer-data-[size=lg]/menu-button:top-2.5",
        "group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  )
}

/**
 * Skeleton loading component for sidebar menu items.
 * Used to show loading state before actual content is available.
 *
 * @returns {null} Renders nothing
 */
function SidebarMenuSkeleton() {
  // Render nothing for the sidebar menu skeleton
  return null
}

/**
 * Submenu container component for sidebar menus.
 * Used for nested navigation hierarchies.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar submenu component
 */
function SidebarMenuSub({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu-sub"
      data-sidebar="menu-sub"
      className={cn(
        "border-sidebar-border mx-3.5 flex min-w-0 translate-x-px flex-col space-y-2",
        "border-l px-2.5 py-1",
        "group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  )
}

/**
 * Submenu item component for sidebar menus.
 * Represents a single navigation item within a submenu.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar submenu item component
 */
function SidebarMenuSubItem({
  className,
  ...props
}: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-sub-item"
      data-sidebar="menu-sub-item"
      className={cn("group/menu-sub-item relative", className)}
      {...props}
    />
  )
}

/**
 * Button component for submenu items.
 * Represents an interactive element within a submenu item.
 *
 * @param {Object} props - Component props
 * @param {boolean} [props.asChild=false] - Whether to render as a child component using Radix UI's Slot
 * @param {"sm" | "md"} [props.size="md"] - Size variant of the button
 * @param {boolean} [props.isActive=false] - Whether the button is in an active state
 * @param {string} [props.className] - Additional CSS class names
 * @returns {JSX.Element} The sidebar submenu button component
 */
function SidebarMenuSubButton({
  asChild = false,
  size = "md",
  isActive = false,
  className,
  ...props
}: React.ComponentProps<"a"> & {
  asChild?: boolean
  size?: "sm" | "md"
  isActive?: boolean
}) {
  const Comp = asChild ? Slot : "a"

  return (
    <Comp
      data-slot="sidebar-menu-sub-button"
      data-sidebar="menu-sub-button"
      data-size={size}
      data-active={isActive}
      className={cn(
        "text-sidebar-foreground ring-sidebar-highlight hover:bg-[color:var(--color-sidebar-foreground)] hover:text-[color:var(--color-sidebar)]",
        // inject SIDEBAR_SUB_ITEM_HEIGHT here:
        `flex items-center gap-2 overflow-hidden rounded-md px-2 ${SIDEBAR_SUB_ITEM_HEIGHT}`,
        "outline-hidden focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50",
        "[&>span:last-child]:truncate [&>svg]:size-6 [&>svg]:shrink-0",
        className
      )}
      {...props}
    />
  )
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
}
