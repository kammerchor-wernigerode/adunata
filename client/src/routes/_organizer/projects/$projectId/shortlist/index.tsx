import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useId, useRef, useState } from 'react'
import {
  changeShortlist,
  getListAskedQueryOptions,
  getListGatheringsQueryOptions,
  getListLineUpQueryOptions,
  getListMembersQueryOptions,
  getListSectionsQueryOptions,
  getListShortlistQueryOptions,
  useGetProject,
  useListAsked,
  useListGatherings,
  useListLineUp,
  useListMembers,
  useListProjects,
  useListSections,
  useListShortlist,
} from '@/api/generated/api'
import { NotFound } from '@/app/NotFound'
import { destinationSteps, projectStep } from '@/app/steps'
import { ActionBar } from '@/components/ActionBar'
import { ActionButton } from '@/components/ActionButton'
import { FailureAlert } from '@/components/FailureAlert'
import { FieldFailed } from '@/components/FieldFailed'
import { LastState } from '@/components/LastState'
import { NarrowColumn } from '@/components/NarrowColumn'
import { NoMatch } from '@/components/NoMatch'
import { PageTitle } from '@/components/PageTitle'
import { RecordGone } from '@/components/RecordGone'
import { SearchField } from '@/components/SearchField'
import { Section } from '@/components/Section'
import { lockedLink } from '@/components/lockedLink'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldLegend, FieldSet } from '@/components/ui/field'
import { RadioGroup } from '@/components/ui/radio-group'
import { RadioGroupChip } from '@/components/ui/radio-group-chip'
import { shownLongEnough } from '@/hooks/actionStore'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useLast } from '@/hooks/useLast'
import { usePausedValue } from '@/hooks/usePausedValue'
import { useSubmission } from '@/hooks/useSubmission'
import { useWasLeft } from '@/hooks/useWasLeft'
import { type Message, useTranslate } from '@/l10n/translate'
import { formTexts, messageOfAnswer } from '@/lib/refusal'
import { dataUnlessGone, isGone, loadedData } from '@/lib/source'
import { applyPreselection, gatheringOptions } from '@/participation/invite/choice'
import { Preselection, preselectionId } from '@/participation/invite/Preselection'
import { ShownMembers } from '@/participation/invite/ShownMembers'
import { TextWithRoom } from '@/participation/invite/TextWithRoom'
import { usePreselection } from '@/participation/invite/usePreselection'
import { matchesName } from '@/roster/matchesName'
import { noMemberMatches } from '@/roster/noMemberMatches'
import { loadProject } from '../../-components/loadProject'
import { ShortlistRow } from './-components/ShortlistRow'

type View = 'all' | 'shortlisted'

const announcePause = 500

export const Route = createFileRoute('/_organizer/projects/$projectId/shortlist/')({
  staticData: { steps: [destinationSteps.gatherings, projectStep, { to: '/projects/$projectId/shortlist', text: 'shortlist-page-title' }] },
  remountDeps: ({ params }) => params,
  loader: async (load) => {
    await loadProject(load)
    const { queryClient } = load.context
    const id = Number(load.params.projectId)
    await Promise.all([
      queryClient.fetchQuery(getListShortlistQueryOptions(id)),
      queryClient.fetchQuery(getListLineUpQueryOptions(id)),
      queryClient.fetchQuery(getListAskedQueryOptions(id)),
      queryClient.fetchQuery(getListMembersQueryOptions()),
      queryClient.fetchQuery(getListSectionsQueryOptions()),
      queryClient.fetchQuery(getListGatheringsQueryOptions()),
    ])
  },
  component: ShortlistPage,
})

function ShortlistPage() {
  const translate = useTranslate()
  const failedToLoad = useFailedToLoad()
  const queryClient = useQueryClient()
  const navigate = Route.useNavigate()
  const { projectId } = Route.useParams()
  const id = Number(projectId)
  const projectQuery = useGetProject(id)
  const shortlistQuery = useListShortlist(id)
  const lineUpQuery = useListLineUp(id)
  const askedQuery = useListAsked(id)
  const membersQuery = useListMembers()
  const sectionsQuery = useListSections()
  const gatheringsQuery = useListGatherings()
  const projectsQuery = useListProjects()
  const gone = [projectQuery, shortlistQuery, lineUpQuery, askedQuery].some(isGone)
  const project = useLast(dataUnlessGone(projectQuery))
  const shortlist = useLast(dataUnlessGone(shortlistQuery))
  const lineUp = useLast(dataUnlessGone(lineUpQuery))
  const asked = useLast(dataUnlessGone(askedQuery))
  const members = loadedData(membersQuery)
  const sections = loadedData(sectionsQuery)
  const gatherings = loadedData(gatheringsQuery)
  const projectsFailed = failedToLoad(projectsQuery)
  const projects = projectsFailed ? [] : (loadedData(projectsQuery) ?? [])
  const [chosen, setChosen] = useState<Record<number, boolean>>({})
  const [search, setSearch] = useState('')
  const [view, setView] = useState<View>('all')
  const [shownTicked, setShownTicked] = useState<number[]>([])
  const fields = useRef<HTMLFieldSetElement>(null)
  const { action, pending, failure, submit, reset } = useSubmission()
  const preselection = usePreselection({ onApply: applyMembers })
  const saveId = useId()
  const wasLeft = useWasLeft()

  const labels = new Map([
    ...(asked ?? []).map((member) => [member.memberId, translate('invite-asked')] as const),
    ...(lineUp ?? []).map((member) => [member.memberId, translate('invite-in-line-up')] as const),
  ])
  const shortlisted = new Set(shortlist?.map((member) => member.memberId))
  const active = (members ?? []).filter((member) => member.active)
  const listed = (members ?? [])
    .filter((member) => member.active || shortlisted.has(member.id))
    .toSorted((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName))
  const tickable = listed.filter((member) => !labels.has(member.id)).map((member) => member.id)
  const isTicked = (memberId: number) => chosen[memberId] ?? shortlisted.has(memberId)
  const added = tickable.filter((memberId) => !shortlisted.has(memberId) && isTicked(memberId))
  const removed = tickable.filter((memberId) => shortlisted.has(memberId) && !isTicked(memberId))
  const statusOf = (sentences: Message[], changes: string[]) =>
    [
      ...sentences.map((sentence) => translate(sentence.id, sentence.args)),
      [translate('shortlist-status', { shortlisted: shortlisted.size, total: listed.length }), ...changes].join(', '),
    ].join(' ')
  const statusLine = statusOf(preselection.applied, [
    ...(added.length > 0 ? [translate('shortlist-status-added', { count: added.length })] : []),
    ...(removed.length > 0 ? [translate('shortlist-status-removed', { count: removed.length })] : []),
  ])
  const outermostCounts = [...new Set([1, listed.length])]
  const statusRooms = outermostCounts.flatMap((addedCount) =>
    outermostCounts.map((removedCount) =>
      statusOf(preselection.appliedRoom, [translate('shortlist-status-added', { count: addedCount }), translate('shortlist-status-removed', { count: removedCount })]),
    ),
  )
  const announced = usePausedValue(statusLine, announcePause)
  const lostTicks = Object.keys(chosen).filter((memberId) => labels.has(Number(memberId)))
  if (lostTicks.length > 0) setChosen(Object.fromEntries(Object.entries(chosen).filter(([memberId]) => !lostTicks.includes(memberId))))
  if (gone && !(project && shortlist && lineUp && asked)) return <NotFound data="project" />
  if (!project || !shortlist || !lineUp || !asked || !members || !sections || !gatherings) return null

  const sectionNames = new Map(sections.map((section) => [section.id, section.name]))
  const inView = view === 'shortlisted' ? listed.filter((member) => !labels.has(member.id) && (shortlisted.has(member.id) || shownTicked.includes(member.id))) : listed
  const rows = inView.filter((member) => matchesName(member, search))
  const tickableRows = rows.map((member) => member.id).filter((memberId) => !labels.has(memberId))
  const projectPage = { to: '/projects/$projectId', params: { projectId } } as const

  function setTicks(memberIds: number[], on: boolean) {
    reset()
    setChosen((current) => {
      const next = { ...current }
      for (const memberId of memberIds) {
        if (on === shortlisted.has(memberId)) delete next[memberId]
        else next[memberId] = on
      }
      return next
    })
  }

  function tick(memberIds: number[], on: boolean) {
    preselection.clearNotices()
    setTicks(memberIds, on)
  }

  function applyMembers(memberIds: number[]) {
    const eligible = active.filter((member) => !labels.has(member.id)).map((member) => String(member.id))
    const { ticked, count, already } = applyPreselection(tickable.filter(isTicked).map(String), memberIds, new Set(eligible))
    setTicks(ticked.map(Number), true)
    setShownTicked((shown) => [...shown, ...ticked.map(Number)])
    return [{ id: 'invite-applied', args: { count, already } }]
  }

  function searchFor(next: string) {
    preselection.clearNoticesAndRoom()
    setSearch(next)
  }

  function choose(next: View) {
    preselection.clearNoticesAndRoom()
    setShownTicked(tickable.filter(isTicked))
    setView(next)
  }

  function resetSearchAndView() {
    searchFor('')
    choose('all')
    fields.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
  }

  function save() {
    preselection.clearNotices()
    return submit(async () => {
      const result = await changeShortlist(id, { memberIds: added, removedMemberIds: removed })
      await shownLongEnough()
      if (result.status !== 204) return messageOfAnswer(result, { ...formTexts, gone: 'error-project-gone' })
      await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])) })
      if (!wasLeft()) await navigate({ ...projectPage, state: { shortlistSaved: true } })
      return true
    }, saveId)
  }

  return (
    <>
      <RecordGone record="project" gone={gone} />
      <LastState queries={[projectQuery, shortlistQuery, lineUpQuery, askedQuery, membersQuery, sectionsQuery, gatheringsQuery, projectsQuery]} />
      <div className="flex flex-col gap-1">
        <PageTitle title={translate('shortlist-page-title')} />
        <p className="max-w-reading wrap-anywhere text-muted-foreground">{translate('shortlist-subtitle', { name: project.name })}</p>
      </div>
      <NarrowColumn>
        <Section className="flex flex-col gap-5">
          <FieldFailed failed={projectsFailed} name={translate('invite-preselection-projects')} retry={projectsQuery.refetch} focusAfterwards={preselectionId} />
          <Preselection
            projects={projects.filter((other) => other.activeLineUpCount > 0 && other.id !== id)}
            options={gatheringOptions(gatherings)}
            activeCount={active.length}
            action={preselection.action}
            disabled={pending}
            onProject={(other) => void preselection.applyProject(other)}
            onGathering={(gathering) => void preselection.applyGathering(gathering)}
            onAll={() => preselection.apply(active.map((member) => member.id))}
          />
          <FieldSet ref={fields} className="min-w-0 gap-3">
            <FieldLegend>{translate('invite-members')}</FieldLegend>
            <SearchField label={translate('invite-search')} placeholder={translate('overview-search')} value={search} onChange={searchFor} />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span id="shortlist-view-label" className="text-sm text-muted-foreground">
                {translate('members-filter')}
              </span>
              <RadioGroup variant="chip" className="w-auto" value={view} onValueChange={(value) => choose(value as View)} aria-labelledby="shortlist-view-label">
                <RadioGroupChip value="all">{translate('members-filter-all')}</RadioGroupChip>
                <RadioGroupChip value="shortlisted">{translate('shortlist-view')}</RadioGroupChip>
              </RadioGroup>
            </div>
            <p className="text-sm text-muted-foreground wrap-anywhere">
              <TextWithRoom rooms={statusRooms}>{statusLine}</TextWithRoom>
            </p>
            <p role="status" className="sr-only">
              {announced}
            </p>
          </FieldSet>
          {rows.length === 0 && <NoMatch message={noMemberMatches(translate, search, view !== 'all')} onReset={resetSearchAndView} />}
          {rows.length > 0 && (
            <ShownMembers tickable={tickableRows} isTicked={isTicked} disabled={pending} onTickAll={() => tick(tickableRows, true)} onClearAll={() => tick(tickableRows, false)}>
              {rows.map((member) => (
                <ShortlistRow
                  key={member.id}
                  member={member}
                  section={sectionNames.get(member.sectionId ?? 0)}
                  label={labels.get(member.id)}
                  shortlisted={shortlisted.has(member.id)}
                  ticked={isTicked(member.id)}
                  disabled={pending}
                  onTick={(on) => tick([member.id], on)}
                />
              ))}
            </ShownMembers>
          )}
          <ActionBar alert={(preselection.failed && <Alert variant="error">{translate('error-unexpected')}</Alert>) || (failure && <FailureAlert failure={failure} />)}>
            <ActionButton id={saveId} action={action} runningText="running-save" disabled={preselection.action?.running} onClick={() => void save()}>
              {translate('member-save')}
            </ActionButton>
            <Button asChild variant="outline" className={`h-auto min-h-11 py-2 whitespace-normal ${lockedLink}`}>
              <Link {...projectPage} disabled={pending}>
                {translate('member-cancel')}
              </Link>
            </Button>
          </ActionBar>
        </Section>
      </NarrowColumn>
    </>
  )
}
