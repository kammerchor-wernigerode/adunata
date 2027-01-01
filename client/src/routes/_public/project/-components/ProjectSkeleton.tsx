import { PageSkeleton } from '@/components/PageSkeleton'
import { Section } from '@/components/Section'
import { SkeletonLine } from '@/components/SkeletonLine'
import { AnswersSkeleton } from '@/participation/AnswersSkeleton'
import { GatheringLinesSkeleton } from '@/participation/GatheringLinesSkeleton'
import { cardTitleText, pageTitleText } from '@/participation/headingText'

const gatherings = ['first', 'second']

export function ProjectSkeleton() {
  return (
    <PageSkeleton keepsFocus>
      <Section>
        <div data-part="title">
          <SkeletonLine className={pageTitleText} bar="w-44" />
          <SkeletonLine data-part="subtitle" bar="w-64" />
        </div>
      </Section>
      {gatherings.map((gathering) => (
        <Section key={gathering}>
          <GatheringLinesSkeleton titleText={cardTitleText} />
          <div className="mt-4">
            <AnswersSkeleton inCard />
          </div>
        </Section>
      ))}
    </PageSkeleton>
  )
}
