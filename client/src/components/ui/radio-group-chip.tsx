"use client"

import * as React from "react"
import { cn } from "cn"
import { CheckIcon } from "lucide-react"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"

/** The look of a chip, shared by chips of a radio group and of a toggle group. */
const chipClassName =
  "inline-flex min-h-10 items-center gap-1.5 rounded-full border border-input bg-card px-3 py-1.5 text-sm text-foreground hover:bg-accent data-checked:border-primary data-checked:bg-selected data-[state=on]:border-primary data-[state=on]:bg-selected forced-colors:data-checked:border-3 forced-colors:data-checked:border-[Highlight] forced-colors:data-[state=on]:border-3 forced-colors:data-[state=on]:border-[Highlight]"

/** A chip of which exactly one in its group is chosen. A chosen chip shows the selected surface, an edge in the primary colour and a check mark that a screen reader skips. */
function RadioGroupChip({
  className,
  children,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-chip"
      className={cn(chipClassName, "group/chip", className)}
      {...props}
    >
      <CheckIcon aria-hidden="true" strokeWidth={3} className="hidden size-3.5 group-data-checked/chip:block" />
      {children}
    </RadioGroupPrimitive.Item>
  )
}

const chipOnPage = "bg-background"

const wrappingChip = "max-w-full rounded-4xl text-left wrap-anywhere"

export { RadioGroupChip, chipClassName, chipOnPage, wrappingChip }
