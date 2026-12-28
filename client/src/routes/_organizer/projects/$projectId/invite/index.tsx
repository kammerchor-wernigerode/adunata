import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, type ParsedLocation, redirect, useRouter, useRouterState } from '@tanstack/react-router'
import { useCallback, useEffect, useId, useRef, useSyncExternalStore } from 'react'
import {
  getListProjectGatheringsQueryOptions,
  inviteToProject,
  useGetProject,
  useListAsked,
  useListGatherings,
  useListLineUp,
  useListMembers,
  useListProjectGatherings,
  useListProjects,
  useListSections,
} from '@/api/generated/api'
import { destinationSteps, projectStep } from '@/app/steps'
import { CheckStep } from '@/participation/invite/CheckStep'
import { type Choice, ChoiceStep } from '@/participation/invite/ChoiceStep'
import { activeMembers, gatheringOptions } from '@/participation/invite/choice'
import { emptyChoice, useChoice } from '@/participation/invite/useChoice'
import { useInvitationSend } from '@/participation/invite/useInvitationSend'
import { LoadFailed } from '@/components/LoadFailed'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { formatSpan } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { dataOf, failedToLoad } from '@/lib/dataOf'
import { finished } from '@/lib/succeeded'
import { loadProject } from '../../-components/loadProject'
import { takesResponses } from '../../-components/takesResponses'
import { recordSent, subscribeSent, wasSent } from '@/participation/invite/sentInvitations'

type InviteSearch = { step?: 'check' }

export const Route = createFileRoute('/_organizer/projects/$projectId/invite/')({
  staticData: { steps: [destinationSteps.gatherings, projectStep, { to: '/projects/$projectId/invite', text: 'invite-title' }] },
  validateSearch: (search: Record<string, unknown>): InviteSearch => (search.step === 'check' ? { step: 'check' } : {}),
  loader: async ({ context: { queryClient }, params: { projectId } }) => {
    await loadProject(queryClient, projectId)
    const gatherings = await queryClient.query(getListProjectGatheringsQueryOptions(Number(projectId)))
    if (gatherings.status === 200 && !takesResponses(gatherings.data)) {
      throw redirect({ to: '/projects/$projectId', params: { projectId } })
    }
  },
  remountDeps: ({ params }) => params,
  component: InvitePage,
})

const backTimeout = 500
function flowOf(state: ParsedLocation['state']) {
  return state.inviteFlow ?? state.key
}

/** The choice of members to ask for a project in the steps "Choice" and "Check". Members of the line-up have no check box. Asked members keep one, and only a tick by hand or "Invite again" ticks them. Each step has its own entry in the history. The ticks, the search and the view of an entry live in the session storage, or in the state of the entry when the browser refuses to write to the session storage. */
function InvitePage() {
  const titleId = useId()
  const translate = useTranslate()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const { projectId } = Route.useParams()
  const id = Number(projectId)
  const navigate = Route.useNavigate()
  const router = useRouter()
  const checkFromChoice = useRouterState({ select: (state) => state.location.state.checkFromChoice })
  const flow = useRouterState({ select: (state) => flowOf(state.location.state) })
  const flowWasSent = useSyncExternalStore(subscribeSent, () => flow !== undefined && wasSent(flow))
  const { pending, answered, failedWith, start, followTicks } = useInvitationSend(`projects/${id}`)
  const { isCurrentPage, leaving, step, position, choice: shownChoice, change, keepBeforeCheck } = useChoice({ leaveCheck, onTicksChange: followTicks, holdStep: answered })
  const sent = isCurrentPage && flowWasSent
  const choice = sent ? emptyChoice : shownChoice
  const project = useGetProject(id)
  const projectGatherings = useListProjectGatherings(id)
  const lineUp = useListLineUp(id)
  const asked = useListAsked(id)
  const members = useListMembers()
  const sections = useListSections()
  const gatherings = useListGatherings()
  const projects = useListProjects()
  const focusContinue = useRef(false)
  const shownStep = useRef<string | undefined>(undefined)

  const lists = [projectGatherings, lineUp, asked, members, sections, gatherings]
  const loadFailed = lists.some(failedToLoad)
  const data = dataOf(project.data)
  const upcoming = loadFailed ? undefined : dataOf(projectGatherings.data)?.upcoming
  const lineUpList = loadFailed ? undefined : dataOf(lineUp.data)
  const askedList = loadFailed ? undefined : dataOf(asked.data)
  const memberList = loadFailed ? undefined : dataOf(members.data)
  const sectionList = loadFailed ? undefined : dataOf(sections.data)
  const gatheringList = loadFailed ? undefined : dataOf(gatherings.data)
  const projectList = failedToLoad(projects) ? [] : (dataOf(projects.data) ?? [])
  const ready = upcoming && lineUpList && askedList && memberList && sectionList && gatheringList

  const labels = new Map((lineUpList ?? []).map((member) => [String(member.memberId), translate('invite-in-line-up')] as const))
  const askedIds = new Set(askedList?.map((member) => String(member.memberId)))
  const active = activeMembers(memberList ?? [])
  const eligible = active.filter((member) => !labels.has(String(member.id)))
  const chosen = eligible.filter((member) => choice.ticked.includes(String(member.id)))
  const shown = step === 'check' && chosen.length > 0 ? 'check' : 'choice'

  useEffect(() => {
    if (!ready || leaving) return
    const previous = shownStep.current
    shownStep.current = shown
    if (previous === undefined || previous === shown) return
    const target = focusContinue.current ? document.getElementById('invite-continue') : document.querySelector<HTMLElement>('main h1')
    focusContinue.current = false
    target?.focus()
  }, [shown, ready, leaving])

  const replaceWithEmptyChoice = useCallback(() => {
    const { publicHref } = router.buildLocation({ to: '/projects/$projectId/invite', params: { projectId }, search: {} })
    router.history.replace(publicHref, { invite: emptyChoice })
    router.history.flush()
  }, [router, projectId])

  useEffect(() => {
    if (sent) replaceWithEmptyChoice()
  }, [sent, replaceWithEmptyChoice])

  if (!data) return null

  function leaveCheck(next: Choice) {
    void navigate({
      search: {},
      state: (previous) => ({ ...previous, invite: next, inviteFlow: flowOf(previous) }),
      replace: true,
      resetScroll: false,
    })
  }

  function toCheck() {
    keepBeforeCheck()
    void navigate({ search: { step: 'check' }, state: (previous) => ({ ...previous, invite: choice, checkFromChoice: true, inviteFlow: flowOf(previous) }) })
  }

  function back() {
    if (focusContinue.current) return
    focusContinue.current = true
    if (checkFromChoice) {
      router.history.back()
      return
    }
    void navigate({ search: {}, state: (previous) => ({ ...previous, invite: choice, checkFromChoice: undefined }) })
  }

  function skipped(count: number) {
    return count > 0 ? translate('project-invite-skipped', { count }) : ''
  }

  function checkCount(name: string, gatheringCount: number) {
    const reinvited = chosen.filter((member) => askedIds.has(String(member.id))).length
    return [
      translate('project-invite-check-count', { count: chosen.length, name }),
      translate('project-invite-check-gatherings', { count: gatheringCount }),
      reinvited > 0 && translate('project-invite-check-asked', { count: reinvited }),
    ]
      .filter(Boolean)
      .join(' ')
  }

  function send(pressedId: string) {
    const sending = flowOf(router.history.location.state)
    return start({
      ticked: choice.ticked,
      pressedId,
      request: () => inviteToProject(id, { memberIds: chosen.map((member) => member.id) }),
      openNextPage: async (invited) => {
        await finished(() => openProject(invited, sending))
        if (sending !== undefined) recordSent(sending)
      },
      refreshLists: () => void queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])) }),
    })
  }

  async function openProject(invited: number, sending: string | undefined) {
    const projectPage = { to: '/projects/$projectId', params: { projectId }, state: { invited } } as const
    if (currentStep(sending) === 'check' && router.history.location.state.checkFromChoice) await goBack()
    const current = currentStep(sending)
    if (current === 'check') return navigate({ ...projectPage, replace: true })
    if (current === 'choice') replaceWithEmptyChoice()
    return navigate(projectPage)
  }

  function currentStep(sending: string | undefined) {
    const { pathname, search, state } = router.parseLocation(router.history.location)
    if (flowOf(state) !== sending) return undefined
    if (pathname !== router.buildLocation({ to: '/projects/$projectId/invite', params: { projectId } }).pathname) return undefined
    return search.step === 'check' ? 'check' : 'choice'
  }

  function goBack() {
    return new Promise<void>((resolve) => {
      const unsubscribe = router.history.subscribe(({ action }) => {
        if (action.type !== 'PUSH' && action.type !== 'REPLACE') moved()
      })
      const timer = setTimeout(moved, backTimeout)
      function moved() {
        unsubscribe()
        clearTimeout(timer)
        resolve()
      }
      router.history.back()
    })
  }

  function retry() {
    return Promise.all(lists.filter(failedToLoad).map((list) => list.refetch()))
  }

  const title = shown === 'check' ? translate('invite-check-title') : translate('invite-title')

  return (
    <>
      <div className="flex flex-col gap-1">
        <PageTitle id={titleId} title={title} tabTitle={translate('invite-title')} />
        {shown === 'choice' && upcoming && (
          <p className="max-w-reading wrap-anywhere text-muted-foreground">{translate('project-invite-subtitle', { name: data.name, count: upcoming.length })}</p>
        )}
      </div>
      <NarrowColumn>
        {loadFailed && <LoadFailed retry={retry} focusAfterwards={titleId} />}
        {ready && !leaving && shown === 'choice' && (
          <ChoiceStep
            cancel={
              <Link to="/projects/$projectId" params={{ projectId }}>
                {translate('member-cancel')}
              </Link>
            }
            active={active}
            labels={labels}
            reinvitable={askedIds}
            skipped={skipped}
            sectionNames={new Map(sectionList.map((section) => [section.id, section.name]))}
            projects={projectList.filter((other) => other.activeLineUpCount > 0 && other.id !== id)}
            options={gatheringOptions(gatheringList)}
            historyPosition={position}
            choice={choice}
            onChange={change}
            onContinue={toCheck}
          />
        )}
        {ready && shown === 'check' && (
          <CheckStep
            count={checkCount(data.name, upcoming.length)}
            details={
              <ul className="divide-y divide-border border-y border-border">
                {upcoming.map(({ gathering }) => (
                  <li key={gathering.id} className="py-2 wrap-anywhere">
                    {gathering.title}
                    <span className="block text-sm text-muted-foreground">{formatSpan(gathering.firstDay, gathering.lastDay, locale)}</span>
                  </li>
                ))}
              </ul>
            }
            chosen={chosen}
            sections={sectionList}
            pending={pending || leaving}
            failed={failedWith(choice.ticked)}
            onSend={(pressedId) => void send(pressedId)}
            onBack={back}
          />
        )}
      </NarrowColumn>
    </>
  )
}
