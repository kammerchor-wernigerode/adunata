import { PageSkeleton } from '@/components/PageSkeleton'
import { Section } from '@/components/Section'
import { SkeletonLine } from '@/components/SkeletonLine'
import { AnswersSkeleton } from '@/participation/AnswersSkeleton'
import { GatheringLinesSkeleton } from '@/participation/GatheringLinesSkeleton'
import { cardTitleText, pageTitleText } from '@/participation/headingText'

export function ResponseSkeleton() {
  return (
    <PageSkeleton keepsFocus>
      <Section>
        <GatheringLinesSkeleton titleText={pageTitleText} />
      </Section>
      <Section>
        <SkeletonLine data-part="question" className={cardTitleText} bar="w-48" />
        <AnswersSkeleton />
      </Section>
    </PageSkeleton>
  )
}
