import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { getListProjectsQueryOptions, useGetGathering } from '@/api/generated/api'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'
import { GatheringForm } from '../../-components/GatheringForm'

export const Route = createFileRoute('/_organizer/gatherings/$gatheringId/edit/')({
  loader: ({ context: { queryClient } }) => queryClient.prefetchQuery(getListProjectsQueryOptions()),
  staticData: { width: 'reading' },
  remountDeps: ({ params }) => params,
  component: EditGatheringPage,
})

function EditGatheringPage() {
  const translate = useTranslate()
  const { gatheringId } = Route.useParams()
  const gathering = useGetGathering(Number(gatheringId))
  const [checking, setChecking] = useState(false)
  const data = dataOf(gathering.data)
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
