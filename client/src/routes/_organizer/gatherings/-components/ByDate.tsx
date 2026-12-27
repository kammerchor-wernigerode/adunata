import type { GatheringList as List } from '@/api/generated/model'
import { GatheringList } from '@/participation/GatheringList'
import { Section } from '@/components/Section'
import { useTranslate } from '@/l10n/translate'
import { CurrentProjects } from './CurrentProjects'
import { GatheringSection } from './GatheringSection'
import { PastYears } from './PastYears'
import { pastYearsKey } from './pastYearsStorage'

/** The gathering list by date: current projects if there are any, upcoming gatherings, then past ones in years. */
export function ByDate({ list }: { list: List }) {
  const translate = useTranslate()
  const currentProjects = list.projects.filter((project) => !project.past)
  return (
    <>
      {currentProjects.length > 0 && (
        <GatheringSection title={translate('gatherings-current-projects')} empty={false}>
          <CurrentProjects projects={currentProjects} />
        </GatheringSection>
      )}
      <GatheringSection title={translate('gatherings-upcoming')} empty={list.upcoming.length === 0}>
        <Section padded={false} className="overflow-hidden">
          <GatheringList gatherings={list.upcoming} />
        </Section>
      </GatheringSection>
      <GatheringSection title={translate('gatherings-past')} empty={list.past.length === 0}>
        <PastYears gatherings={list.past} heading="h3" storageKey={pastYearsKey} />
      </GatheringSection>
    </>
  )
}
