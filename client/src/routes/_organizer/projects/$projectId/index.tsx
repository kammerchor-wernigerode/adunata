import { type QueryKey, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { getListAskedQueryKey, getListLineUpQueryKey, getListProjectGatheringsQueryOptions, getListShortlistQueryKey, useGetProject, useListAsked, useListLineUp, useListProjectGatherings, useListSections, useListShortlist } from '@/api/generated/api'
import type { Project } from '@/api/generated/model'
import { NotFound } from '@/app/NotFound'
import { destinationSteps, projectStep } from '@/app/steps'
import { LastState } from '@/components/LastState'
import { PageTitle } from '@/components/PageTitle'
import { TwoGroups } from '@/components/TwoGroups'
import { ProjectDescription } from '@/planning/ProjectDescription'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useArrivalNotice } from '@/hooks/useArrivalNotice'
import { useGatheringSpan } from '@/hooks/useGatheringTimes'
import { formatSpan } from '@/l10n/dates'
import { type Message, useLocale, useTranslate } from '@/l10n/translate'
import { availableData, isGone, loadedData, queriesAbovePage } from '@/lib/source'
import { lineUpNotice } from '@/participation/lineUpNotice'
import { loadProject } from '../-components/loadProject'
import { ProjectAsked } from '../-components/ProjectAsked'
import { ProjectGatherings } from '../-components/ProjectGatherings'
import { ProjectLineUp } from '../-components/ProjectLineUp'
import { ProjectShortlist } from '../-components/ProjectShortlist'

export const Route = createFileRoute('/_organizer/projects/$projectId/')({
  staticData: { steps: [destinationSteps.gatherings, projectStep] },
  loader: async (load) => {
    const { queryClient } = load.context
    const gatherings = getListProjectGatheringsQueryOptions(Number(load.params.projectId))
    const holdsOlderRows = queryClient.getQueryData(gatherings.queryKey) !== undefined
    await Promise.all([loadProject(load), holdsOlderRows && queryClient.prefetchQuery(gatherings)])
  },
  remountDeps: ({ params }) => params,
  component: ProjectPage,
})

/** The organizer's view of one project: its name, span, description, gatherings, shortlist, line-up and asked members. */
function ProjectPage() {
  const translate = useTranslate()
  const { locale } = useLocale()
  const { projectId } = Route.useParams()
  const saved = useArrivalNotice('saved')
  const savedGathering = useArrivalNotice('savedGathering')
  const savedSpan = useGatheringSpan(savedGathering, 'within')
  const lineUpSaved = useArrivalNotice('lineUpSaved')
  const shortlistSaved = useArrivalNotice('shortlistSaved')
  const lineUpRemoved = useArrivalNotice('lineUpRemoved')
  const askedStopped = useArrivalNotice('askedStopped')
  const invited = useArrivalNotice('invited')
  const query = useGetProject(Number(projectId))
  const gatherings = useListProjectGatherings(Number(projectId))
  const shortlist = useListShortlist(Number(projectId))
  const lineUp = useListLineUp(Number(projectId))
  const sections = useListSections()
  const asked = useListAsked(Number(projectId))
  const queryClient = useQueryClient()
  const [retriedAbove, setRetriedAbove] = useState(false)
  const [sent, setSent] = useState<Message>()
  const noticeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (sent || invited !== undefined) noticeRef.current?.focus()
  }, [sent, invited])

  if ([query, gatherings, shortlist, lineUp, asked].some(isGone)) return <NotFound data="project" />
  const project = loadedData(query)
  if (!project) return null
  const askedShows = (availableData(asked)?.length ?? 0) > 0
  const above = queriesAbovePage(askedShows ? [query] : [query, asked], [[gatherings], [shortlist], [lineUp, sections], ...(askedShows ? [[asked]] : [])], retriedAbove)
  const warnedAbove = above.length > 0

  function summary({ firstDay, lastDay, gatheringCount }: Project) {
    if (!firstDay || !lastDay) return undefined
    return `${formatSpan(firstDay, lastDay, locale)}, ${translate('gatherings-count', { count: gatheringCount })}`
  }

  function gatheringNotice({ title, invitationCount }: NonNullable<typeof savedGathering>) {
    const first = translate('gathering-saved', { title, span: savedSpan })
    return invitationCount ? `${first} ${translate('line-up-gathering-saved', { count: invitationCount })}` : first
  }

  function readAgain() {
    const changedByMails = { predicate: ({ queryKey }: { queryKey: QueryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])) }
    void queryClient.cancelQueries({ ...changedByMails, type: 'active' }, { silent: true })
    void queryClient.invalidateQueries(changedByMails)
    for (const unshown of queryClient.getQueryCache().findAll({ ...changedByMails, type: 'inactive', fetchStatus: 'fetching' })) {
      void unshown.cancel({ silent: true })
      unshown.fetch().catch(() => undefined)
    }
  }

  async function showSent(message: Message, changed: QueryKey[]) {
    setSent(undefined)
    readAgain()
    await Promise.all(changed.map((queryKey) => queryClient.refetchQueries({ queryKey }, { cancelRefetch: false })))
    setSent(message)
  }

  const notice = saved
    ? translate('project-saved', { name: saved })
    : savedGathering
      ? gatheringNotice(savedGathering)
      : lineUpSaved
        ? lineUpNotice(translate, lineUpSaved)
        : shortlistSaved
          ? translate('shortlist-saved')
          : lineUpRemoved
            ? translate('line-up-member-removed', { name: lineUpRemoved })
            : askedStopped
              ? translate('asked-stopped', { name: askedStopped })
              : invited !== undefined && translate('invitations-sent', { count: invited })
  const shown = sent ? translate(sent.id, sent.args) : notice

  return (
    <>
      <LastState queries={above} areas={['project-gatherings-heading', 'shortlist-heading', 'line-up-heading', 'asked-heading']} onRetryChange={setRetriedAbove} />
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
        left={<ProjectGatherings projectId={project.id} warnedAbove={warnedAbove} />}
        right={
          <>
            <ProjectShortlist
              project={project}
              warnedAbove={warnedAbove}
              onSent={(message) => showSent(message, [getListShortlistQueryKey(project.id), getListAskedQueryKey(project.id)])}
              onFailed={readAgain}
            />
            <ProjectLineUp project={project} warnedAbove={warnedAbove} onSent={(message) => showSent(message, [getListLineUpQueryKey(project.id)])} onFailed={readAgain} />
            <ProjectAsked projectId={project.id} warnedAbove={warnedAbove} />
          </>
        }
      />
    </>
  )
}
