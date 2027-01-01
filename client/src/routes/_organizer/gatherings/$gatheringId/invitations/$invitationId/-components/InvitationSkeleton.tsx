import { useParams } from '@tanstack/react-router'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageSkeleton } from '@/components/PageSkeleton'
import { Section } from '@/components/Section'
import { SkeletonLine } from '@/components/SkeletonLine'
import { SkeletonWords } from '@/components/SkeletonWords'
import { TwoGroups } from '@/components/TwoGroups'
import { Skeleton } from '@/components/ui/skeleton'
import { AnswersSkeleton } from '@/participation/AnswersSkeleton'
import { cardTitleText, pageTitleText } from '@/participation/headingText'
import { useTranslate } from '@/l10n/translate'
import { useListedGathering } from '../../../-components/useListedGathering'

export function InvitationSkeleton() {
  const translate = useTranslate()
  const gatheringId = Number(useParams({ from: '/_organizer/gatherings/$gatheringId/invitations/$invitationId/', select: ({ gatheringId: id }) => id }))
  const gathering = useListedGathering(gatheringId, { onlyCached: true })?.gathering
  const closed = gathering !== undefined && (gathering.cancelled || gathering.ended)

  return (
    <PageSkeleton>
      <div>
        <SkeletonLine data-part="page-title" className={pageTitleText} bar="w-60" />
        <SkeletonLine data-part="subtitle" bar="w-44" />
      </div>
      <NarrowColumn>
        <div data-part="status" className="-mt-2 flex items-center gap-1.5">
          <Skeleton className="size-5 shrink-0 rounded-full" />
          <SkeletonLine className="flex-1" bar="w-24" />
        </div>
        <TwoGroups
          pair="cards"
          left={
            <Section data-part="response">
              <SkeletonLine data-part="question" className={cardTitleText} bar="w-56" />
              <div className="mb-4">
                <AnswersSkeleton />
              </div>
            </Section>
          }
          right={
            !closed && (
              <Section data-part="link">
                <SkeletonWords className={`mb-2 ${cardTitleText}`}>{translate('invitation-link-title')}</SkeletonWords>
                <SkeletonLine className="mb-3 text-sm" bar="w-48" />
                <div className="flex flex-wrap gap-3">
                  <Skeleton className="h-11 w-40 rounded-lg" />
                  <Skeleton className="h-11 w-32 rounded-lg" />
                </div>
              </Section>
            )
          }
        />
      </NarrowColumn>
    </PageSkeleton>
  )
}
