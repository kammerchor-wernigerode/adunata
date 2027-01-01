import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useId } from 'react'
import { getListGatheringsQueryOptions, useListGatherings } from '@/api/generated/api'
import { Area } from '@/components/Area'
import { LastState } from '@/components/LastState'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyTitle } from '@/components/ui/empty'
import { rememberShape } from '@/hooks/skeletonShape'
import { useArrivalNotice } from '@/hooks/useArrivalNotice'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useGatheringSpan } from '@/hooks/useGatheringTimes'
import { useTranslate } from '@/l10n/translate'
import { loadPage } from '@/lib/loadPage'
import { availableData } from '@/lib/source'
import { ByDate } from './-components/ByDate'
import { ByProject } from './-components/ByProject'
import { GatheringListSkeleton } from './-components/GatheringListSkeleton'
import { GatheringOrder } from './-components/GatheringOrder'
import { chooseOrder, useOrder } from './-components/orderStore'

export const Route = createFileRoute('/_organizer/gatherings/')({
  loader: ({ context: { queryClient } }) => loadPage({ critical: Promise.resolve(), secondary: [queryClient.prefetchQuery(getListGatheringsQueryOptions())] }),
  component: GatheringListPage,
})

function GatheringListPage() {
  const failedToLoad = useFailedToLoad()
  const titleId = useId()
  const translate = useTranslate()
  const deleted = useArrivalNotice('deleted')
  const savedGathering = useArrivalNotice('savedGathering')
  const savedSpan = useGatheringSpan(savedGathering, 'within')
  const gatherings = useListGatherings()
  const failed = failedToLoad(gatherings)
  const list = failed ? undefined : availableData(gatherings)
  const loaded = list ? 'loaded' : 'loading'
  const order = useOrder((state) => state.order)
  const projectsExist = list && list.projects.length > 0
  const empty = list !== undefined && list.projects.length + list.upcoming.length + list.past.length === 0

  useEffect(() => {
    if (projectsExist !== undefined) rememberShape({ projects: projectsExist })
  }, [projectsExist])

  const notice = savedGathering ? translate('gathering-saved', { title: savedGathering.title, span: savedSpan }) : deleted && translate('gatherings-deleted', { name: deleted })

  const create = (
    <Button asChild>
      <Link to="/gatherings/new">{translate('gatherings-create')}</Link>
    </Button>
  )

  return (
    <>
      <LastState queries={[gatherings]} />
      <PageTitle
        id={titleId}
        title={translate('gatherings-title')}
        action={
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <Link to="/projects/new">{translate('projects-create')}</Link>
            </Button>
            {!empty && create}
          </div>
        }
      />
      {notice && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus>
          {notice}
        </Alert>
      )}
      <Area name={translate('gatherings-title')} source={failed ? 'failed' : loaded} skeleton={<GatheringListSkeleton />} retry={gatherings.refetch} headingId={titleId}>
        {projectsExist && <GatheringOrder order={order} onChange={chooseOrder} />}
        {empty && (
          <Section aria-labelledby={`${titleId}-empty`}>
            <Empty>
              <EmptyTitle id={`${titleId}-empty`}>{translate('gatherings-empty-title')}</EmptyTitle>
              <EmptyDescription>{translate('gatherings-empty-text')}</EmptyDescription>
              {create}
            </Empty>
          </Section>
        )}
        {list && !empty && (projectsExist && order === 'project' ? <ByProject list={list} /> : <ByDate list={list} />)}
      </Area>
    </>
  )
}
