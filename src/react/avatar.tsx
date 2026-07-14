"use client"

import * as React from "react"
import * as AvatarPrimitive from "@radix-ui/react-avatar"

import { cn } from "./utils"

/**
 * Avatar component built on Radix UI's Avatar primitive.
 * Displays a user or entity avatar with customizable appearance.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS classes
 * @param {number} [props.size] - Size of the avatar in pixels
 * @returns {JSX.Element} The avatar root component
 */
function Avatar({
  className,
  size = 32,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Root> & { size?: number }) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      className={cn(
        `relative flex shrink-0 overflow-hidden rounded-full`,
        className
      )}
      style={{ width: `${size}px`, height: `${size}px` }}
      {...props}
    />
  )
}

/**
 * Avatar image component used within the Avatar.
 * Displays the actual image for the avatar.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS classes
 * @returns {JSX.Element} The avatar image component
 */
export const AvatarImage = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Image>,
  React.ComponentProps<typeof AvatarPrimitive.Image>
>(function AvatarImage({ className, src, ...props }, ref) {
  if (!src) return null; // Avoid rendering with empty string or undefined
  return (
    <AvatarPrimitive.Image
      ref={ref}
      data-slot="avatar-image"
      src={src}
      className={cn("aspect-square size-full", className)}
      {...props}
    />
  );
});

/**
 * Avatar fallback component used when the image fails to load.
 * Displays a placeholder or user initials as fallback content.
 * 
 * @param {Object} props - Component props
 * @param {string} [props.className] - Additional CSS classes
 * @returns {JSX.Element} The avatar fallback component
 * 
 * @example
 * <Avatar>
 *   <AvatarImage src="/avatars/user.jpg" alt="User" />
 *   <AvatarFallback>JD</AvatarFallback>
 * </Avatar>
 */
function AvatarFallback({
  className,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Fallback>) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      className={cn(
        "bg-muted flex size-full items-center justify-center rounded-full",
        className
      )}
      {...props}
    />
  )
}

/**
 * Export the Avatar components as a composite component
 * to be used together in an idiomatic way.
 * 
 * @example
 * <Avatar>
 *   <AvatarImage src="/avatars/user.jpg" alt="User" />
 *   <AvatarFallback>JD</AvatarFallback>
 * </Avatar>
 */
export { Avatar, AvatarFallback }
