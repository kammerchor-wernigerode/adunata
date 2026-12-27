import type { GatheringList as List } from '@/api/generated/model'
import { GatheringList } from '@/participation/GatheringList'
import { Section } from '@/components/Section'
import { useLocale, useTranslate } from '@/l10n/translate'
import { GatheringSection } from './GatheringSection'
import { PastYears } from './PastYears'
import { pastProjectYearsKey, useYearChoices, withoutProjectYearsKey } from './pastYearsStorage'
import { ProjectGroup } from './ProjectGroup'
import { projectSections } from './projectGroups'
import { YearBox } from './YearBox'

/** The gathering list by project: current projects, gatherings without a project and past projects in years. */
export function ByProject({ list }: { list: List }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const { isOpen, choose } = useYearChoices(pastProjectYearsKey)
  const { current, upcomingWithoutProject, pastWithoutProject, pastProjects } = projectSections(list, locale)

  return (
    <>
      <GatheringSection title={translate('gatherings-current-projects')} empty={current.length === 0}>
        {current.map((group) => (
          <ProjectGroup key={group.project.id} group={group} inYear={false} />
        ))}
      </GatheringSection>
      <GatheringSection title={translate('gatherings-without-project')} empty={upcomingWithoutProject.length === 0 && pastWithoutProject.length === 0}>
        {upcomingWithoutProject.length > 0 ? (
          <Section padded={false} className="overflow-hidden">
            <GatheringList gatherings={upcomingWithoutProject} />
          </Section>
        ) : (
          <p className="text-muted-foreground">{translate('gatherings-none')}</p>
        )}
        {pastWithoutProject.length > 0 && (
          <>
            <h3 className="mt-2 font-sans font-semibold">{translate('gatherings-past')}</h3>
            <PastYears gatherings={pastWithoutProject} heading="h4" storageKey={withoutProjectYearsKey} />
          </>
        )}
      </GatheringSection>
      <GatheringSection title={translate('gatherings-past-projects')} empty={pastProjects.length === 0}>
        <div className="flex flex-col gap-4 @max-columns/page:gap-2">
          {pastProjects.map(({ year, groups }, index) => (
            <YearBox
              key={year}
              year={year}
              count={translate('gatherings-projects-count', { count: groups.length })}
              heading="h3"
              open={isOpen(year, index)}
              onOpenChange={(open) => choose(year, open)}
            >
              <div className="flex flex-col divide-y divide-border">
                {groups.map((group) => (
                  <ProjectGroup key={group.project.id} group={group} inYear />
                ))}
              </div>
            </YearBox>
          ))}
        </div>
      </GatheringSection>
    </>
  )
}
