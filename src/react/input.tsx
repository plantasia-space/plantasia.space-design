import * as React from "react"

import { cn } from "./utils"

/**
 * Input component for capturing user input.
 * Renders a styled input element with proper focus and validation states.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS classes
 * @param {string} [props.type] - Input type (text, email, password, etc.)
 * @returns {JSX.Element} The input component
 * 
 * @example
 * // Basic text input
 * <Input type="text" placeholder="Enter your name" />
 * 
 * @example
 * // Email input with custom class
 * <Input 
 *   type="email" 
 *   placeholder="email@example.com" 
 *   className="max-w-sm" 
 *   required 
 * />
 */
function Input({
  className,
  type,
  attention = false,
  ...props
}: React.ComponentProps<"input"> & {
  /** Breathe a "needs your attention" glow on the field until it's focused. */
  attention?: boolean
}) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        // Base styles
        "flex h-9 w-full min-w-0 rounded-md border px-3 py-1 text-base shadow-xs transition-all outline-none md:text-sm",

        // Call-to-attention breathing glow (stops on focus; honours reduced-motion) — see effects.css
        attention && "ps-attention",
        
        // Theme-based styles using your variables
        "bg-[color:var(--color-background)] text-[var(--color-foreground)] border-[var(--border)]",
        
        // Placeholder - mid-gray in both themes
        "placeholder:text-gray-500",
        
        // Focus styles
        "focus-visible:border-highlight focus-visible:ring-highlight/50 focus-visible:ring-[3px]",
        
        // Hover styles (border-only to avoid text contrast issues)
        "hover:border-[var(--border)]",
        
        // File input styles
        "file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        
        // Selection styles
        "selection:bg-primary selection:text-primary-foreground",
        
        // Invalid state
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
        
        // Disabled state
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        
        // Custom classes
        className
      )}
      {...props}
    />
  )
}

export { Input }
