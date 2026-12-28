import * as React from "react"
import { cn } from "cn"
import { Slot } from "radix-ui"

function Sidebar({ className, children, ...props }: React.ComponentProps<"header">) {
  return (
    <div>
      <header
        data-slot="sidebar"
        className={cn("fixed top-0 h-dvh w-sidebar scroll-pb-(--safe-bottom) overflow-y-auto border-r border-border", className)}
        {...props}
      >
        <div className="flex min-h-full flex-col pt-4 pb-[max(1rem,var(--safe-bottom))]">{children}</div>
      </header>
    </div>
  )
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn("mb-2 flex min-h-11 items-center px-4", className)}
      {...props}
    />
  )
}

function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="sidebar-content" className={cn("min-w-0", className)} {...props} />
}

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-footer"
      className={cn("mt-auto border-t border-border px-4 pt-4", className)}
      {...props}
    />
  )
}

function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      className={cn("flex w-full min-w-0 flex-col divide-y divide-border", className)}
      {...props}
    />
  )
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
  return <li data-slot="sidebar-menu-item" className={cn("min-w-0", className)} {...props} />
}

function SidebarMenuButton({
  asChild = false,
  className,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="sidebar-menu-button"
      className={cn(
        "relative flex min-h-11 w-full items-center px-4 py-1.5 text-left font-medium wrap-anywhere decoration-input decoration-1 underline-offset-6 hover:decoration-foreground focus-visible:rounded-lg focus-visible:-outline-offset-4 aria-[current=page]:bg-selected aria-[current=page]:font-semibold aria-[current=page]:decoration-primary aria-[current=page]:decoration-2 aria-[current=page]:before:absolute aria-[current=page]:before:inset-y-0 aria-[current=page]:before:left-0 aria-[current=page]:before:border-l-3 aria-[current=page]:before:border-primary aria-[current=page]:focus-visible:-outline-offset-7",
        className
      )}
      {...props}
    />
  )
}

export {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
}
