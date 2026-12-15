import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A block framed in the text colour for what explains a consequence and is no alert, such as the preview of the projects of a gathering or the notice after arriving through an old link. */
export function Frame({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex min-w-0 flex-col gap-2 rounded-lg border border-foreground px-3 py-2.5 wrap-anywhere', className)} {...props} />
}
