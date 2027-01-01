import { createFileRoute } from '@tanstack/react-router'
import { useId } from 'react'
import { getListGatheringsQueryOptions, getListProjectsQueryOptions, useListProjects } from '@/api/generated/api'
import { destinationSteps } from '@/app/steps'
import { Area } from '@/components/Area'
import { LastState } from '@/components/LastState'
import { PageTitle } from '@/components/PageTitle'
import { useOnceSettled } from '@/hooks/useOnceSettled'
import { useTranslate } from '@/l10n/translate'
import { loadPage } from '@/lib/loadPage'
import { GatheringForm } from '../-components/GatheringForm'
import { GatheringFormSkeleton } from '../-components/GatheringFormSkeleton'

export const Route = createFileRoute('/_organizer/gatherings/new/')({
  staticData: { steps: [destinationSteps.gatherings, { to: '/gatherings/new', text: 'gathering-new-title' }] },
  validateSearch: (search: Record<string, unknown>): { project?: number } => {
    const project = Number(search.project)
    return Number.isSafeInteger(project) && project > 0 ? { project } : {}
  },
  loader: ({ context: { queryClient } }) => {
    const projects = queryClient.prefetchQuery(getListProjectsQueryOptions())
    const gatherings = queryClient.prefetchQuery(getListGatheringsQueryOptions())
    return loadPage({ critical: Promise.resolve(), secondary: [projects, gatherings], waitsFor: () => [projects] })
  },
  component: NewGatheringPage,
})

function NewGatheringPage() {
  const titleId = useId()
  const translate = useTranslate()
  const { project } = Route.useSearch()
  const projects = useListProjects()
  const ready = useOnceSettled(projects.isFetching)
  return (
    <>
      <LastState queries={[projects]} />
      <PageTitle id={titleId} title={translate('gathering-new-title')} />
      <Area name={translate('gathering-new-title')} source={ready ? 'loaded' : 'loading'} skeleton={<GatheringFormSkeleton />} retry={projects.refetch} headingId={titleId}>
        <GatheringForm project={project} />
      </Area>
    </>
  )
}
