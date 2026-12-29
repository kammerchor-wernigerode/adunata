import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Navigate, redirect } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { getGetLineUpEntryQueryOptions, useGetLineUpEntry, useGetProject, useListProjectGatherings } from '@/api/generated/api'
import { destinationSteps, nameFrom, projectStep, type Step } from '@/app/steps'
import { PageTitle } from '@/components/PageTitle'
import { TwoGroups } from '@/components/TwoGroups'
import { Alert } from '@/components/ui/alert'
import { type Message, useTranslate } from '@/l10n/translate'
import { availableData, loadedData, statusOf } from '@/lib/source'
import { loadProject } from '../../../-components/loadProject'
import { takesResponses } from '../../../-components/takesResponses'
import { AskedDeclines } from './-components/AskedDeclines'
import { MemberGatherings } from './-components/MemberGatherings'
import { MemberLineUp } from './-components/MemberLineUp'
import { ProjectLinkSection } from './-components/ProjectLinkSection'

const memberStep: Step = {
  to: '/projects/$projectId/members/$memberId',
  name: ({ projectId, memberId }) =>
    nameFrom(getGetLineUpEntryQueryOptions(Number(projectId), Number(memberId)), ({ firstName, lastName }) => `${firstName} ${lastName}`),
}

export const Route = createFileRoute('/_organizer/projects/$projectId/members/$memberId/')({
  staticData: { steps: [destinationSteps.gatherings, projectStep, memberStep] },
  remountDeps: ({ params }) => params,
  loader: async ({ context: { queryClient }, params: { projectId, memberId } }) => {
    await loadProject(queryClient, projectId)
    const entry = await queryClient.fetchQuery(getGetLineUpEntryQueryOptions(Number(projectId), Number(memberId)))
    if (statusOf(entry) === 404) throw redirect({ to: '/projects/$projectId', params: { projectId } })
  },
  component: MemberInProjectPage,
})

/** One member of the line-up or one asked member of a project: the gatherings of the project at which the member stands or is taken out, or the declines of an asked member, the link to the project and what the line-up of the member can change. */
function MemberInProjectPage() {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const { projectId, memberId } = Route.useParams()
  const projectQuery = useGetProject(Number(projectId))
  const entryQuery = useGetLineUpEntry(Number(projectId), Number(memberId))
  const gatheringsQuery = useListProjectGatherings(Number(projectId))
  const [notice, setNotice] = useState<Message>()
  const noticeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (notice) noticeRef.current?.focus()
  }, [notice])

  if (statusOf(projectQuery.data) === 404) return <Navigate to="/gatherings" />
  if (statusOf(entryQuery.data) === 404) return <Navigate to="/projects/$projectId" params={{ projectId }} />
  const project = loadedData(projectQuery)
  const entry = loadedData(entryQuery)
  if (!project || !entry) return null
  const name = `${entry.firstName} ${entry.lastName}`
  const gatherings = availableData(gatheringsQuery)
  const open = gatherings !== undefined && takesResponses(gatherings)
  const subtitle = entry.asked ? (entry.active ? 'invite-asked' : 'asked-state-inactive') : entry.active ? 'line-up-in' : 'line-up-member-inactive'

  async function done(next?: Message) {
    setNotice(undefined)
    await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])) })
    setNotice(next)
  }

  return (
    <>
      <PageTitle title={translate('line-up-member-title', { name, project: project.name })} subtitle={translate(subtitle)} />
      {notice && (
        <Alert ref={noticeRef} variant="success" tabIndex={-1}>
          {translate(notice.id, notice.args)}
        </Alert>
      )}
      <TwoGroups
        pair="cards"
        left={entry.asked ? <AskedDeclines declines={entry.declines} /> : <MemberGatherings gatherings={entry.gatherings} />}
        right={
          <>
            <ProjectLinkSection projectId={project.id} entry={entry} open={open} onDone={done} />
            <MemberLineUp key={`${project.id}-${entry.memberId}`} projectId={project.id} entry={entry} onDone={done} />
          </>
        }
      />
    </>
  )
}
