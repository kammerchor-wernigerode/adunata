import * as React from "react"
import { cn } from "cn"
import { Dialog as SheetPrimitive } from "radix-ui"

function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetContent({
  className,
  children,
  leaving = false,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & { leaving?: boolean }) {
  return (
    <SheetPrimitive.Portal data-slot="sheet-portal">
      <SheetPrimitive.Overlay
        data-slot="sheet-overlay"
        className={cn(
          "fixed inset-0 z-50 bg-black/50",
          leaving
            ? "animate-out fade-out-0 fill-mode-forwards duration-180 ease-in"
            : "animate-in fade-in-0 duration-240 ease-out"
        )}
      />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        className={cn(
          "fixed top-0 left-0 z-50 h-dvh w-menu max-w-full overflow-y-auto overscroll-contain border-r border-input bg-card text-card-foreground outline-none",
          leaving
            ? "pointer-events-none! animate-out slide-out-to-left fill-mode-forwards duration-180 ease-in **:pointer-events-none!"
            : "animate-in slide-in-from-left duration-240 ease-out",
          className
        )}
        onClickCapture={leaving ? ignoreClick : undefined}
        {...props}
      >
        <div className="flex min-h-full flex-col pt-3 pb-4">{children}</div>
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  )
}

function ignoreClick(event: React.MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
}

function SheetTitle({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return <SheetPrimitive.Title data-slot="sheet-title" {...props} />
}

export { Sheet, SheetTrigger, SheetClose, SheetContent, SheetTitle }
