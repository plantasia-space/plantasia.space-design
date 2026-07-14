"use client"

import * as CollapsiblePrimitive from "@radix-ui/react-collapsible"

/**
 * Root component for collapsible sections.
 * Based on Radix UI's Collapsible primitive.
 * 
 * @param {Object} props - Component props
 * @returns {JSX.Element} The collapsible root component
 */
function Collapsible({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.Root>) {
  return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />
}

/**
 * Trigger component for collapsible sections.
 * Controls the expand/collapse state of the collapsible content.
 * 
 * @param {Object} props - Component props
 * @returns {JSX.Element} The collapsible trigger component
 */
interface CollapsibleTriggerProps extends React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger> {
  size?: number; // Size of the trigger button
}

function CollapsibleTrigger({ size = 16, ...props }: CollapsibleTriggerProps) {
  return (
    <CollapsiblePrimitive.CollapsibleTrigger
      data-slot="collapsible-trigger"
      style={{ fontSize: `${size}px` }}
      {...props}
    />
  );
}

/**
 * Content component for collapsible sections.
 * Contains the content that will be shown/hidden when triggered.
 * Includes smooth animation transitions for better UX.
 * 
 * @param {Object} props - Component props
 * @returns {JSX.Element} The collapsible content component
 */
function CollapsibleContent({
  className,
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) {
  return (
    <CollapsiblePrimitive.CollapsibleContent
      data-slot="collapsible-content"
      className={`overflow-hidden transition-all duration-300 ease-in-out data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down ${className || ''}`}
      {...props}
    />
  )
}

/**
 * Export the Collapsible components as a composite component
 * to be used together in an idiomatic way.
 * 
 * @example
 * <Collapsible>
 *   <CollapsibleTrigger>Toggle</CollapsibleTrigger>
 *   <CollapsibleContent>Content to show/hide</CollapsibleContent>
 * </Collapsible>
 */
export { Collapsible, CollapsibleTrigger, CollapsibleContent }
