import * as React from "react"
import { cn } from "cn"

function Empty({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="empty" className={cn("flex min-w-0 flex-col items-start gap-3", className)} {...props} />
}

function EmptyTitle({ className, children, ...props }: React.ComponentProps<"h2">) {
  return (
    <h2 data-slot="empty-title" className={cn("font-heading text-lg", className)} {...props}>
      {children}
    </h2>
  )
}

function EmptyDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="empty-description" className={cn("max-w-reading text-muted-foreground", className)} {...props} />
}

export { Empty, EmptyTitle, EmptyDescription }
