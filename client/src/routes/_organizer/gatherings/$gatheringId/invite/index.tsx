import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, redirect, useRouter, useRouterState } from '@tanstack/react-router'
import { useEffect, useId, useRef, useState } from 'react'
import {
  getGetGatheringCountsQueryKey,
  getGetGatheringQueryKey,
  getListGatheringsQueryKey,
  getListGatheringsQueryOptions,
  getListInvitationsQueryKey,
  getListInvitationsQueryOptions,
  getListMembersQueryOptions,
  getListProjectsQueryKey,
  getListSectionsQueryOptions,
  getOverviewQueryKey,
  invite,
  type listInvitationsResponse,
  type overviewResponse,
  useGetGathering,
  useListGatherings,
  useListInvitations,
  useListMembers,
  useListProjects,
  useListSections,
} from '@/api/generated/api'
import type { Overview, OverviewRow } from '@/api/generated/model'
import { NotFound } from '@/app/NotFound'
import { destinationSteps, gatheringStep } from '@/app/steps'
import { FieldFailed } from '@/components/FieldFailed'
import { LastState } from '@/components/LastState'
import { LoadFailed } from '@/components/LoadFailed'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { RecordGone } from '@/components/RecordGone'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useLast } from '@/hooks/useLast'
import { useLocale, useTranslate } from '@/l10n/translate'
import { type AreaQuery, dataUnlessGone, isGone, loadAgain, loadedData } from '@/lib/source'
import { CheckStep } from '@/participation/invite/CheckStep'
import { type Choice, ChoiceStep } from '@/participation/invite/ChoiceStep'
import { useInstanceTimeZone } from '@/hooks/useInstanceTimeZone'
import { changeCached } from '@/lib/changeCached'
import { hasTimes } from '@/lib/dayOrTime'
import { activeMembers, gatheringOptions, shortSpan } from '@/participation/invite/choice'
import { preselectionId } from '@/participation/invite/Preselection'
import { useChoice } from '@/participation/invite/useChoice'
import { useInvitationSend } from '@/participation/invite/useInvitationSend'
import { type GatheringLoad, loadGathering } from '../../-components/loadGathering'

type InviteSearch = { step?: 'check' }

const unknownInvitationId = 0

export const Route = createFileRoute('/_organizer/gatherings/$gatheringId/invite/')({
  staticData: { steps: [destinationSteps.gatherings, gatheringStep, { to: '/gatherings/$gatheringId/invite', text: 'invite-title' }] },
  validateSearch: (search: Record<string, unknown>): InviteSearch => (search.step === 'check' ? { step: 'check' } : {}),
  loader: async (load) => {
    const { queryClient } = load.context
    const onlyMissing = { query: { staleTime: 'static' as const } }
    const lists = Promise.allSettled([
      queryClient.query(getListMembersQueryOptions(onlyMissing)),
      queryClient.query(getListSectionsQueryOptions(onlyMissing)),
      queryClient.query(getListInvitationsQueryOptions(Number(load.params.gatheringId), onlyMissing)),
      queryClient.query(getListGatheringsQueryOptions(onlyMissing)),
    ])
    if (!(await loadOpenGathering(load))) return
    await lists
    await loadOpenGathering(load)
  },
  remountDeps: ({ params }) => params,
  component: InvitePage,
})

async function loadOpenGathering(load: GatheringLoad) {
  const gathering = await loadGathering(load)
  if (gathering && (gathering.cancelled || gathering.ended || gathering.projectIds.length > 0)) {
    throw redirect({ to: '/gatherings/$gatheringId', params: load.params })
  }
  return gathering
}

/** The choice of members to invite to a gathering in the steps "Choice" and "Check". Each step has its own entry in the history. The ticks, the search and the view of an entry live in the session storage, or in the state of the entry when the browser refuses to write to the session storage. */
function InvitePage() {
  const failedToLoad = useFailedToLoad()
  const titleId = useId()
  const translate = useTranslate()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const { gatheringId } = Route.useParams()
  const id = Number(gatheringId)
  const navigate = Route.useNavigate()
  const router = useRouter()
  const { action, answered, failureWith, start, followTicks } = useInvitationSend(`gatherings/${id}`)
  const { leaving, step, position, choice, change, keepBeforeCheck } = useChoice({ leaveCheck, onTicksChange: followTicks, holdStep: answered })
  const checkFromChoice = useRouterState({ select: (state) => state.location.state.checkFromChoice })
  const gathering = useGetGathering(id)
  const members = useListMembers()
  const sections = useListSections()
  const invitations = useListInvitations(id)
  const gatherings = useListGatherings()
  const projects = useListProjects()
  const focusContinue = useRef(false)
  const shownStep = useRef<string | undefined>(undefined)

  const lists = [members, sections, invitations, gatherings]
  const loadFailed = lists.some(failedToLoad)
  const gone = isGone(gathering)
  const data = useLast(dataUnlessGone(gathering))
  const { timeZone, pending: timeZonePending } = useInstanceTimeZone(data !== undefined && hasTimes(data))
  const memberList = loadFailed ? undefined : loadedData(members)
  const sectionList = loadFailed ? undefined : loadedData(sections)
  const [invitationsTaken, setInvitationsTaken] = useState(false)
  const mayBelongToDeletedGathering = gone || gathering.isFetching || (gathering.isError && invitationsTaken)
  const lastInvitationList = useLast(loadFailed || mayBelongToDeletedGathering ? undefined : loadedData(invitations))
  if (!invitationsTaken && lastInvitationList) setInvitationsTaken(true)
  const currentInvitationList = loadFailed ? undefined : lastInvitationList
  const [shownInvitationList, setShownInvitationList] = useState(currentInvitationList)
  if (!leaving && shownInvitationList !== currentInvitationList) setShownInvitationList(currentInvitationList)
  const invitationList = leaving ? shownInvitationList : currentInvitationList
  const gatheringList = loadFailed ? undefined : loadedData(gatherings)
  const projectsFailed = failedToLoad(projects)
  const projectList = projectsFailed ? [] : (loadedData(projects) ?? [])
  const ready = memberList && sectionList && invitationList && gatheringList
  const choiceHasShown = useLast(ready && !gone ? true : undefined)

  const invited = new Set(invitationList?.map((invitation) => String(invitation.memberId)))
  const active = activeMembers(memberList ?? [])
  const notInvited = active.filter((member) => !invited.has(String(member.id)))
  const chosen = notInvited.filter((member) => choice.ticked.includes(String(member.id)))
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

  if (gone && !choiceHasShown) return <NotFound data="gathering" />
  if (!data) return null

  function leaveCheck(next: Choice) {
    void navigate({
      search: {},
      state: (previous) => ({ ...previous, invite: next }),
      replace: true,
      resetScroll: false,
    })
  }

  function toCheck() {
    keepBeforeCheck()
    void navigate({ search: { step: 'check' }, state: (previous) => ({ ...previous, invite: choice, checkFromChoice: true }) })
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

  function send() {
    return start({
      ticked: choice.ticked,
      gone: 'error-gathering-gone',
      request: () => invite(id, { memberIds: chosen.map((member) => member.id) }),
      openNextPage: async (count) => {
        await countInvitedInOverview(count)
        return navigate({ to: '/gatherings/$gatheringId', params: { gatheringId }, state: { invited: count } })
      },
      refreshLists,
    })
  }

  async function countInvitedInOverview(count: number) {
    const queryKey = getOverviewQueryKey(id)
    await queryClient.cancelQueries({ queryKey })
    const held = queryClient.getQueryData<overviewResponse>(queryKey)
    if (count === 0 && held?.status === 200 && held.data.rows.length === 0) {
      queryClient.removeQueries({ queryKey })
      return
    }
    changeCached<overviewResponse>(queryClient, queryKey, (cached) => (cached.status === 200 ? { ...cached, data: withInvited(cached.data) } : cached))
    await queryClient.invalidateQueries({ queryKey, refetchType: 'none' })
  }

  function withInvited(overview: Overview): Overview {
    const { rows, totals, leftToInvite } = overview
    const stillOffered = notInvited.length - chosen.length
    const uncounted = withoutNewRow(rows).length
    return {
      ...overview,
      leftToInvite: Math.max(stillOffered, leftToInvite - uncounted),
      totals: rows.length === 0 ? { ...totals, pending: totals.pending + uncounted } : totals,
    }
  }

  function withoutNewRow(rows: OverviewRow[]) {
    const known = new Set(invitationList?.map((invitation) => invitation.id))
    const newRows = rows.filter((row) => !known.has(row.invitationId))
    const takeRow = ({ firstName, lastName }: { firstName: string; lastName: string }) => {
      const own = newRows.findIndex((row) => row.firstName === firstName && row.lastName === lastName)
      return own >= 0 && newRows.splice(own, 1).length > 0
    }
    invitationList?.filter((invitation) => invitation.id === unknownInvitationId).forEach(takeRow)
    return chosen.filter((member) => !takeRow(member))
  }

  function addInvitedToList() {
    const added = chosen.map(({ id: memberId, firstName, lastName }) => ({ id: unknownInvitationId, memberId, firstName, lastName, linkActive: true, notified: true }))
    changeCached<listInvitationsResponse>(queryClient, getListInvitationsQueryKey(id), (cached) => (cached.status === 200 ? { ...cached, data: [...cached.data, ...added] } : cached))
  }

  function refreshLists() {
    addInvitedToList()
    void queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey(id), refetchType: 'none' })
    const queryKeys = [getListGatheringsQueryKey(), getGetGatheringQueryKey(id), getGetGatheringCountsQueryKey(id)]
    for (const queryKey of queryKeys) void queryClient.invalidateQueries({ queryKey, refetchType: 'all' })
    void queryClient.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith(getListProjectsQueryKey()[0]), refetchType: 'all' })
  }

  async function retry() {
    const reloaded = await gathering.refetch()
    return isGone(reloaded) ? [reloaded] : [reloaded, ...(await loadAgain(lists))]
  }

  async function reloadOld(old: AreaQuery[]) {
    const reloaded = await gathering.refetch()
    return [reloaded, ...(await loadAgain(old.filter((query) => query !== gathering)))]
  }

  const title = shown === 'check' ? translate('invite-check-title') : translate('invite-title')

  return (
    <>
      <RecordGone record="gathering" gone={gone} />
      <LastState queries={loadFailed ? [gathering] : [gathering, ...lists, projects]} reload={reloadOld} />
      <div className="flex flex-col gap-1">
        <PageTitle id={titleId} title={title} tabTitle={translate('invite-title')} />
        {shown === 'choice' && (
          <p className="max-w-reading wrap-anywhere text-muted-foreground">{!timeZonePending && translate('invite-gathering', { title: data.title, span: shortSpan(data, timeZone, locale, translate) })}</p>
        )}
      </div>
      <NarrowColumn>
        {loadFailed && <LoadFailed retry={retry} focusAfterwards={titleId} />}
        {ready && !leaving && shown === 'choice' && (
          <ChoiceStep
            cancel={
              <Link to="/gatherings/$gatheringId" params={{ gatheringId }}>
                {translate('member-cancel')}
              </Link>
            }
            active={active}
            labels={new Map([...invited].map((memberId) => [memberId, translate('invite-invited')]))}
            sectionNames={new Map(sectionList.map((section) => [section.id, section.name]))}
            projects={projectList.filter((project) => project.activeLineUpCount > 0)}
            projectsFailure={<FieldFailed failed={projectsFailed} name={translate('invite-preselection-projects')} retry={projects.refetch} focusAfterwards={preselectionId} />}
            options={gatheringOptions(gatheringList, id)}
            historyPosition={position}
            choice={choice}
            onChange={change}
            onContinue={toCheck}
          />
        )}
        {ready && shown === 'check' && (
          <CheckStep
            count={translate('invite-check-count', { count: chosen.length, title: data.title })}
            chosen={chosen}
            everyone={notInvited.every((member) => chosen.includes(member))}
            sections={sectionList}
            action={action}
            leaving={leaving}
            failure={failureWith(choice.ticked)}
            onSend={() => void send()}
            onBack={back}
          />
        )}
      </NarrowColumn>
    </>
  )
}
