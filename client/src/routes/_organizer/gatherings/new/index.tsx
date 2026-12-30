import { createFileRoute } from '@tanstack/react-router'
import { getListProjectsQueryOptions, useListProjects } from '@/api/generated/api'
import { destinationSteps } from '@/app/steps'
import { LastState } from '@/components/LastState'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { answeredData } from '@/lib/source'
import { GatheringForm } from '../-components/GatheringForm'

export const Route = createFileRoute('/_organizer/gatherings/new/')({
  staticData: { steps: [destinationSteps.gatherings, { to: '/gatherings/new', text: 'gathering-new-title' }] },
  validateSearch: (search: Record<string, unknown>): { project?: number } => {
    const project = Number(search.project)
    return Number.isSafeInteger(project) && project > 0 ? { project } : {}
  },
  loader: async ({ context: { queryClient } }) => {
    answeredData(await queryClient.query(getListProjectsQueryOptions()))
  },
  component: NewGatheringPage,
})

function NewGatheringPage() {
  const translate = useTranslate()
  const { project } = Route.useSearch()
  const projects = useListProjects()
  return (
    <>
      <LastState queries={[projects]} />
      <PageTitle title={translate('gathering-new-title')} />
      <GatheringForm project={project} />
    </>
  )
}
