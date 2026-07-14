"use client"

import * as React from "react"

import { cn } from "./utils"

function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 select-none items-center gap-1 rounded border border-border/70 bg-background/60 px-1.5 font-mono text-[10px] font-medium text-foreground transition-colors",
        className
      )}
      {...props}
    />
  )
}

export { Kbd }
