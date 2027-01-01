import { useParams } from '@tanstack/react-router'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageSkeleton } from '@/components/PageSkeleton'
import { Section } from '@/components/Section'
import { SkeletonLine } from '@/components/SkeletonLine'
import { SkeletonWords } from '@/components/SkeletonWords'
import { TwoGroups } from '@/components/TwoGroups'
import { Skeleton } from '@/components/ui/skeleton'
import { useTranslate } from '@/l10n/translate'
import { useListedGathering } from '../../../-components/useListedGathering'

const headingText = 'font-heading text-lg leading-tight font-(--font-weight-title)'
const choices = ['accepted', 'tentative', 'declined'] as const

export function InvitationSkeleton() {
  const translate = useTranslate()
  const gatheringId = Number(useParams({ from: '/_organizer/gatherings/$gatheringId/invitations/$invitationId/', select: ({ gatheringId: id }) => id }))
  const gathering = useListedGathering(gatheringId, { onlyCached: true })?.gathering
  const closed = gathering !== undefined && (gathering.cancelled || gathering.ended)

  return (
    <PageSkeleton>
      <div>
        <SkeletonLine data-part="page-title" className="font-heading text-[1.625rem] leading-tight font-(--font-weight-title)" bar="w-60" />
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
              <SkeletonLine className={headingText} bar="w-56" />
              <div className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-2">
                {choices.map((choice) => (
                  <Skeleton key={choice} className="rounded-lg border border-transparent px-2 py-3 text-center font-medium">
                    <div className="invisible pt-6.5">{translate(`response-status-${choice}`)}</div>
                  </Skeleton>
                ))}
              </div>
            </Section>
          }
          right={
            !closed && (
              <Section data-part="link">
                <SkeletonWords className={`mb-2 ${headingText}`}>{translate('invitation-link-title')}</SkeletonWords>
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
