import { createFileRoute, Navigate } from '@tanstack/react-router'
import { useGetProject } from '@/api/generated/api'
import { destinationSteps, projectStep } from '@/app/steps'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { loadedData, statusOf } from '@/lib/source'
import { loadProject } from '../../-components/loadProject'
import { ProjectForm } from '../../-components/ProjectForm'

export const Route = createFileRoute('/_organizer/projects/$projectId/edit/')({
  staticData: { steps: [destinationSteps.gatherings, projectStep, { to: '/projects/$projectId/edit', text: 'breadcrumbs-edit' }] },
  loader: ({ context: { queryClient }, params: { projectId } }) => loadProject(queryClient, projectId),
  component: EditProjectPage,
})

function EditProjectPage() {
  const translate = useTranslate()
  const { projectId } = Route.useParams()
  const query = useGetProject(Number(projectId))
  if (statusOf(query.data) === 404) return <Navigate to="/gatherings" />
  const project = loadedData(query)
  if (!project) return null
  return (
    <>
      <PageTitle title={translate('project-edit-title', { name: project.name })} />
      <NarrowColumn>
        <ProjectForm key={project.id} project={project} />
      </NarrowColumn>
    </>
  )
}
