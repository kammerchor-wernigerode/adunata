import type { Gathering } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { SkeletonLine } from '@/components/SkeletonLine'
import { SkeletonWords } from '@/components/SkeletonWords'
import { Skeleton } from '@/components/ui/skeleton'
import { useSkeletonShape } from '@/hooks/skeletonShape'
import { useCoarsePointer } from '@/hooks/useCoarsePointer'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'
import { useOverviewView } from '@/participation/overviewStore'
import { rowColumns } from './InvitationRow'
import { onOneLineWithRoom, upToWidthOfOtherLabel } from './labelWidth'
import { statuses } from './rows'
import { StaffingSkeleton } from './StaffingSkeleton'
import { takesReminders } from './takesReminders'
import { useListedGathering } from './useListedGathering'

const statusChips = ['w-20', 'w-22', 'w-26', 'w-28', 'w-30']
const sectionChips = ['w-24', 'w-20', 'w-22', 'w-26', 'w-18', 'w-28']
const bedChips = ['w-28', 'w-26']
const carChips = ['w-22', 'w-26', 'w-32']
const nameBars = ['w-32', 'w-26', 'w-36', 'w-28', 'w-34', 'w-24']
const rowsBeyondWindow = 14

export function OverviewSkeleton({ gatheringId, loaded }: { gatheringId: number; loaded?: Gathering }) {
  const translate = useTranslate()
  const coarsePointer = useCoarsePointer()
  const sections = useSkeletonShape((shape) => shape.sections)
  const { grouping } = useOverviewView(gatheringId)
  const listed = useListedGathering(gatheringId)
  const offersActions = listed !== undefined && takesReminders(loaded ?? listed.gathering) && listed.counts.pending > 0
  const filters = [
    { group: 'status', chips: statusChips },
    ...(sections > 0 ? [{ group: 'sections', chips: sectionChips }] : []),
    { group: 'beds', chips: bedChips },
    { group: 'cars', chips: carChips },
  ]
  const selects = [
    { label: 'overview-sort', otherLabel: 'overview-group-by', options: ['overview-sort-name', 'overview-sort-arrival'] },
    { label: 'overview-group-by', otherLabel: 'overview-sort', options: [...(sections > 0 ? (['overview-group-section'] as const) : []), 'overview-group-status', 'overview-group-none'] },
  ] as const
  return (
    <>
      <Section data-part="summary" className="grid gap-4 @columns/page:grid-cols-[minmax(0,1fr)_min(var(--overview-side-share),var(--container-overview-side))] @columns/page:gap-8">
        <div className="flex min-w-0 flex-col gap-3">
          <SkeletonLine className="font-heading text-lg leading-tight" bar="w-56" />
          <Skeleton className="h-2 rounded-full" />
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {statuses.map((status) => (
              <SkeletonWords key={status}>
                <b className="font-heading text-xl font-(--font-weight-title) tabular-nums">0</b> {translate(`overview-total-${status}`)}
              </SkeletonWords>
            ))}
          </div>
          {offersActions && <Skeleton data-part="actions" className="h-11 w-42 rounded-lg" />}
        </div>
        <div className="flex flex-col justify-center gap-1 border-t border-border pt-4 @columns/page:border-t-0 @columns/page:border-l @columns/page:pt-0 @columns/page:pl-8">
          <div>
            <SkeletonLine bar="w-full" />
            <SkeletonLine bar="w-2/5" />
          </div>
          <SkeletonLine bar="w-7/10" />
          <SkeletonLine bar="w-4/5" />
        </div>
      </Section>
      {sections > 0 && <StaffingSkeleton sections={sections} />}
      <div className="max-w-field">
        <Skeleton data-part="search" className="h-11 rounded-lg" />
      </div>
      <div data-part="filters" className="flex flex-col gap-2">
        {filters.map(({ group, chips }) => (
          <div key={group} className={cn('flex flex-wrap items-center gap-x-3 gap-y-1.5', group !== 'status' && '@max-columns/page:hidden')}>
            <SkeletonLine className="basis-full text-sm @columns/page:basis-18" bar="w-14" />
            <div className="flex flex-wrap gap-1.5">
              {chips.map((width) => (
                <Skeleton key={width} className={cn('h-10 rounded-4xl', width)} />
              ))}
            </div>
          </div>
        ))}
        <Skeleton className="h-11 w-40 rounded-lg @columns/page:hidden" />
      </div>
      <div data-part="sort-and-group" className="flex flex-col gap-4 @reading/page:flex-row @reading/page:flex-wrap">
        {selects.map(({ label, otherLabel, options }) => (
          <div key={label} className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div data-other-label={translate(otherLabel)} className={cn('leading-snug font-semibold', upToWidthOfOtherLabel)}>
              <SkeletonWords className={onOneLineWithRoom}>{translate(label)}</SkeletonWords>
            </div>
            <Skeleton className="grid h-11 rounded-lg border border-transparent pr-9 pl-3">
              {(coarsePointer ? options : options.slice(0, 1)).map((option) => (
                <span key={option} className="invisible col-start-1 row-start-1 truncate">
                  {translate(option)}
                </span>
              ))}
            </Skeleton>
          </div>
        ))}
      </div>
      <SkeletonLine data-part="count" className="text-sm" bar="w-28" />
      <div className="flex flex-col gap-2">
        {grouping !== 'none' && <SkeletonLine data-part="group-heading" className="mt-3 font-heading leading-tight" bar="w-28" />}
        <Section data-part="group" padded={false} className="@container/list divide-y divide-border">
          {Array.from({ length: rowsBeyondWindow }, (_, index) => (
            <div key={index} className={cn('flex flex-wrap items-start justify-between gap-x-3 gap-y-1 px-4 py-2.5 @columns/list:items-center', rowColumns)}>
              <SkeletonLine bar={nameBars[index % nameBars.length] ?? 'w-32'} />
              <SkeletonLine bar="w-20" />
              <Skeleton className="my-1 h-2 basis-full rounded-sm" />
              <SkeletonLine className="basis-full text-sm" bar="w-36" />
            </div>
          ))}
        </Section>
      </div>
    </>
  )
}
