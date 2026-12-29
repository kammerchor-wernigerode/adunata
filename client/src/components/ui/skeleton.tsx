import { cn } from "cn"

function pulseInStep(element: HTMLElement | null) {
  element?.getAnimations().forEach((animation) => {
    animation.startTime = 0
  })
}

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      ref={pulseInStep}
      onAnimationStart={(event) => pulseInStep(event.currentTarget)}
      data-slot="skeleton"
      className={cn("max-w-full animate-skeleton rounded-md bg-skeleton forced-color-adjust-none forced-colors:bg-[GrayText]", className)}
      {...props}
    />
  )
}

export { Skeleton }
