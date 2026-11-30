"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { CheckIcon } from "lucide-react"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"

const radioGroupVariants = cva("w-full", {
  variants: {
    variant: {
      default: "grid gap-2",
      choice: "grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-2",
      chip: "flex flex-wrap gap-1.5",
    },
  },
  defaultVariants: { variant: "default" },
})

/** The look of a chip, shared by chips of a radio group and of a toggle group. */
const chipClassName =
  "inline-flex min-h-10 items-center gap-1.5 rounded-full border border-input bg-card px-3 py-1.5 text-sm text-foreground hover:bg-accent data-checked:border-primary data-checked:bg-selected data-[state=on]:border-primary data-[state=on]:bg-selected forced-colors:data-checked:border-3 forced-colors:data-checked:border-[Highlight] forced-colors:data-[state=on]:border-3 forced-colors:data-[state=on]:border-[Highlight]"

/** Options of one question. The variant `choice` shows them as buttons of equal width that wrap before a label is cut off, the variant `chip` as fully rounded chips. */
function RadioGroup({
  className,
  variant,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root> & VariantProps<typeof radioGroupVariants>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn(radioGroupVariants({ variant }), className)}
      {...props}
    />
  )
}

function RadioGroupItem({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "group/radio-group-item peer relative flex aspect-square size-5 shrink-0 rounded-full border border-input bg-card after:absolute after:-inset-x-3 after:-inset-y-2 disabled:cursor-not-allowed disabled:bg-background aria-invalid:border-2 aria-invalid:border-destructive aria-invalid:aria-checked:border-primary data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground",
        className
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator
        data-slot="radio-group-indicator"
        className="flex size-5 items-center justify-center"
      >
        <span className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-foreground" />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  )
}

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

export { RadioGroup, RadioGroupItem, RadioGroupChoice, RadioGroupChip, chipClassName }
