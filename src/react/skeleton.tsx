import * as React from "react"
import { cn } from "./utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("bg-accent animate-pulse rounded-md max-w-full min-w-0", className)}
      {...props}
    />
  )
}

export { Skeleton }
