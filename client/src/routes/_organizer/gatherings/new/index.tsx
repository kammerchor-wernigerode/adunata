import { createFileRoute } from '@tanstack/react-router'
import { getListProjectsQueryOptions, useListProjects } from '@/api/generated/api'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { GatheringForm } from '../-components/GatheringForm'

export const Route = createFileRoute('/_organizer/gatherings/new/')({
  validateSearch: (search: Record<string, unknown>): { project?: number } => {
    const project = Number(search.project)
    return Number.isSafeInteger(project) && project > 0 ? { project } : {}
  },
  loader: ({ context: { queryClient } }) => queryClient.prefetchQuery(getListProjectsQueryOptions()),
  staticData: { width: 'reading' },
  component: NewGatheringPage,
})

function NewGatheringPage() {
  const translate = useTranslate()
  const { project } = Route.useSearch()
  const projects = useListProjects()
  return (
    <>
      <PageTitle title={translate('gathering-new-title')} />
      <GatheringForm key={projects.data === undefined ? 'waiting' : 'loaded'} project={project} />
    </>
  )
}
