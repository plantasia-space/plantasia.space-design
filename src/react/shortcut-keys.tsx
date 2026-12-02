"use client"

import { Kbd } from "./kbd"
import { cn } from "./utils"

/**
 * One key as people press it: its parts side by side (`⌘` `Z`, or `G` `H` for a sequence), each a
 * key cap. The one look for a key in every shortcut list, sheet and menu.
 */
export function ShortcutKeys({ parts, className }: { parts: readonly string[]; className?: string }) {
  return (
    <span data-slot="shortcut-keys" className={cn("inline-flex items-center gap-0.5", className)}>
      {parts.map((part, i) => (
        <Kbd key={`${part}-${i}`} className="h-6 min-w-6 justify-center px-1.5 text-xs">
          {part}
        </Kbd>
      ))}
    </span>
  )
}
