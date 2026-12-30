import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { useId, useRef, useState } from 'react'
import {
  changeLineUpAt,
  getListLineUpAtQueryOptions,
  getListSectionsQueryOptions,
  useGetGathering,
  useListLineUpAt,
  useListSections,
} from '@/api/generated/api'
import type { GatheringLineUpMember } from '@/api/generated/model'
import { NotFound } from '@/app/NotFound'
import { destinationSteps, gatheringStep } from '@/app/steps'
import { ActionBar } from '@/components/ActionBar'
import { ActionButton } from '@/components/ActionButton'
import { FailureAlert } from '@/components/FailureAlert'
import { LastState } from '@/components/LastState'
import { NoMatch } from '@/components/NoMatch'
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
import { noMemberMatches } from '@/roster/noMemberMatches'
import { useGatheringSpan } from '@/hooks/useGatheringTimes'
import { formTexts, messageOfAnswer } from '@/lib/refusal'
import { loadGathering } from '../../-components/loadGathering'
import { GatheringLineUpRow } from './-components/GatheringLineUpRow'

type View = 'all' | 'standing' | 'takenOut'

const announcePause = 500

/** The choices with the tick of one row, kept only while it differs from what the server stores, so a reload never turns an undone tick into a change. */
function withChoice(choices: Record<number, boolean>, id: number, on: boolean, stored: boolean): Record<number, boolean> {
  const { [id]: _, ...rest } = choices
  return on === stored ? rest : { ...rest, [id]: on }
}

export const Route = createFileRoute('/_organizer/gatherings/$gatheringId/line-up/')({
  staticData: { steps: [destinationSteps.gatherings, gatheringStep, { to: '/gatherings/$gatheringId/line-up', text: 'breadcrumbs-line-up' }] },
  remountDeps: ({ params }) => params.gatheringId,
  loader: async (load) => {
    const { queryClient } = load.context
    const id = Number(load.params.gatheringId)
    const gathering = await loadGathering(load)
    if (gathering && (gathering.projectIds.length === 0 || gathering.cancelled || gathering.ended)) throw redirect({ to: '/gatherings/$gatheringId', params: load.params })
    await Promise.all([queryClient.fetchQuery(getListLineUpAtQueryOptions(id)), queryClient.fetchQuery(getListSectionsQueryOptions())])
  },
  component: GatheringLineUpPage,
})

/** The page "Line-up at this gathering", which takes members of the line-up off one gathering and takes members back in one step, and returns to the overview. */
function GatheringLineUpPage() {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const navigate = Route.useNavigate()
  const { gatheringId } = Route.useParams()
  const id = Number(gatheringId)
  const gatheringQuery = useGetGathering(id)
  const gathering = useLast(dataUnlessGone(gatheringQuery))
  const span = useGatheringSpan(gathering, 'at-start')
  const lineUpQuery = useListLineUpAt(id)
  const lineUp = useLast(dataUnlessGone(lineUpQuery))
  const sectionsQuery = useListSections()
  const sections = loadedData(sectionsQuery)
  const [chosen, setChosen] = useState<Record<number, boolean>>({})
  const [search, setSearch] = useState('')
  const [view, setView] = useState<View>('all')
  const [shownTicked, setShownTicked] = useState<number[]>([])
  const fields = useRef<HTMLFieldSetElement>(null)
  const status = useRef<HTMLParagraphElement>(null)
  const { action, pending, failure, submit, reset } = useSubmission()
  const saveId = useId()
  const members = lineUp ?? []
  const isTicked = (member: GatheringLineUpMember) => chosen[member.invitationId] ?? !member.takenOut
  const ticked = members.filter(isTicked).map((member) => member.invitationId)
  const takingOff = members.filter((member) => !member.takenOut && chosen[member.invitationId] === false)
  const takingBack = members.filter((member) => member.takenOut && chosen[member.invitationId] === true)
  const lapsing = takingOff.filter((member) => member.status === 'accepted' || member.status === 'tentative').length
  const statusLine = [
    translate('taken-out-status', { standing: ticked.length, total: members.length }),
    ...(takingOff.length > 0 ? [translate('taken-out-status-removing', { count: takingOff.length })] : []),
    ...(lapsing > 0 ? [translate('line-up-status-lapsing', { count: lapsing })] : []),
  ].join(', ')
  const announced = usePausedValue(statusLine, announcePause)
  const gone = [gatheringQuery, lineUpQuery].some(isGone)
  if (gone && !(gathering && lineUp)) return <NotFound data="gathering" />
  if (!gathering || !lineUp || !sections) return null

  const sectionNames = new Map(sections.map((section) => [section.id, section.name]))
  const inView =
    view === 'all' ? members : members.filter((member) => shownTicked.includes(member.invitationId) === (view === 'standing'))
  const rows = inView.filter((member) => matchesName(member, search))
  const overview = { to: '/gatherings/$gatheringId', params: { gatheringId } } as const

  function tick(invitationId: number, on: boolean) {
    reset()
    const stored = members.find((member) => member.invitationId === invitationId)?.takenOut === false
    setChosen((current) => withChoice(current, invitationId, on, stored))
  }

  function choose(next: View) {
    setShownTicked(ticked)
    setView(next)
  }

  function clearAll() {
    reset()
    setChosen((current) => members.reduce((choices, member) => withChoice(choices, member.invitationId, false, !member.takenOut), current))
    status.current?.focus()
  }

  function resetSearchAndView() {
    setSearch('')
    setView('all')
    fields.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
  }

  function save() {
    if (takingOff.length === 0 && takingBack.length === 0) return navigate(overview)
    return submit(async () => {
      const result = await changeLineUpAt(id, { takeOff: takingOff.map((member) => member.invitationId), takeBack: takingBack.map((member) => member.invitationId) })
      await shownLongEnough()
      if (result.status !== 200) return messageOfAnswer(result, { ...formTexts, gone: 'error-gathering-gone' })
      await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])) })
      const { takenOff, takenBack } = result.data
      await navigate({ ...overview, state: takenOff + takenBack > 0 ? { gatheringLineUpSaved: { takenOff, takenBack } } : {} })
      return true
    }, saveId)
  }

  return (
    <>
      <RecordGone record="gathering" gone={gone} />
      <LastState queries={[gatheringQuery, lineUpQuery, sectionsQuery]} />
      <PageTitle title={translate('taken-out-page-title', { title: gathering.title })} subtitle={span} />
      <Section className="flex flex-col gap-5">
        <FieldSet ref={fields} className="min-w-0 gap-3">
          <FieldLegend className="wrap-anywhere">{translate('taken-out-legend')}</FieldLegend>
          <SearchField label={translate('invite-search')} placeholder={translate('overview-search')} value={search} onChange={setSearch} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span id="gathering-line-up-view-label" className="text-sm text-muted-foreground">
              {translate('members-filter')}
            </span>
            <RadioGroup variant="chip" className="w-auto" value={view} onValueChange={(value) => choose(value as View)} aria-labelledby="gathering-line-up-view-label">
              <RadioGroupChip value="all">{translate('members-filter-all')}</RadioGroupChip>
              <RadioGroupChip value="standing">{translate('line-up-at-gathering')}</RadioGroupChip>
              <RadioGroupChip value="takenOut">{translate('taken-out-view')}</RadioGroupChip>
            </RadioGroup>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p ref={status} tabIndex={-1} className="max-w-reading text-sm text-muted-foreground">
              {statusLine}
            </p>
            {ticked.length > 0 && (
              <Button variant="outline" disabled={pending} className="h-auto min-h-11 max-w-full py-2 whitespace-normal" onClick={clearAll}>
                {translate('taken-out-clear')}
              </Button>
            )}
          </div>
          <p role="status" className="sr-only">
            {announced}
          </p>
        </FieldSet>
        {members.length === 0 && <p className="text-muted-foreground">{translate('taken-out-nobody')}</p>}
        {members.length > 0 && rows.length === 0 && <NoMatch message={noMemberMatches(translate, search, view !== 'all')} onReset={resetSearchAndView} />}
        {rows.length > 0 && (
          <ul className="-mt-2 divide-y divide-border border-t border-border">
            {rows.map((member) => (
              <GatheringLineUpRow
                key={member.invitationId}
                member={member}
                section={sectionNames.get(member.sectionId ?? 0)}
                ticked={isTicked(member)}
                disabled={pending}
                onTick={(on) => tick(member.invitationId, on)}
              />
            ))}
          </ul>
        )}
        <ActionBar alert={failure && <FailureAlert failure={failure} />}>
          <ActionButton id={saveId} action={action} runningText="running-save" onClick={() => void save()}>
            {translate('member-save')}
          </ActionButton>
          <Button asChild variant="outline" className={`h-auto min-h-11 py-2 whitespace-normal ${lockedLink}`}>
            <Link {...overview} disabled={pending}>
              {translate('member-cancel')}
            </Link>
          </Button>
        </ActionBar>
      </Section>
    </>
  )
}
