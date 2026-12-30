import * as React from "react"
import { cn } from "cn"
import { Checkbox as CheckboxPrimitive } from "radix-ui"
import { CheckIcon, MinusIcon } from "lucide-react"

function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer relative flex size-5 shrink-0 items-center justify-center rounded-[4px] border border-input bg-card transition-colors after:absolute after:-inset-x-3 after:-inset-y-2 disabled:cursor-not-allowed disabled:not-aria-invalid:border-border disabled:bg-border disabled:text-foreground forced-colors:disabled:border-[GrayText] forced-colors:disabled:text-[GrayText] aria-invalid:border-2 aria-invalid:border-destructive data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground data-checked:aria-invalid:border-destructive disabled:data-checked:not-aria-invalid:border-border disabled:data-checked:bg-border disabled:data-checked:text-foreground data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground data-[state=indeterminate]:aria-invalid:border-destructive disabled:data-[state=indeterminate]:not-aria-invalid:border-border disabled:data-[state=indeterminate]:bg-border disabled:data-[state=indeterminate]:text-foreground forced-colors:disabled:data-[state=indeterminate]:not-aria-invalid:border-[GrayText] forced-colors:disabled:data-[state=indeterminate]:text-[GrayText]",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="group/indicator grid place-content-center text-current transition-none [&>svg]:size-4"
      >
        <MinusIcon className="hidden group-data-[state=indeterminate]/indicator:block" />
        <CheckIcon className="group-data-[state=indeterminate]/indicator:hidden" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
