import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useId, useRef, useState } from 'react'
import {
  changeLineUp,
  getListLineUpQueryOptions,
  getListMembersQueryOptions,
  getListProjectGatheringsQueryOptions,
  getListSectionsQueryOptions,
  useGetProject,
  useListLineUp,
  useListMembers,
  useListProjectGatherings,
  useListSections,
} from '@/api/generated/api'
import { NotFound } from '@/app/NotFound'
import { destinationSteps, projectStep } from '@/app/steps'
import { ActionBar } from '@/components/ActionBar'
import { ActionButton } from '@/components/ActionButton'
import { FailureAlert } from '@/components/FailureAlert'
import { LastState } from '@/components/LastState'
import { PageTitle } from '@/components/PageTitle'
import { RecordGone } from '@/components/RecordGone'
import { SearchField } from '@/components/SearchField'
import { Section } from '@/components/Section'
import { lockedLink } from '@/components/lockedLink'
import { Button } from '@/components/ui/button'
import { FieldLegend, FieldSet } from '@/components/ui/field'
import { RadioGroup } from '@/components/ui/radio-group'
import { RadioGroupChip } from '@/components/ui/radio-group-chip'
import { shownLongEnough } from '@/hooks/actionStore'
import { useLast } from '@/hooks/useLast'
import { usePausedValue } from '@/hooks/usePausedValue'
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { dataUnlessGone, isGone, loadedData } from '@/lib/source'
import { matchesName } from '@/roster/matchesName'
import { formTexts, messageOfAnswer } from '@/lib/refusal'
import { loadProject } from '../../-components/loadProject'
import { LineUpRow } from './-components/LineUpRow'

type LineUpSearch = { gathering?: number }

type View = 'all' | 'lineUp'

const announcePause = 500

export const Route = createFileRoute('/_organizer/projects/$projectId/line-up/')({
  staticData: { steps: [destinationSteps.gatherings, projectStep, { to: '/projects/$projectId/line-up', text: 'breadcrumbs-line-up' }] },
  remountDeps: ({ params }) => params.projectId,
  validateSearch: (search: Record<string, unknown>): LineUpSearch => {
    const gathering = Number(search.gathering)
    return Number.isSafeInteger(gathering) && gathering > 0 ? { gathering } : {}
  },
  loader: async (load) => {
    await loadProject(load)
    const { queryClient } = load.context
    const id = Number(load.params.projectId)
    await Promise.all([
      queryClient.fetchQuery(getListMembersQueryOptions()),
      queryClient.fetchQuery(getListSectionsQueryOptions()),
      queryClient.fetchQuery(getListLineUpQueryOptions(id)),
      queryClient.fetchQuery(getListProjectGatheringsQueryOptions(id)),
    ])
  },
  component: LineUpPage,
})

/** The page "Edit line-up", which adds active members to the line-up of a project, takes members out of it and returns to the page it was opened from. */
function LineUpPage() {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const navigate = Route.useNavigate()
  const { projectId } = Route.useParams()
  const { gathering } = Route.useSearch()
  const id = Number(projectId)
  const projectQuery = useGetProject(id)
  const lineUpQuery = useListLineUp(id)
  const gatheringsQuery = useListProjectGatherings(id)
  const gone = [projectQuery, lineUpQuery, gatheringsQuery].some(isGone)
  const project = useLast(dataUnlessGone(projectQuery))
  const membersQuery = useListMembers()
  const members = loadedData(membersQuery)
  const sectionsQuery = useListSections()
  const sections = loadedData(sectionsQuery)
  const lineUp = useLast(dataUnlessGone(lineUpQuery))
  const gatherings = useLast(dataUnlessGone(gatheringsQuery))
  const [chosen, setChosen] = useState<Record<number, boolean>>({})
  const [search, setSearch] = useState('')
  const [view, setView] = useState<View>('all')
  const [shownTicked, setShownTicked] = useState<number[]>([])
  const fields = useRef<HTMLFieldSetElement>(null)
  const { action, pending, failure, submit, reset } = useSubmission()
  const saveId = useId()
  const inLineUp = new Map(lineUp?.map((member) => [member.memberId, member]))
  const listed = (members ?? [])
    .filter((member) => member.active || inLineUp.has(member.id))
    .toSorted((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName))
  const isTicked = (memberId: number) => chosen[memberId] ?? inLineUp.has(memberId)
  const joining = listed.filter((member) => !inLineUp.has(member.id) && chosen[member.id] === true).map((member) => member.id)
  const removing = [...inLineUp.values()].filter((member) => chosen[member.memberId] === false)
  const lapsing = removing.reduce((sum, member) => sum + member.lapsingAcceptances, 0)
  const endingLinks = removing.filter((member) => member.linkActive).length
  const statusLine = [
    translate('line-up-status', { members: inLineUp.size, total: listed.length }),
    ...(joining.length > 0 ? [translate('line-up-status-joining', { count: joining.length })] : []),
    ...(removing.length > 0 ? [translate('line-up-status-removing', { count: removing.length })] : []),
    ...(lapsing > 0 ? [translate('line-up-status-lapsing', { count: lapsing })] : []),
    ...(endingLinks > 0 ? [translate('line-up-status-links', { count: endingLinks })] : []),
  ].join(', ')
  const announced = usePausedValue(statusLine, announcePause)
  if (gone && !(project && lineUp && gatherings)) return <NotFound data="project" />
  if (!project || !members || !sections || !lineUp || !gatherings) return null

  const sectionNames = new Map(sections.map((section) => [section.id, section.name]))
  const inView = view === 'lineUp' ? listed.filter((member) => inLineUp.has(member.id) || shownTicked.includes(member.id)) : listed
  const rows = inView.filter((member) => matchesName(member, search))
  const origin = gathering === undefined ? ({ to: '/projects/$projectId', params: { projectId } } as const) : ({ to: '/gatherings/$gatheringId', params: { gatheringId: String(gathering) } } as const)

  function tick(memberId: number, on: boolean) {
    reset()
    setChosen((current) => {
      const rest = { ...current }
      delete rest[memberId]
      return on === inLineUp.has(memberId) ? rest : { ...rest, [memberId]: on }
    })
  }

  function choose(next: View) {
    setShownTicked(listed.filter((member) => isTicked(member.id)).map((member) => member.id))
    setView(next)
  }

  function resetSearch() {
    setSearch('')
    fields.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
  }

  function save() {
    if (joining.length === 0 && removing.length === 0) return navigate(origin)
    return submit(async () => {
      const result = await changeLineUp(id, { memberIds: joining, removedMemberIds: removing.map((member) => member.memberId) })
      await shownLongEnough()
      if (result.status !== 201) return messageOfAnswer(result, { ...formTexts, gone: 'error-project-gone' })
      await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])) })
      await navigate({ ...origin, state: { lineUpSaved: { joined: result.data.count, removed: result.data.removed } } })
      return true
    }, saveId)
  }

  return (
    <>
      <RecordGone record="project" gone={gone} />
      <LastState queries={[projectQuery, lineUpQuery, gatheringsQuery, membersQuery, sectionsQuery]} />
      <div className="flex flex-col gap-1">
        <PageTitle title={translate('line-up-page-title', { name: project.name })} />
        {gathering !== undefined && <p className="max-w-reading text-muted-foreground">{translate('line-up-whole-project', { count: gatherings.upcoming.length })}</p>}
      </div>
      <Section className="flex flex-col gap-5">
        <FieldSet ref={fields} className="min-w-0 gap-3">
          <FieldLegend>{translate('line-up-legend')}</FieldLegend>
          <SearchField label={translate('invite-search')} placeholder={translate('overview-search')} value={search} onChange={setSearch} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span id="line-up-view-label" className="text-sm text-muted-foreground">
              {translate('members-filter')}
            </span>
            <RadioGroup variant="chip" className="w-auto" value={view} onValueChange={(value) => choose(value as View)} aria-labelledby="line-up-view-label">
              <RadioGroupChip value="all">{translate('members-filter-all')}</RadioGroupChip>
              <RadioGroupChip value="lineUp">{translate('line-up-view')}</RadioGroupChip>
            </RadioGroup>
          </div>
          <p className="max-w-reading text-sm text-muted-foreground">{statusLine}</p>
          <p role="status" className="sr-only">
            {announced}
          </p>
        </FieldSet>
        {rows.length === 0 && search.trim() && (
          <div className="flex flex-col items-start gap-3">
            <p>{translate('line-up-empty-search')}</p>
            <Button variant="outline" className="h-auto min-h-11 py-2 whitespace-normal" onClick={resetSearch}>
              {translate('invite-reset-search')}
            </Button>
          </div>
        )}
        {rows.length > 0 && (
          <ul className="-mt-2 divide-y divide-border border-t border-border">
            {rows.map((member) => (
              <LineUpRow
                key={member.id}
                member={member}
                section={sectionNames.get(member.sectionId ?? 0)}
                inLineUp={inLineUp.get(member.id)}
                ticked={isTicked(member.id)}
                disabled={pending}
                onTick={(on) => tick(member.id, on)}
              />
            ))}
          </ul>
        )}
        <ActionBar alert={failure && <FailureAlert failure={failure} />}>
          <ActionButton id={saveId} action={action} runningText="running-save" onClick={() => void save()}>
            {translate('member-save')}
          </ActionButton>
          <Button asChild variant="outline" className={`h-auto min-h-11 py-2 whitespace-normal ${lockedLink}`}>
            <Link {...origin} disabled={pending}>
              {translate('member-cancel')}
            </Link>
          </Button>
        </ActionBar>
      </Section>
    </>
  )
}
