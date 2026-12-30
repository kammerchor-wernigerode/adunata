import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { getGetGatheringCountsQueryOptions, getListProjectsQueryOptions, useGetGathering, useGetGatheringCounts, useListProjects } from '@/api/generated/api'
import { destinationSteps, gatheringStep } from '@/app/steps'
import { LastState } from '@/components/LastState'
import { PageTitle } from '@/components/PageTitle'
import { RecordGone } from '@/components/RecordGone'
import { useLast } from '@/hooks/useLast'
import { useTranslate } from '@/l10n/translate'
import { reportMissing } from '@/lib/missingRecords'
import { answeredData, dataUnlessGone, isGone } from '@/lib/source'
import { invitationCount } from '@/participation/invitationCount'
import { GatheringForm } from '../../-components/GatheringForm'
import { loadGathering } from '../../-components/loadGathering'

type Origin = { from?: 'list'; project?: number }

export const Route = createFileRoute('/_organizer/gatherings/$gatheringId/edit/')({
  staticData: { steps: [destinationSteps.gatherings, gatheringStep, { to: '/gatherings/$gatheringId/edit', text: 'breadcrumbs-edit' }] },
  validateSearch: (search: Record<string, unknown>): Origin => {
    const project = Number(search.project)
    if (Number.isSafeInteger(project) && project > 0) return { from: undefined, project }
    return { from: search.from === 'list' ? 'list' : undefined, project: undefined }
  },
  loader: async (load) => {
    const { queryClient } = load.context
    const [projects, counts] = await Promise.all([
      queryClient.query(getListProjectsQueryOptions()),
      queryClient.query(getGetGatheringCountsQueryOptions(Number(load.params.gatheringId))),
      loadGathering(load),
    ])
    answeredData(projects)
    if (counts.status === 404) reportMissing('gathering', load)
    else answeredData(counts)
  },
  remountDeps: ({ params, search }) => ({ ...params, ...search }),
  component: EditGatheringPage,
})

function EditGatheringPage() {
  const translate = useTranslate()
  const { gatheringId } = Route.useParams()
  const { from, project } = Route.useSearch()
  const gathering = useGetGathering(Number(gatheringId))
  const counts = useGetGatheringCounts(Number(gatheringId))
  const projects = useListProjects()
  const [checking, setChecking] = useState(false)
  const data = useLast(dataUnlessGone(gathering))
  const lastCounts = useLast(dataUnlessGone(counts))
  if (!data || !lastCounts) return null
  return (
    <>
      <RecordGone record="gathering" gone={isGone(gathering) || isGone(counts)} />
      <LastState queries={[gathering, counts, projects]} />
      <div hidden={checking}>
        <PageTitle title={translate('gathering-edit-title', { title: data.title })} />
      </div>
      <GatheringForm gathering={data} invited={invitationCount(lastCounts)} project={project} fromList={from === 'list'} onStepChange={setChecking} />
    </>
  )
}
