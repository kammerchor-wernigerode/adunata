import { createFileRoute, Link, Navigate } from '@tanstack/react-router'
import { useGetProject } from '@/api/generated/api'
import type { Project } from '@/api/generated/model'
import { PageTitle } from '@/components/PageTitle'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useArrivalNotice } from '@/hooks/useArrivalNotice'
import { formatSpan } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { dataOf, statusOf } from '@/lib/dataOf'
import { loadProject } from '../-components/loadProject'
import { ProjectDescription } from '../-components/ProjectDescription'
import { ProjectGatherings } from '../-components/ProjectGatherings'

export const Route = createFileRoute('/_organizer/projects/$projectId/')({
  loader: ({ context: { queryClient }, params: { projectId } }) => loadProject(queryClient, projectId),
  component: ProjectPage,
})

/** The organizer's view of one project: its name, span, description and gatherings. */
function ProjectPage() {
  const translate = useTranslate()
  const { locale } = useLocale()
  const { projectId } = Route.useParams()
  const saved = useArrivalNotice('saved')
  const savedGathering = useArrivalNotice('savedGathering')
  const query = useGetProject(Number(projectId))
  if (statusOf(query.data) === 404) return <Navigate to="/gatherings" />
  const project = dataOf(query.data)
  if (!project) return null

  function summary({ firstDay, lastDay, gatheringCount }: Project) {
    if (!firstDay || !lastDay) return translate('project-no-gatherings')
    return `${formatSpan(firstDay, lastDay, locale)}, ${translate('gatherings-count', { count: gatheringCount })}`
  }

  const notice = saved
    ? translate('project-saved', { name: saved })
    : savedGathering && translate('gathering-saved', { title: savedGathering.title, span: formatSpan(savedGathering.firstDay, savedGathering.lastDay, locale) })

  return (
    <>
      <PageTitle
        title={project.name}
        subtitle={summary(project)}
        action={
          <Button asChild variant="outline">
            <Link to="/projects/$projectId/edit" params={{ projectId }}>
              {translate('project-edit')}
            </Link>
          </Button>
        }
      />
      {notice && (
        <Alert variant="success" tabIndex={-1} data-arrival-focus>
          {notice}
        </Alert>
      )}
      {project.description && <ProjectDescription key={project.description} description={project.description} />}
      <ProjectGatherings projectId={project.id} />
    </>
  )
}
