import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { useState } from 'react'
import { getListProjectsQueryOptions, useGetGathering } from '@/api/generated/api'
import { destinationSteps, gatheringStep } from '@/app/steps'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { loadedData } from '@/lib/source'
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
  loader: ({ context: { queryClient }, params: { gatheringId } }) => Promise.all([loadGathering(queryClient, gatheringId), queryClient.prefetchQuery(getListProjectsQueryOptions())]),
  remountDeps: ({ params }) => params,
  component: EditGatheringPage,
})

function viewOf({ from, project }: Origin) {
  if (project !== undefined) return linkOptions({ to: '/projects/$projectId', params: { projectId: String(project) } })
  return from && linkOptions({ to: '/gatherings' })
}

function EditGatheringPage() {
  const translate = useTranslate()
  const { gatheringId } = Route.useParams()
  const openedFrom = viewOf(Route.useSearch())
  const gathering = useGetGathering(Number(gatheringId))
  const [checking, setChecking] = useState(false)
  const data = loadedData(gathering)
  if (!data) return null
  return (
    <>
      <div hidden={checking}>
        <PageTitle title={translate('gathering-edit-title', { title: data.title })} />
      </div>
      <GatheringForm gathering={data} openedFrom={openedFrom} onStepChange={setChecking} />
    </>
  )
}
