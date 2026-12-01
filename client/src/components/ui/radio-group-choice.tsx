"use client"

import * as React from "react"
import { cn } from "cn"
import { CheckIcon } from "lucide-react"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"

/** An option of a choice group: a button with an optional sign above its label and an optional second line. A chosen option shows the selected surface, an edge and a bar at its bottom in the primary colour and a check mark, unless it carries a sign. */
function RadioGroupChoice({
  className,
  sign,
  detail,
  children,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item> & { sign?: React.ReactNode; detail?: React.ReactNode }) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-choice"
      className={cn(
        "group/choice relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg border border-input bg-card px-2 py-3 text-center font-medium wrap-anywhere text-foreground hover:bg-accent disabled:text-muted-foreground aria-invalid:border-2 aria-invalid:border-destructive data-checked:border-primary data-checked:bg-selected data-checked:after:absolute data-checked:after:inset-x-0 data-checked:after:bottom-0 data-checked:after:h-0.75 data-checked:after:bg-primary forced-colors:data-checked:border-3 forced-colors:data-checked:border-[Highlight]",
        className
      )}
      {...props}
    >
      {sign}
      {!sign && (
        <CheckIcon aria-hidden="true" strokeWidth={3} className="absolute top-1 right-1.5 hidden size-3.5 group-data-checked/choice:block" />
      )}
      {children}
      {detail && <span className="text-sm font-normal text-muted-foreground">{detail}</span>}
    </RadioGroupPrimitive.Item>
  )
}

export { RadioGroupChoice }
