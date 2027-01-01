import { createFileRoute } from '@tanstack/react-router'
import { useId, useState } from 'react'
import {
  getGetGatheringCountsQueryOptions,
  getListGatheringsQueryOptions,
  getListProjectsQueryOptions,
  getReadSettingsQueryOptions,
  useGetGathering,
  useGetGatheringCounts,
  useListProjects,
} from '@/api/generated/api'
import { destinationSteps, gatheringStep } from '@/app/steps'
import { Area } from '@/components/Area'
import { LastState } from '@/components/LastState'
import { PageTitle } from '@/components/PageTitle'
import { RecordGone } from '@/components/RecordGone'
import { settingsUntilFailure, useInstanceTimeZone } from '@/hooks/useInstanceTimeZone'
import { useLast } from '@/hooks/useLast'
import { useOnceSettled } from '@/hooks/useOnceSettled'
import { useTranslate } from '@/l10n/translate'
import { hasTimes } from '@/lib/dayOrTime'
import { loadPage } from '@/lib/loadPage'
import { reportMissing } from '@/lib/missingRecords'
import { answeredData, dataUnlessGone, isGone } from '@/lib/source'
import { invitationCount } from '@/participation/invitationCount'
import { GatheringForm } from '../../-components/GatheringForm'
import { GatheringFormSkeleton } from '../../-components/GatheringFormSkeleton'
import { type GatheringLoad, loadGathering } from '../../-components/loadGathering'
import { EditGatheringSkeleton } from './-components/EditGatheringSkeleton'

type Origin = { from?: 'list'; project?: number }

export const Route = createFileRoute('/_organizer/gatherings/$gatheringId/edit/')({
  staticData: { steps: [destinationSteps.gatherings, gatheringStep, { to: '/gatherings/$gatheringId/edit', text: 'breadcrumbs-edit' }] },
  validateSearch: (search: Record<string, unknown>): Origin => {
    const project = Number(search.project)
    if (Number.isSafeInteger(project) && project > 0) return { from: undefined, project }
    return { from: search.from === 'list' ? 'list' : undefined, project: undefined }
  },
  loader: (load) => loadEditPage(load),
  remountDeps: ({ params }) => params,
  pendingComponent: EditGatheringSkeleton,
  component: EditGatheringPage,
})

function loadEditPage(load: GatheringLoad) {
  const { queryClient } = load.context
  const critical = Promise.all([loadGathering(load), loadCounts(load)])
  const projects = queryClient.prefetchQuery(getListProjectsQueryOptions())
  const gatherings = queryClient.prefetchQuery(getListGatheringsQueryOptions())
  const settings = queryClient.prefetchQuery(getReadSettingsQueryOptions({ query: settingsUntilFailure }))
  return loadPage({
    critical,
    secondary: [projects, gatherings, settings],
    waitsFor: ([gathering]) => (gathering && hasTimes(gathering) ? [projects, settings] : [projects]),
  })
}

async function loadCounts(load: GatheringLoad) {
  const counts = await load.context.queryClient.query(getGetGatheringCountsQueryOptions(Number(load.params.gatheringId)))
  if (counts.status === 404) reportMissing('gathering', load)
  else answeredData(counts)
}

function EditGatheringPage() {
  const titleId = useId()
  const translate = useTranslate()
  const { gatheringId } = Route.useParams()
  const { from, project } = Route.useSearch()
  const gathering = useGetGathering(Number(gatheringId))
  const counts = useGetGatheringCounts(Number(gatheringId))
  const projects = useListProjects()
  const [checking, setChecking] = useState(false)
  const data = useLast(dataUnlessGone(gathering))
  const lastCounts = useLast(dataUnlessGone(counts))
  const instance = useInstanceTimeZone(data !== undefined && hasTimes(data))
  const ready = useOnceSettled(projects.isFetching || (data !== undefined && hasTimes(data) && instance.query.isFetching))
  if (!data || !lastCounts) return null
  const title = translate('gathering-edit-title', { title: data.title })
  return (
    <>
      <RecordGone record="gathering" gone={isGone(gathering) || isGone(counts)} />
      <LastState queries={[gathering, counts, projects]} />
      <div data-part="page-title" hidden={checking}>
        <PageTitle id={titleId} title={title} />
      </div>
      <Area name={title} source={ready ? 'loaded' : 'loading'} skeleton={<GatheringFormSkeleton />} retry={projects.refetch} headingId={titleId} followsPageSkeleton>
        <GatheringForm gathering={data} invited={invitationCount(lastCounts)} project={project} fromList={from === 'list'} onStepChange={setChecking} />
      </Area>
    </>
  )
}
