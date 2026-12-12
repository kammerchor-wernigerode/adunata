import { createFileRoute, Navigate, redirect } from '@tanstack/react-router'
import { getGetLineUpEntryQueryOptions, useGetLineUpEntry, useGetProject } from '@/api/generated/api'
import { PageTitle } from '@/components/PageTitle'
import { useTranslate } from '@/l10n/translate'
import { dataOf, statusOf } from '@/lib/dataOf'
import { loadProject } from '../../../-components/loadProject'
import { MemberGatherings } from './-components/MemberGatherings'
import { RemoveFromLineUp } from './-components/RemoveFromLineUp'

export const Route = createFileRoute('/_organizer/projects/$projectId/members/$memberId/')({
  staticData: { width: 'reading' },
  loader: async ({ context: { queryClient }, params: { projectId, memberId } }) => {
    await loadProject(queryClient, projectId)
    const entry = await queryClient.fetchQuery(getGetLineUpEntryQueryOptions(Number(projectId), Number(memberId)))
    if (statusOf(entry) === 404) throw redirect({ to: '/projects/$projectId', params: { projectId } })
  },
  component: MemberInProjectPage,
})

/** One member of the line-up of a project: the gatherings of the project at which the member stands or is taken out, and taking the member out of the line-up. */
function MemberInProjectPage() {
  const translate = useTranslate()
  const { projectId, memberId } = Route.useParams()
  const projectQuery = useGetProject(Number(projectId))
  const entryQuery = useGetLineUpEntry(Number(projectId), Number(memberId))
  if (statusOf(projectQuery.data) === 404) return <Navigate to="/gatherings" />
  if (statusOf(entryQuery.data) === 404) return <Navigate to="/projects/$projectId" params={{ projectId }} />
  const project = dataOf(projectQuery.data)
  const entry = dataOf(entryQuery.data)
  if (!project || !entry) return null
  const name = `${entry.firstName} ${entry.lastName}`

  return (
    <>
      <PageTitle
        title={translate('line-up-member-title', { name, project: project.name })}
        subtitle={translate(entry.active ? 'line-up-in' : 'line-up-member-inactive')}
      />
      <MemberGatherings gatherings={entry.gatherings} />
      <RemoveFromLineUp key={`${project.id}-${entry.memberId}`} projectId={project.id} entry={entry} />
    </>
  )
}
