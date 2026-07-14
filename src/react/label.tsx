"use client"

import * as React from "react"
import * as LabelPrimitive from "@radix-ui/react-label"

import { cn } from "./utils"

/**
 * Label component built on Radix UI's Label primitive.
 * Provides accessible labels for form controls with proper styling and states.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS classes
 * @returns {JSX.Element} The label component
 * 
 * @example
 * <Label htmlFor="email">Email</Label>
 * <Input id="email" type="email" />
 * 
 * @example
 * // With disabled state inherited from associated form control
 * <div className="group" data-disabled={isDisabled}>
 *   <Label htmlFor="name">Name</Label>
 *   <Input id="name" disabled={isDisabled} />
 * </div>
 */
function Label({
  className,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Label }
