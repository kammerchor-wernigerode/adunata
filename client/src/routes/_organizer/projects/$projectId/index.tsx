import { createFileRoute, Link, Navigate, useRouterState } from '@tanstack/react-router'
import { useGetProject } from '@/api/generated/api'
import { PageTitle } from '@/components/PageTitle'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'
import { dataOf, statusOf } from '@/lib/dataOf'
import { loadProject } from '../-components/loadProject'
import { ProjectDescription } from '../-components/ProjectDescription'

export const Route = createFileRoute('/_organizer/projects/$projectId/')({
  loader: ({ context: { queryClient }, params: { projectId } }) => loadProject(queryClient, projectId),
  component: ProjectPage,
})

/** The organizer's view of one project: its name, the action to edit it and its description. */
function ProjectPage() {
  const translate = useTranslate()
  const { projectId } = Route.useParams()
  const saved = useRouterState({ select: (state) => state.location.state.saved })
  const query = useGetProject(Number(projectId))
  if (statusOf(query.data) === 404) return <Navigate to="/gatherings" />
  const project = dataOf(query.data)
  if (!project) return null

  return (
    <>
      <PageTitle
        title={project.name}
        subtitle={translate('project-no-gatherings')}
        action={
          <Button asChild variant="outline">
            <Link to="/projects/$projectId/edit" params={{ projectId }}>
              {translate('project-edit')}
            </Link>
          </Button>
        }
      />
      {saved && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus>
          {translate('project-saved', { name: saved })}
        </Alert>
      )}
      {project.description && <ProjectDescription description={project.description} />}
    </>
  )
}
