import { createFileRoute } from '@tanstack/react-router'
import { useGetProject } from '@/api/generated/api'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'
import { loadProject } from '../../-components/loadProject'
import { ProjectForm } from '../../-components/ProjectForm'

export const Route = createFileRoute('/_organizer/projects/$projectId/edit/')({
  loader: ({ context: { queryClient }, params: { projectId } }) => loadProject(queryClient, projectId),
  staticData: { width: 'reading' },
  component: EditProjectPage,
})

function EditProjectPage() {
  const translate = useTranslate()
  const { projectId } = Route.useParams()
  const project = dataOf(useGetProject(Number(projectId)).data)
  if (!project) return null
  return (
    <>
      <PageTitle title={translate('project-edit-title', { name: project.name })} />
      <ProjectForm project={project} />
    </>
  )
}
