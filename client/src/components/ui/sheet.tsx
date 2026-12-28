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
        data-leaving={leaving || undefined}
        className={cn(
          "absolute inset-0 z-50 bg-black/50",
          leaving
            ? "animate-out fade-out-0 fill-mode-forwards duration-180 ease-in"
            : "animate-in fade-in-0 duration-240 ease-out"
        )}
      />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        className={cn(
          "absolute top-(--scrolled) left-0 z-50 h-dvh w-[min(var(--container-menu)+var(--safe-left),100%)] border-r border-input bg-card pl-(--safe-left) text-card-foreground outline-none before:absolute before:-inset-y-32 before:-right-px before:left-0 before:-z-10 before:border-r before:border-input before:bg-card menu-fills-window:w-full data-fills-window:border-r-0 data-fills-window:before:right-0 data-fills-window:before:border-r-0",
          leaving
            ? "pointer-events-none! animate-[sheet-out_180ms_var(--ease-in)_forwards] **:pointer-events-none!"
            : "animate-[sheet-in_240ms_var(--ease-out)]",
          className
        )}
        onClickCapture={leaving ? ignoreClick : undefined}
        {...props}
      >
        <div
          ref={fitToWindow}
          data-slot="sheet-scroller"
          className="h-dvh overflow-y-auto overscroll-contain scroll-pb-(--safe-bottom) pb-(--safe-bottom)"
        >
          <div className="flex min-h-full flex-col pt-3 pb-4">{children}</div>
        </div>
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  )
}

function fitToWindow(scroller: HTMLDivElement) {
  const surface = scroller.parentElement
  if (!surface) return undefined
  const place = () => surface.style.setProperty("--scrolled", `${window.scrollY}px`)
  const fit = () => {
    place()
    surface.toggleAttribute("data-fills-window", surface.offsetWidth >= document.body.offsetWidth)
  }
  const observer = new ResizeObserver(fit)
  fit()
  observer.observe(surface, { box: "border-box" })
  window.addEventListener("scroll", place, true)
  window.addEventListener("resize", fit)
  return () => {
    observer.disconnect()
    window.removeEventListener("scroll", place, true)
    window.removeEventListener("resize", fit)
  }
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
