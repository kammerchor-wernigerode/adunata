import { SkeletonLine } from '@/components/SkeletonLine'
import { Skeleton } from '@/components/ui/skeleton'

export function GatheringLinesSkeleton({ titleText }: { titleText: string }) {
  return (
    <>
      <SkeletonLine data-part="place" className="font-heading font-medium italic" bar="w-44" />
      <SkeletonLine data-part="title" className={titleText} bar="w-60" />
      <Skeleton data-part="days" className="mt-3 h-17.5 rounded-lg" />
    </>
  )
}
