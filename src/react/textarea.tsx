import * as React from "react"

import { cn } from "./utils"

/**
 * Textarea component for capturing several lines of text.
 * Renders a styled textarea element in the same tokens and states as `Input`.
 * It grows by its bottom edge only. `rows` sets its starting height, never under four rem:
 * pass `min-h-0` for a field of one or two lines.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS classes
 * @returns {JSX.Element} The textarea component
 *
 * @example
 * // Basic text area
 * <Textarea rows={4} placeholder="Tell us more" />
 *
 * @example
 * // With a length limit and a custom class
 * <Textarea rows={3} maxLength={500} className="max-w-sm" />
 */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        // Base styles
        // The scrollbar's place is kept, so the text does not reflow when it appears. Only colour
        // and ring ease: the height follows the resize handle at once.
        "block min-h-16 w-full min-w-0 resize-y overflow-y-auto rounded-md border px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none [scrollbar-gutter:stable] md:text-sm",

        // Theme-based styles using your variables
        "bg-[color:var(--color-background)] text-[var(--color-foreground)] border-[var(--border)]",

        // Placeholder - mid-gray in both themes
        "placeholder:text-gray-500",

        // Focus styles
        "focus-visible:border-highlight focus-visible:ring-highlight/50 focus-visible:ring-[3px]",

        // Selection styles
        "selection:bg-primary selection:text-primary-foreground",

        // Invalid state
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",

        // Disabled state
        "disabled:cursor-not-allowed disabled:opacity-50",

        // Custom classes
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
