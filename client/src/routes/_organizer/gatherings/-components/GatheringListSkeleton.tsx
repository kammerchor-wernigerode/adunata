import { Section } from '@/components/Section'
import { SkeletonLine } from '@/components/SkeletonLine'
import { Skeleton } from '@/components/ui/skeleton'
import { useSkeletonShape } from '@/hooks/skeletonShape'
import { useOrder } from './orderStore'

const titleBars = ['w-40', 'w-52', 'w-36', 'w-48', 'w-44']

export function GatheringListSkeleton() {
  const projects = useSkeletonShape((shape) => shape.projects)
  const order = useOrder((state) => state.order)
  return (
    <>
      {projects && (
        <div data-part="order" className="flex flex-wrap gap-1.5">
          <Skeleton className="h-10 w-28 rounded-4xl" />
          <Skeleton className="h-10 w-22 rounded-4xl" />
        </div>
      )}
      <div className="flex flex-col gap-3">
        <SkeletonLine data-part="section-heading" className="font-heading text-lg leading-tight" bar="w-44" />
        <div className="flex min-w-0 flex-col gap-2">
          {projects && order === 'project' && <SkeletonLine data-part="project" className="h-5.75 font-heading text-base" bar="w-56" />}
          <Section data-part="card" padded={false} className="divide-y divide-border overflow-hidden">
            {titleBars.map((bar) => (
              <div
                key={bar}
                className="grid grid-cols-[var(--container-row-date)_minmax(0,1fr)] items-center gap-x-4 gap-y-1 px-4 py-3 @row-with-action/page:grid-cols-[var(--container-row-date)_minmax(0,1fr)_var(--container-row-action)] @columns/page:grid-cols-[var(--container-row-date)_minmax(0,1fr)_var(--container-row-responses)_var(--container-row-action)]"
              >
                <Skeleton className="h-12.5 rounded-lg" />
                <div className="min-w-0">
                  <SkeletonLine bar={bar} />
                  <SkeletonLine className="text-sm" bar="w-32" />
                </div>
                <div className="col-[2/-1] min-w-0 text-sm @columns/page:col-[3] @columns/page:row-start-1">
                  <Skeleton className="mb-1 h-2 rounded-sm" />
                  <SkeletonLine className="@columns/page:justify-end" bar="w-44" />
                </div>
                <Skeleton className="col-start-2 size-11 justify-self-end rounded-lg @row-with-action/page:col-start-3 @row-with-action/page:row-start-1 @columns/page:col-start-4" />
              </div>
            ))}
          </Section>
        </div>
      </div>
    </>
  )
}
