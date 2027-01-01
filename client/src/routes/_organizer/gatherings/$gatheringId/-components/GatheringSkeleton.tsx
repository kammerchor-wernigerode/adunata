import { useParams } from '@tanstack/react-router'
import { DayStrip } from '@/components/DayStrip'
import { PageSkeleton } from '@/components/PageSkeleton'
import { SkeletonLine } from '@/components/SkeletonLine'
import { SkeletonWords } from '@/components/SkeletonWords'
import { Skeleton } from '@/components/ui/skeleton'
import { placesWithMonth } from '@/l10n/places'
import { useLocale, useTranslate } from '@/l10n/translate'
import { dayOf } from '@/lib/dayOrTime'
import { HeadLines } from './HeadLines'
import { offersEdit } from './optionalLines'
import { OverviewSkeleton } from './OverviewSkeleton'
import { useListedGathering } from './useListedGathering'

const placeText = 'font-heading font-medium italic'
const titleText = 'font-heading text-[1.625rem] leading-tight font-(--font-weight-title)'
const mostLinesOfName = 10

export function GatheringSkeleton() {
  const translate = useTranslate()
  const { locale } = useLocale()
  const gatheringId = Number(useParams({ from: '/_organizer/gatherings/$gatheringId/', select: ({ gatheringId: id }) => id }))
  const gathering = useListedGathering(gatheringId)?.gathering
  return (
    <PageSkeleton>
      <div className="flex min-w-0 flex-col gap-3">
        <div data-part="neighbours" className="flex justify-between gap-4">
          <SkeletonLine className="h-11 text-sm" bar="w-32" />
          <SkeletonLine className="h-11 text-sm" bar="w-32" />
        </div>
        {gathering ? (
          <>
            <SkeletonWords data-part="place" mostLines={mostLinesOfName} className={placeText}>
              {placesWithMonth(gathering, dayOf(gathering.start), locale, translate)}
            </SkeletonWords>
            <div data-part="title" className="flex flex-wrap items-start justify-between gap-4">
              <SkeletonWords mostLines={mostLinesOfName} className={`min-w-0 break-words ${titleText}`}>{gathering.title}</SkeletonWords>
              {offersEdit(gathering) && (
                <Skeleton data-part="edit" className="flex h-11 items-center rounded-lg border border-transparent px-4 font-medium whitespace-nowrap">
                  <span className="invisible">{translate('gathering-edit')}</span>
                </Skeleton>
              )}
            </div>
            <Skeleton data-part="days" className="rounded-lg">
              <div className="invisible">
                <DayStrip firstDay={dayOf(gathering.start)} lastDay={dayOf(gathering.end)} cancelled={gathering.cancelled} />
              </div>
            </Skeleton>
            <HeadLines gathering={gathering} asSkeleton />
          </>
        ) : (
          <>
            <SkeletonLine data-part="place" className={placeText} bar="w-52" />
            <SkeletonLine data-part="title" className={titleText} bar="w-60" />
            <Skeleton data-part="days" className="h-17.5 rounded-lg" />
          </>
        )}
      </div>
      <OverviewSkeleton gatheringId={gatheringId} />
    </PageSkeleton>
  )
}
