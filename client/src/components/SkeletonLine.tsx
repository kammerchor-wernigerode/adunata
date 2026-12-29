import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export function SkeletonLine({ bar, className }: { bar: string; className?: string }) {
  return (
    <div className={cn('flex h-lh min-w-0 items-center', className)}>
      <Skeleton className={cn('h-[0.7em] rounded-sm', bar)} />
    </div>
  )
}
