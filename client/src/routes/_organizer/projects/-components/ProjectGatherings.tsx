import { Link } from '@tanstack/react-router'
import { useListProjectGatherings } from '@/api/generated/api'
import { Area } from '@/components/Area'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useTranslate } from '@/l10n/translate'
import { isAreaOutOfDate, loadedData } from '@/lib/source'
import { GatheringList } from '@/participation/GatheringList'
import { MoreGatherings } from './MoreGatherings'

/** Upcoming gatherings up to this number stand open. Above it only the first three do. */
const openUpcoming = 4

/** The section "Gatherings" of the page of a project with the way to create one in it. */
export function ProjectGatherings({ projectId, warnedAbove }: { projectId: number; warnedAbove: boolean }) {
  const failedToLoad = useFailedToLoad()
  const translate = useTranslate()
  const query = useListProjectGatherings(projectId)
  const failed = failedToLoad(query)
  const gatherings = failed ? undefined : loadedData(query)
  const empty = gatherings !== undefined && gatherings.upcoming.length === 0 && gatherings.pastAndCancelled.length === 0
  const shown = gatherings && gatherings.upcoming.length > openUpcoming ? openUpcoming - 1 : openUpcoming
  const open = gatherings?.upcoming.slice(0, shown) ?? []
  const more = gatherings?.upcoming.slice(shown) ?? []

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h2 id="project-gatherings-heading" tabIndex={-1}>
          {translate('project-gatherings')}
        </h2>
        <Button asChild variant={empty ? 'default' : 'outline'} className="h-auto min-h-11 py-2 whitespace-normal">
          <Link to="/gatherings/new" search={{ project: projectId }}>
            {translate('gatherings-create')}
          </Link>
        </Button>
      </div>
      <Area
        name={translate('project-gatherings')}
        source={failed ? 'failed' : 'loaded'}
        skeleton={null}
        retry={query.refetch}
        headingId="project-gatherings-heading"
        outOfDate={!warnedAbove && isAreaOutOfDate([query])}
      >
        {(lastState) => lastState}
      </Area>
      {empty && <p className="max-w-reading text-muted-foreground">{translate('project-gatherings-none')}</p>}
      {open.length > 0 && (
        <>
          <h3 className="font-sans font-semibold">{translate('gatherings-upcoming')}</h3>
          <Section padded={false} className="overflow-hidden">
            <GatheringList gatherings={open} projectId={projectId} />
          </Section>
          {more.length > 0 && <MoreGatherings heading="h4" label={translate('project-more-upcoming', { count: more.length })} gatherings={more} projectId={projectId} />}
        </>
      )}
      {gatherings && gatherings.pastAndCancelled.length > 0 && (
        <MoreGatherings heading="h3" label={translate('project-past-and-cancelled', { count: gatherings.pastAndCancelled.length })} gatherings={gatherings.pastAndCancelled} projectId={projectId} />
      )}
    </section>
  )
}
