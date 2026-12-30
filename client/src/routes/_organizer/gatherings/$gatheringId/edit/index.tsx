import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { getListProjectsQueryOptions, useGetGathering } from '@/api/generated/api'
import { destinationSteps, gatheringStep } from '@/app/steps'
import { PageTitle } from '@/components/PageTitle'
import { RecordGone } from '@/components/RecordGone'
import { useLast } from '@/hooks/useLast'
import { useTranslate } from '@/l10n/translate'
import { dataUnlessGone, isGone } from '@/lib/source'
import { GatheringForm } from '../../-components/GatheringForm'
import { loadGathering } from '../../-components/loadGathering'

export const Route = createFileRoute('/_organizer/gatherings/$gatheringId/edit/')({
  staticData: { steps: [destinationSteps.gatherings, gatheringStep, { to: '/gatherings/$gatheringId/edit', text: 'breadcrumbs-edit' }] },
  loader: (load) => Promise.all([loadGathering(load), load.context.queryClient.prefetchQuery(getListProjectsQueryOptions())]),
  remountDeps: ({ params }) => params,
  component: EditGatheringPage,
})

function EditGatheringPage() {
  const translate = useTranslate()
  const { gatheringId } = Route.useParams()
  const gathering = useGetGathering(Number(gatheringId))
  const [checking, setChecking] = useState(false)
  const data = useLast(dataUnlessGone(gathering))
  if (!data) return null
  return (
    <>
      <RecordGone record="gathering" gone={isGone(gathering)} />
      <div hidden={checking}>
        <PageTitle title={translate('gathering-edit-title', { title: data.title })} />
      </div>
      <GatheringForm gathering={data} onStepChange={setChecking} />
    </>
  )
}
