import { PageSkeleton } from '@/components/PageSkeleton'
import { SkeletonLine } from '@/components/SkeletonLine'
import { GatheringFormSkeleton } from '../../../-components/GatheringFormSkeleton'

export function EditGatheringSkeleton() {
  return (
    <PageSkeleton>
      <SkeletonLine data-part="page-title" className="font-heading text-[1.625rem] leading-tight font-(--font-weight-title)" bar="w-60" />
      <GatheringFormSkeleton />
    </PageSkeleton>
  )
}
