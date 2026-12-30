import { PageSkeleton } from '@/components/PageSkeleton'
import { SkeletonLine } from '@/components/SkeletonLine'
import { Skeleton } from '@/components/ui/skeleton'
import { OverviewSkeleton } from './OverviewSkeleton'

export function GatheringSkeleton() {
  return (
    <PageSkeleton>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex justify-between gap-4">
          <SkeletonLine className="h-11 text-sm" bar="w-32" />
          <SkeletonLine className="h-11 text-sm" bar="w-32" />
        </div>
        <SkeletonLine className="font-heading" bar="w-52" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <SkeletonLine className="font-heading text-[1.625rem] leading-tight" bar="w-60" />
          <Skeleton className="h-11 w-42 rounded-lg" />
        </div>
        <Skeleton className="h-17.5 rounded-lg" />
        <SkeletonLine bar="w-68" />
        <SkeletonLine bar="w-80" />
      </div>
      <OverviewSkeleton remindable />
    </PageSkeleton>
  )
}
