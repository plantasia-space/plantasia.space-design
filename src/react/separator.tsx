"use client";

import * as React from "react";
import * as SeparatorPrimitive from "@radix-ui/react-separator";

import { cn } from "./utils";

/**
 * Separator component built on Radix UI's Separator primitive.
 * Creates a visual divider between content with proper semantics.
 *
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS classes
 * @param {'horizontal' | 'vertical'} [props.orientation='horizontal'] - Orientation of the separator
 * @param {boolean} [props.decorative=true] - Whether the separator is purely decorative
 * @returns {JSX.Element} The separator component
 *
 * @example
 * // Horizontal separator (default)
 * <Separator />
 *
 * @example
 * // Vertical separator
 * <div className="flex h-5 items-center">
 *   <div>Content</div>
 *   <Separator orientation="vertical" className="mx-2" />
 *   <div>Content</div>
 * </div>
 */
const Separator = React.forwardRef<
  React.ElementRef<typeof SeparatorPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SeparatorPrimitive.Root>
>(
  (
    { className, orientation = "horizontal", decorative = true, ...props },
    ref
  ) => (
    <SeparatorPrimitive.Root
      ref={ref}
      decorative={decorative}
      orientation={orientation}
      className={cn(
        "shrink-0 bg-[color:var(--divider)]",
        orientation === "horizontal" ? "h-[1px] w-full" : "h-full w-[1px]",
        className
      )}
      {...props}
    />
  )
);
Separator.displayName = SeparatorPrimitive.Root.displayName;

export { Separator };
