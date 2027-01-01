import type { ComponentProps } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export function SkeletonLine({ bar, className, ...props }: ComponentProps<'div'> & { bar: string }) {
  return (
    <div className={cn('flex h-lh min-w-0 items-center', className)} {...props}>
      <Skeleton className={cn('h-[0.7em] rounded-sm', bar)} />
    </div>
  )
}
