import { Link } from '@tanstack/react-router'
import { useListSections, useListShortlist } from '@/api/generated/api'
import { Area } from '@/components/Area'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useTranslate } from '@/l10n/translate'
import { isAreaOutOfDate, loadedData } from '@/lib/source'
import { MembersBySection } from './MembersBySection'
import { ShortlistNames } from './ShortlistNames'

export function ProjectShortlist({ projectId, warnedAbove }: { projectId: number; warnedAbove: boolean }) {
  const failedToLoad = useFailedToLoad()
  const translate = useTranslate()
  const shortlist = useListShortlist(projectId)
  const sections = useListSections()
  const failed = failedToLoad(shortlist)
  const members = failed ? undefined : loadedData(shortlist)
  const sectionList = failedToLoad(sections) ? [] : loadedData(sections)

  return (
    <section aria-labelledby="shortlist-heading" className="flex flex-col gap-4">
      <h2 id="shortlist-heading" tabIndex={-1}>
        {members ? translate('shortlist-title', { count: members.length }) : translate('shortlist-heading')}
      </h2>
      <Button asChild className="h-auto min-h-11 max-w-full self-start py-2 whitespace-normal">
        <Link to="/projects/$projectId/shortlist" params={{ projectId: String(projectId) }}>
          {translate('shortlist-page-title')}
        </Link>
      </Button>
      <Area
        name={translate('shortlist-heading')}
        source={failed ? 'failed' : 'loaded'}
        skeleton={null}
        retry={shortlist.refetch}
        headingId="shortlist-heading"
        outOfDate={!warnedAbove && isAreaOutOfDate([shortlist])}
      >
        {(lastState) => lastState}
      </Area>
      {members?.length === 0 && <p className="max-w-reading text-muted-foreground">{translate('shortlist-empty')}</p>}
      {members && members.length > 0 && sectionList && (
        <Section className="flex flex-col gap-4">
          <p className="font-semibold">{translate('shortlist-not-invited')}</p>
          <MembersBySection
            members={members}
            sections={sectionList}
            foldPrefix="shortlist-"
            triggerText={(name, count) => (name === undefined ? translate('shortlist-no-section-trigger', { count }) : translate('shortlist-group-trigger', { name, count }))}
            renderNames={(shown, className) => <ShortlistNames members={shown} className={className} />}
          />
        </Section>
      )}
    </section>
  )
}
