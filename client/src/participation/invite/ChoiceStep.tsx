import type { HistoryState } from '@tanstack/react-router'
import { type ReactElement, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { listInvitations, listLineUp } from '@/api/generated/api'
import type { ListedProject, Member } from '@/api/generated/model'
import { ActionBar } from '@/components/ActionBar'
import { NoMatch } from '@/components/NoMatch'
import { SearchField } from '@/components/SearchField'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { FieldLegend, FieldSet } from '@/components/ui/field'
import { RadioGroup } from '@/components/ui/radio-group'
import { RadioGroupChip } from '@/components/ui/radio-group-chip'
import { shownLongEnough } from '@/hooks/actionStore'
import { usePausedValue } from '@/hooks/usePausedValue'
import { useSubmission } from '@/hooks/useSubmission'
import { type Message, useTranslate } from '@/l10n/translate'
import { orFallback } from '@/lib/succeeded'
import { matchesName } from '@/roster/matchesName'
import { noMemberMatches } from '@/roster/noMemberMatches'
import { applyPreselection, type GatheringOption } from './choice'
import { MemberRow } from './MemberRow'
import { Preselection, preselectionId } from './Preselection'
import { choiceClearings } from './storedChoices'
import { TextWithRoom } from './TextWithRoom'

export type Choice = NonNullable<HistoryState['invite']>

type ChoiceStepProps = {
  /** The link that "Cancel" follows. */
  cancel: ReactElement
  active: Member[]
  /** The label of each member who has no check box, by id. */
  labels: Map<string, string>
  /** The members who keep a check box but whom no preselection ticks, such as asked members, by id. */
  reinvitable?: Set<string>
  /** The sentence about the given count of members of `reinvitable` that a preselection named but left unticked, which follows the sentence about the applied members, or nothing. */
  skipped?: (count: number) => Message | undefined
  sectionNames: Map<number, string>
  projects: ListedProject[]
  projectsFailure: ReactNode
  options: GatheringOption[]
  historyPosition: number
  choice: Choice
  onChange: (update: (current: Choice) => Choice) => void
  onContinue: () => void
}

const announcePause = 500

const noMembers = new Set<string>()

export function ChoiceStep({ cancel, active, labels, reinvitable = noMembers, skipped, sectionNames, projects, projectsFailure, options, historyPosition, choice, onChange, onContinue }: ChoiceStepProps) {
  const translate = useTranslate()
  const [moves, setMoves] = useState(0)
  const loading = useSubmission({ sharedKey: `${useId()}/${moves}` })
  const [applied, setApplied] = useState<Message[]>([])
  const [appliedRoom, setAppliedRoom] = useState<Message[]>([])
  const [noneChosen, setNoneChosen] = useState(false)
  const [preselectionFailed, setPreselectionFailed] = useState(false)
  const [shownSelected, setShownSelected] = useState(choice.ticked)
  const [shownPosition, setShownPosition] = useState(historyPosition)
  if (shownPosition !== historyPosition) {
    setShownPosition(historyPosition)
    setMoves(moves + 1)
    setShownSelected(choice.ticked)
    clearNotices()
    setAppliedRoom([])
  }
  const members = useRef<HTMLFieldSetElement>(null)
  const mounted = useRef(true)
  const latestMoves = useRef(moves)
  const latestTicks = useRef(choice.ticked)
  const tickable = new Set(active.filter((member) => !labels.has(String(member.id))).map((member) => String(member.id)))
  const eligible = new Set([...tickable].filter((id) => !reinvitable.has(id)))
  const unpreselected = new Set([...tickable].filter((id) => reinvitable.has(id)))
  const latestEligible = useRef(eligible)
  const latestUnpreselected = useRef(unpreselected)
  const ticked = choice.ticked.filter((id) => tickable.has(id))
  const term = choice.search.trim()
  const inView = choice.view === 'selected' ? active.filter((member) => shownSelected.includes(String(member.id)) && tickable.has(String(member.id))) : active
  const rows = inView.filter((member) => matchesName(member, choice.search))
  const tickableRows = rows.map((member) => String(member.id)).filter((id) => tickable.has(id))
  const tickedRows = tickableRows.filter((id) => ticked.includes(id))
  const allRowsTicked = tickableRows.length > 0 && tickedRows.length === tickableRows.length
  const emptyList = (active.length === 0 && 'invite-no-active') || (inView.length === 0 && 'invite-none-selected')
  const statusLine = (sentences: Message[], selected: number) => {
    const selection = term
      ? translate('invite-status-search', { selected, found: active.filter((member) => matchesName(member, term)).length, term })
      : translate('invite-status', { selected, total: active.length })
    return [...sentences.map(({ id, args }) => translate(id, args)), selection].join(' ')
  }
  const line = statusLine(applied, ticked.length)
  const announced = usePausedValue(line, announcePause)

  useEffect(() => {
    latestMoves.current = moves
    latestTicks.current = choice.ticked
    latestEligible.current = eligible
    latestUnpreselected.current = unpreselected
  })

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  function clearNotices() {
    setApplied([])
    setPreselectionFailed(false)
    setNoneChosen(false)
  }

  function change(next: Partial<Choice>) {
    clearNotices()
    setAppliedRoom([])
    onChange((current) => ({ ...current, ...next }))
  }

  function tick(ids: string[], on: boolean) {
    clearNotices()
    onChange((current) => {
      const others = current.ticked.filter((other) => !ids.includes(other))
      return { ...current, ticked: on ? [...others, ...ids] : others }
    })
  }

  function clearShown() {
    clearNotices()
    onChange((current) => ({ ...current, ticked: current.ticked.filter((id) => tickable.has(id) && !tickableRows.includes(id)) }))
  }

  function view(next: Choice['view']) {
    setShownSelected(ticked)
    change({ view: next })
  }

  function apply(memberIds: number[]) {
    const result = applyPreselection(latestTicks.current, memberIds, latestEligible.current)
    onChange((current) => ({ ...current, ticked: applyPreselection(current.ticked, memberIds, latestEligible.current).ticked }))
    setShownSelected((shown) => [...shown, ...result.ticked])
    setPreselectionFailed(false)
    const unticked = [...new Set(memberIds.map(String))].filter((id) => latestUnpreselected.current.has(id) && !result.ticked.includes(id)).length
    const sentences = [{ id: 'invite-applied', args: { count: result.count, already: result.already } }, skipped?.(unticked)].filter((sentence) => sentence !== undefined)
    setApplied(sentences)
    setAppliedRoom(sentences)
  }

  async function applyLoaded<Answer extends { status: number }>(request: () => Promise<Answer>, memberIdsOf: (answer: Answer) => number[] | undefined) {
    const movesAtStart = latestMoves.current
    const clearingsAtStart = choiceClearings()
    const { ended, loaded } = await orFallback(
      async () => {
        const answer = await request()
        return { ended: answer.status === 401, loaded: memberIdsOf(answer) }
      },
      { ended: false, loaded: undefined },
    )
    await shownLongEnough()
    if (!mounted.current || latestMoves.current !== movesAtStart || ended) return
    if (!loaded) {
      setApplied([])
      setPreselectionFailed(true)
      return
    }
    if (choiceClearings() === clearingsAtStart) apply(loaded)
  }

  function load(applyIt: () => Promise<void>) {
    return loading.submit(async () => {
      await applyIt()
      return true
    }, preselectionId)
  }

  function applyGathering(id: number) {
    return applyLoaded(() => listInvitations(id), (answer) => (answer.status === 200 ? answer.data.map((invitation) => invitation.memberId) : undefined))
  }

  function applyProject(id: number) {
    return applyLoaded(() => listLineUp(id), (answer) => (answer.status === 200 ? answer.data.filter((member) => member.active).map((member) => member.memberId) : undefined))
  }

  function resetSearchAndView() {
    change({ search: '', view: 'all' })
    members.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
  }

  function proceed() {
    if (ticked.length === 0) {
      setNoneChosen(true)
      return
    }
    onContinue()
  }

  return (
    <Section className="flex flex-col gap-5">
      {projectsFailure}
      <Preselection
        projects={projects}
        options={options}
        activeCount={active.length}
        action={loading.action}
        onProject={(id) => void load(() => applyProject(id))}
        onGathering={(id) => void load(() => applyGathering(id))}
        onAll={() => apply(active.map((member) => member.id))}
      />
      <FieldSet ref={members} className="min-w-0 gap-3">
        <FieldLegend>{translate('invite-members')}</FieldLegend>
        <SearchField
          label={translate('invite-search')}
          placeholder={translate('overview-search')}
          value={choice.search}
          onChange={(search) => change({ search })}
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span id="invite-view-label" className="text-sm text-muted-foreground">
            {translate('members-filter')}
          </span>
          <RadioGroup
            variant="chip"
            className="w-auto"
            value={choice.view}
            onValueChange={(value) => view(value as Choice['view'])}
            aria-labelledby="invite-view-label"
          >
            <RadioGroupChip value="all">{translate('members-filter-all')}</RadioGroupChip>
            <RadioGroupChip value="selected">{translate('invite-filter-selected')}</RadioGroupChip>
          </RadioGroup>
        </div>
        <p className="text-sm text-muted-foreground wrap-anywhere">
          <TextWithRoom room={statusLine(appliedRoom, active.length)}>{line}</TextWithRoom>
        </p>
        <p role="status" className="sr-only">
          {announced}
        </p>
      </FieldSet>
      {emptyList && <p className="text-muted-foreground">{translate(emptyList)}</p>}
      {!emptyList && rows.length === 0 && (
        <NoMatch message={noMemberMatches(translate, term, choice.view !== 'all')} onReset={resetSearchAndView} />
      )}
      {rows.length > 0 && (
        <div className="-mt-2 border-t border-border">
          <div className="flex items-center gap-3">
            <Checkbox
              id="invite-all-shown"
              checked={allRowsTicked || (tickedRows.length > 0 && 'indeterminate')}
              disabled={tickableRows.length === 0}
              onCheckedChange={(checked) => (checked === true ? tick(tickableRows, true) : clearShown())}
            />
            <label htmlFor="invite-all-shown" className="flex min-h-11 min-w-0 flex-1 items-center py-2 text-sm text-muted-foreground">
              {translate('invite-all-shown')}
            </label>
          </div>
          <ul className="divide-y divide-border border-t border-border">
            {rows.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                section={sectionNames.get(member.sectionId ?? 0)}
                label={labels.get(String(member.id))}
                note={
                  reinvitable.has(String(member.id)) && (
                    <TextWithRoom className="items-center" room={translate('invite-invited-again')}>
                      {translate(ticked.includes(String(member.id)) ? 'invite-invited-again' : 'invite-asked')}
                    </TextWithRoom>
                  )
                }
                ticked={ticked.includes(String(member.id))}
                onTick={(on) => tick([String(member.id)], on)}
              />
            ))}
          </ul>
        </div>
      )}
      <ActionBar
        alert={
          (preselectionFailed && <Alert variant="error">{translate('error-unexpected')}</Alert>) ||
          (noneChosen && ticked.length === 0 && <Alert variant="error">{translate('invite-none-chosen')}</Alert>)
        }
      >
        <Button id="invite-continue" className="h-auto min-h-11 py-2 whitespace-normal" onClick={proceed}>
          {translate('invite-continue')}
        </Button>
        <Button asChild variant="outline" className="h-auto min-h-11 py-2 whitespace-normal">
          {cancel}
        </Button>
      </ActionBar>
    </Section>
  )
}
