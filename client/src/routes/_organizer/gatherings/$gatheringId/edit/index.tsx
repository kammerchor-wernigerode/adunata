import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { getListProjectsQueryOptions, useGetGathering } from '@/api/generated/api'
import { destinationSteps, gatheringStep } from '@/app/steps'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { loadedData } from '@/lib/source'
import { GatheringForm } from '../../-components/GatheringForm'
import { loadGathering } from '../../-components/loadGathering'

export const Route = createFileRoute('/_organizer/gatherings/$gatheringId/edit/')({
  staticData: { steps: [destinationSteps.gatherings, gatheringStep, { to: '/gatherings/$gatheringId/edit', text: 'breadcrumbs-edit' }] },
  loader: ({ context: { queryClient }, params: { gatheringId } }) => Promise.all([loadGathering(queryClient, gatheringId), queryClient.prefetchQuery(getListProjectsQueryOptions())]),
  remountDeps: ({ params }) => params,
  component: EditGatheringPage,
})

function EditGatheringPage() {
  const translate = useTranslate()
  const { gatheringId } = Route.useParams()
  const gathering = useGetGathering(Number(gatheringId))
  const [checking, setChecking] = useState(false)
  const data = loadedData(gathering)
  if (!data) return null
  return (
    <>
      <div hidden={checking}>
        <PageTitle title={translate('gathering-edit-title', { title: data.title })} />
      </div>
      <GatheringForm gathering={data} onStepChange={setChecking} />
    </>
  )
}
