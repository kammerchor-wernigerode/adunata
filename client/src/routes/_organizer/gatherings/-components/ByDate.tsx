import type { GatheringList as List } from '@/api/generated/model'
import { GatheringList } from '@/participation/GatheringList'
import { Section } from '@/components/Section'
import { useTranslate } from '@/l10n/translate'
import { CurrentProjects } from './CurrentProjects'
import { GatheringSection } from './GatheringSection'
import { PastYears } from './PastYears'
import { pastYears } from './pastYearsStorage'

/** The gathering list by date: current projects if there are any, upcoming gatherings, then past ones in years if there are any. */
export function ByDate({ list }: { list: List }) {
  const translate = useTranslate()
  const currentProjects = list.projects.filter((project) => !project.past)
  return (
    <>
      {currentProjects.length > 0 && (
        <GatheringSection title={translate('gatherings-current-projects')}>
          <CurrentProjects projects={currentProjects} />
        </GatheringSection>
      )}
      <GatheringSection title={translate('gatherings-upcoming')} emptyText={list.upcoming.length === 0 && translate('gatherings-no-upcoming')}>
        {list.upcoming.length > 0 && (
          <Section data-part="card" padded={false} className="overflow-hidden">
            <GatheringList gatherings={list.upcoming} />
          </Section>
        )}
      </GatheringSection>
      {list.past.length > 0 && (
        <GatheringSection title={translate('gatherings-past')}>
          <PastYears gatherings={list.past} heading="h3" store={pastYears} />
        </GatheringSection>
      )}
    </>
  )
}
