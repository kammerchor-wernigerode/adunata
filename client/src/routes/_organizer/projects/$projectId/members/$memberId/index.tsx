import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { getGetLineUpEntryQueryOptions, useGetLineUpEntry, useGetProject, useListProjectGatherings } from '@/api/generated/api'
import { NotFound } from '@/app/NotFound'
import { destinationSteps, nameFrom, projectStep, type Step } from '@/app/steps'
import { LastState } from '@/components/LastState'
import { PageTitle } from '@/components/PageTitle'
import { TwoGroups } from '@/components/TwoGroups'
import { Alert } from '@/components/ui/alert'
import { type Message, useTranslate } from '@/l10n/translate'
import { reportMissing } from '@/lib/missingRecords'
import { isGone, loadedData, queriesAbovePage, statusOf } from '@/lib/source'
import { loadProject } from '../../../-components/loadProject'
import { AskedDeclines } from './-components/AskedDeclines'
import { MemberGatherings } from './-components/MemberGatherings'
import { MemberLineUp } from './-components/MemberLineUp'
import { ProjectLinkSection } from './-components/ProjectLinkSection'

const noticeId = 'member-notice'

const memberStep: Step = {
  to: '/projects/$projectId/members/$memberId',
  name: ({ projectId, memberId }) =>
    nameFrom(getGetLineUpEntryQueryOptions(Number(projectId), Number(memberId)), ({ firstName, lastName }) => `${firstName} ${lastName}`),
}

export const Route = createFileRoute('/_organizer/projects/$projectId/members/$memberId/')({
  staticData: { steps: [destinationSteps.gatherings, projectStep, memberStep] },
  remountDeps: ({ params }) => params,
  loader: async (load) => {
    await loadProject(load)
    const { projectId, memberId } = load.params
    const entry = await load.context.queryClient.fetchQuery(getGetLineUpEntryQueryOptions(Number(projectId), Number(memberId)))
    if (statusOf(entry) !== 404) return
    await loadProject(load, { staleTime: 0 })
    reportMissing('projectMember', load)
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
  const [retriedAbove, setRetriedAbove] = useState(false)
  const noticeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (notice) noticeRef.current?.focus()
  }, [notice])

  if ([projectQuery, gatheringsQuery].some(isGone)) return <NotFound data="project" />
  if (isGone(entryQuery)) return <NotFound data="projectMember" />
  const project = loadedData(projectQuery)
  const entry = loadedData(entryQuery)
  if (!project || !entry) return null
  const above = queriesAbovePage([projectQuery, entryQuery], entry.asked && entry.active ? [[gatheringsQuery]] : [], retriedAbove)
  const name = `${entry.firstName} ${entry.lastName}`
  const subtitle = entry.asked ? (entry.active ? 'invite-asked' : 'asked-state-inactive') : entry.active ? 'line-up-in' : 'line-up-member-inactive'

  async function done(next?: Message) {
    setNotice(undefined)
    await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])) })
    setNotice(next)
  }

  return (
    <>
      <LastState queries={above} areas={['project-link-heading']} onRetryChange={setRetriedAbove} />
      <PageTitle title={translate('line-up-member-title', { name, project: project.name })} subtitle={translate(subtitle)} />
      {notice && (
        <Alert ref={noticeRef} id={noticeId} variant="success" tabIndex={-1}>
          {translate(notice.id, notice.args)}
        </Alert>
      )}
      <TwoGroups
        pair="cards"
        left={entry.asked ? <AskedDeclines declines={entry.declines} /> : <MemberGatherings gatherings={entry.gatherings} />}
        right={
          <>
            <ProjectLinkSection projectId={project.id} projectName={project.name} noticeId={noticeId} entry={entry} warnedAbove={above.length > 0} onDone={done} />
            <MemberLineUp key={`${project.id}-${entry.memberId}`} projectId={project.id} entry={entry} onDone={done} />
          </>
        }
      />
    </>
  )
}
