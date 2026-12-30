import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, Navigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { getListLineUpQueryKey, useGetProject } from '@/api/generated/api'
import type { Project } from '@/api/generated/model'
import { destinationSteps, projectStep } from '@/app/steps'
import { PageTitle } from '@/components/PageTitle'
import { TwoGroups } from '@/components/TwoGroups'
import { ProjectDescription } from '@/planning/ProjectDescription'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useArrivalNotice } from '@/hooks/useArrivalNotice'
import { useGatheringSpan } from '@/hooks/useGatheringTimes'
import { formatSpan } from '@/l10n/dates'
import { type Message, useLocale, useTranslate } from '@/l10n/translate'
import { loadedData, statusOf } from '@/lib/source'
import { lineUpNotice } from '@/participation/lineUpNotice'
import { loadProject } from '../-components/loadProject'
import { ProjectAsked } from '../-components/ProjectAsked'
import { ProjectGatherings } from '../-components/ProjectGatherings'
import { ProjectLineUp } from '../-components/ProjectLineUp'

export const Route = createFileRoute('/_organizer/projects/$projectId/')({
  staticData: { steps: [destinationSteps.gatherings, projectStep] },
  loader: ({ context: { queryClient }, params: { projectId } }) => loadProject(queryClient, projectId),
  component: ProjectPage,
})

/** The organizer's view of one project: its name, span, description, gatherings, line-up and asked members. */
function ProjectPage() {
  const translate = useTranslate()
  const { locale } = useLocale()
  const { projectId } = Route.useParams()
  const saved = useArrivalNotice('saved')
  const savedGathering = useArrivalNotice('savedGathering')
  const savedSpan = useGatheringSpan(savedGathering)
  const lineUpSaved = useArrivalNotice('lineUpSaved')
  const lineUpRemoved = useArrivalNotice('lineUpRemoved')
  const askedStopped = useArrivalNotice('askedStopped')
  const invited = useArrivalNotice('invited')
  const query = useGetProject(Number(projectId))
  const queryClient = useQueryClient()
  const [sent, setSent] = useState<Message>()
  const noticeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (sent || invited !== undefined) noticeRef.current?.focus()
  }, [sent, invited])

  if (statusOf(query.data) === 404) return <Navigate to="/gatherings" />
  const project = loadedData(query)
  if (!project) return null

  function summary({ firstDay, lastDay, gatheringCount }: Project) {
    if (!firstDay || !lastDay) return undefined
    return `${formatSpan(firstDay, lastDay, locale)}, ${translate('gatherings-count', { count: gatheringCount })}`
  }

  function gatheringNotice({ title, invitationCount }: NonNullable<typeof savedGathering>) {
    const first = translate('gathering-saved', { title, span: savedSpan })
    return invitationCount ? `${first} ${translate('line-up-gathering-saved', { count: invitationCount })}` : first
  }

  async function showSent(message: Message) {
    setSent(undefined)
    void queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])) })
    await queryClient.refetchQueries({ queryKey: getListLineUpQueryKey(Number(projectId)) }, { cancelRefetch: false })
    setSent(message)
  }

  const notice = saved
    ? translate('project-saved', { name: saved })
    : savedGathering
      ? gatheringNotice(savedGathering)
      : lineUpSaved
        ? lineUpNotice(translate, lineUpSaved)
        : lineUpRemoved
          ? translate('line-up-member-removed', { name: lineUpRemoved })
          : askedStopped
            ? translate('asked-stopped', { name: askedStopped })
            : invited !== undefined && translate('invitations-sent', { count: invited })
  const shown = sent ? translate(sent.id, sent.args) : notice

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
      {shown && (
        <Alert ref={noticeRef} variant="success" tabIndex={-1} data-arrival-focus>
          {shown}
        </Alert>
      )}
      {project.description && <ProjectDescription key={project.description} description={project.description} />}
      <TwoGroups
        pair="lists"
        left={<ProjectGatherings projectId={project.id} />}
        right={
          <>
            <ProjectLineUp project={project} onSent={showSent} />
            <ProjectAsked projectId={project.id} />
          </>
        }
      />
    </>
  )
}
