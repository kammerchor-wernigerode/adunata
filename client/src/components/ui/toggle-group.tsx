import { CheckIcon } from 'lucide-react'
import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui'
import type * as React from 'react'
import { chipClassName } from '@/components/ui/radio-group-chip'
import { cn } from '@/lib/utils'

/** Chips that switch on and off on their own. Each reports whether it is pressed. */
function ToggleGroup({ className, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Root>) {
  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      className={cn('flex flex-wrap gap-1.5', className)}
      {...props}
    />
  )
}

/** A chip with a check mark that a screen reader skips while it is pressed. */
function ToggleGroupItem({ className, children, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item data-slot="toggle-group-item" className={cn(chipClassName, 'group/chip', className)} {...props}>
      <CheckIcon aria-hidden="true" strokeWidth={3} className="hidden size-3.5 group-data-[state=on]/chip:block" />
      {children}
    </ToggleGroupPrimitive.Item>
  )
}

export { ToggleGroup, ToggleGroupItem }
