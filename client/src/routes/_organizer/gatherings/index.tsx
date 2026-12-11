import { createFileRoute, Link } from '@tanstack/react-router'
import { getListGatheringsQueryOptions, useListGatherings } from '@/api/generated/api'
import { LoadFailed } from '@/components/LoadFailed'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useArrivalNotice } from '@/hooks/useArrivalNotice'
import { useTranslate } from '@/l10n/translate'
import { dataOf, failedToLoad } from '@/lib/dataOf'
import { GatheringList } from './-components/GatheringList'
import { GatheringSection } from './-components/GatheringSection'
import { PastYears } from './-components/PastYears'

export const Route = createFileRoute('/_organizer/gatherings/')({
  loader: ({ context: { queryClient } }) => queryClient.prefetchQuery(getListGatheringsQueryOptions()),
  component: GatheringListPage,
})

function GatheringListPage() {
  const translate = useTranslate()
  const deleted = useArrivalNotice('deleted')
  const gatherings = useListGatherings()
  const failed = failedToLoad(gatherings)
  const list = failed ? undefined : dataOf(gatherings.data)

  return (
    <>
      <PageTitle
        title={translate('gatherings-title')}
        action={
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <Link to="/projects/new">{translate('projects-create')}</Link>
            </Button>
            <Button asChild>
              <Link to="/gatherings/new">{translate('gatherings-create')}</Link>
            </Button>
          </div>
        }
      />
      {deleted && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus>
          {translate('project-deleted', { name: deleted })}
        </Alert>
      )}
      {failed && <LoadFailed retry={gatherings.refetch} />}
      {list && (
        <>
          <GatheringSection title={translate('gatherings-upcoming')} gatherings={list.upcoming}>
            <Section padded={false} className="overflow-hidden">
              <GatheringList gatherings={list.upcoming} />
            </Section>
          </GatheringSection>
          <GatheringSection title={translate('gatherings-past')} gatherings={list.past}>
            <PastYears gatherings={list.past} />
          </GatheringSection>
        </>
      )}
    </>
  )
}
