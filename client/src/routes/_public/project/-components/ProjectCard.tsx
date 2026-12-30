import { useQueryClient } from '@tanstack/react-query'
import { ChevronDownIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { answerInProject, projectCalendarFile } from '@/api/generated/api'
import type { ProjectPageGathering, ResponseValues } from '@/api/generated/model'
import { AttendeeGroups } from '@/participation/AttendeeGroups'
import { CalendarDownload } from '@/participation/CalendarDownload'
import { DayStrip } from '@/components/DayStrip'
import { GatheringTimes } from '@/components/GatheringTimes'
import { ResponseForm, type SaveResult } from '@/participation/ResponseForm'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { useSubmission } from '@/hooks/useSubmission'
import { projectQueryKey } from '@/participation/useProjectPage'
import { formatDay } from '@/l10n/dates'
import { joinPlaces, placesWithMonth } from '@/l10n/places'
import { useLocale, useTranslate } from '@/l10n/translate'
import { ownAnswer } from '@/participation/ownAnswer'
import { authorization } from '@/participation/personalLink'
import { sameResponse } from '@/participation/sameResponse'
import { cn } from '@/lib/utils'
import { dayOf, hasTimes } from '@/lib/dayOrTime'
import { messageOfAnswer } from '@/lib/refusal'
import { linkTexts } from '@/participation/responseTexts'

/** What the card shows: the form, or the response saved through it, which notes whether that save joined the line-up. `form` comes from changing a stored response and moves the focus to the chosen option, `answering` keeps the form while the member answers, so a refetch never replaces a draft. Without a choice the card shows the stored response or, without one, the form. */
type View = 'form' | 'answering' | { saved: ResponseValues; joined: boolean }

/** One gathering on the page of a project with its own form, its own save and its own state. */
export function ProjectCard({ gathering, inLineUp, instanceTimeZone, secret, outOfDate }: { gathering: ProjectPageGathering; inLineUp: boolean; instanceTimeZone: string; secret: string; outOfDate: boolean }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const titleId = useId()
  const summary = useRef<HTMLParagraphElement>(null)
  const joining = useRef(false)
  const [view, setView] = useState<View | null>(null)
  const { id, title, start, end, state, response, attendees } = gathering
  const calendarSubmission = useSubmission({ sharedKey: `calendar-download/${secret}/${id}` })
  const [firstDay, lastDay] = [dayOf(start), dayOf(end)]
  const times = hasTimes(gathering) ? { start: gathering.start, end: gathering.end, instanceTimeZone } : undefined
  const editing = view === 'form' || view === 'answering'
  const receipt = typeof view === 'object' && view !== null && response && sameResponse(view.saved, response) ? view : null
  const summaryShown = state === 'open' && Boolean(response) && !editing
  const lastDayToAnswer = gathering.lastDayToAnswer ? formatDay(gathering.lastDayToAnswer, locale) : undefined

  useEffect(() => {
    if (receipt) summary.current?.focus()
  }, [receipt])

  async function save(values: ResponseValues): Promise<SaveResult> {
    const joins = !inLineUp && values.status !== 'declined'
    const result = await answerInProject(id, values, authorization(secret))
    if (result.status === 200) {
      joining.current = joins
      await queryClient.invalidateQueries({ queryKey: projectQueryKey(secret) })
      return { status: 'saved', values: result.data }
    }
    if (result.status === 422 && !inLineUp && result.data.errors.some(({ code }) => code === 'deadlinePassed')) return { status: 'failed', failure: { id: 'error-deadline-passed' } }
    if (result.status === 422) return { status: 'invalid', errors: result.data.errors }
    return { status: 'failed', failure: messageOfAnswer(result, linkTexts) }
  }

  const saved = (values: ResponseValues) => setView({ saved: values, joined: joining.current })
  const answering = editing ? undefined : () => setView('answering')

  function yours(stored: ResponseValues) {
    const answer = ownAnswer(translate, stored)
    return (
      <p ref={summary} tabIndex={-1} className="outline-none">
        {translate(receipt?.joined ? 'project-link-joined' : 'response-yours', { answer })}
      </p>
    )
  }

  function calendarDownload() {
    return <CalendarDownload id={`download-calendar-${id}`} submission={calendarSubmission} load={() => projectCalendarFile(id, authorization(secret))} />
  }

  function form() {
    return (
      <ResponseForm
        question={translate('project-link-question', { title })}
        inCard
        visibility={translate('response-visibility')}
        firstDay={firstDay}
        lastDay={lastDay}
        daysProbable={gathering.daysProbable}
        times={times}
        initial={response}
        focusChosen={view === 'form'}
        outOfDate={outOfDate}
        onSave={save}
        onSaved={saved}
        onAnswer={answering}
      />
    )
  }

  function open() {
    if (!response || editing) {
      return (
        <>
          {lastDayToAnswer && <p className="mb-4">{translate('response-last-day', { day: lastDayToAnswer })}</p>}
          {form()}
        </>
      )
    }
    return (
      <>
        {lastDayToAnswer && <p className="mb-3">{translate('response-last-day', { day: lastDayToAnswer })}</p>}
        {yours(response)}
        <div className="mt-3 flex flex-wrap items-start gap-3">
          <Button type="button" variant="outline" className="h-auto min-h-11 max-w-full py-2 whitespace-normal" onClick={() => setView('form')}>
            {translate('response-change')}
          </Button>
          {gathering.calendar && <div className="min-w-0 flex-[1_1_14rem]">{calendarDownload()}</div>}
        </div>
      </>
    )
  }

  function whoComes(shown: NonNullable<typeof attendees>) {
    return (
      <Collapsible className="mt-3">
        <CollapsibleTrigger asChild>
          <Button variant="outline" className="group h-auto min-h-11 py-2 text-left whitespace-normal aria-expanded:bg-card">
            {translate('attendees-heading')}
            <ChevronDownIcon aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <AttendeeGroups attendees={shown} />
        </CollapsibleContent>
      </Collapsible>
    )
  }

  function deadlinePassed() {
    const closedDay = translate('response-deadline-passed', { day: lastDayToAnswer ?? '' })
    if (!inLineUp || (response?.status === 'declined' && !editing)) {
      return (
        <>
          <h3 className="font-heading text-base font-(--font-weight-title)">{translate('response-deadline-passed-title')}</h3>
          <p className="mt-1">{closedDay}</p>
          {response && <div className="mt-2">{yours(response)}</div>}
        </>
      )
    }
    return (
      <ResponseForm
        question={translate('response-deadline-passed-title')}
        inCard
        intro={
          <>
            <p>
              {closedDay} {translate('response-decline-only')}
            </p>
            {response && <p>{translate('response-yours-remains', { answer: ownAnswer(translate, response) })}</p>}
          </>
        }
        firstDay={firstDay}
        lastDay={lastDay}
        daysProbable={gathering.daysProbable}
        times={times}
        initial={response}
        declineOnly
        outOfDate={outOfDate}
        onSave={save}
        onSaved={saved}
        onAnswer={answering}
      />
    )
  }

  function begun() {
    return (
      <>
        <h3 className="font-heading text-base font-(--font-weight-title)">{translate('invitation-closed-begun-title')}</h3>
        <p className="mt-1">{translate('invitation-closed-begun')}</p>
        {response && <p className="mt-2">{translate('response-yours', { answer: ownAnswer(translate, response) })}</p>}
      </>
    )
  }

  return (
    <Section aria-labelledby={titleId} className={cn(state === 'cancelled' && 'bg-transparent')}>
      <p className="font-heading font-medium wrap-anywhere text-muted-foreground italic">
        {placesWithMonth(gathering, firstDay, locale, translate, translate('place-to-follow'))}
      </p>
      <h2 id={titleId} className="wrap-anywhere">
        {title}
      </h2>
      <div className="mt-3">
        <DayStrip firstDay={firstDay} lastDay={lastDay} cancelled={state === 'cancelled'} />
      </div>
      <GatheringTimes gathering={gathering} instanceTimeZone={instanceTimeZone} className={cn('mt-2', state === 'cancelled' && 'text-muted-foreground')} />
      {gathering.otherProjects.length > 0 && (
        <p className="mt-2 text-sm wrap-anywhere text-muted-foreground">{translate('project-also-in', { count: gathering.otherProjects.length, names: joinPlaces(gathering.otherProjects, locale) })}</p>
      )}
      <div className="mt-4">
        {state === 'open' && open()}
        {state === 'deadlinePassed' && deadlinePassed()}
        {state === 'begun' && begun()}
        {state === 'cancelled' && <p>{translate('invitation-state-cancelled')}</p>}
      </div>
      {gathering.calendar && !summaryShown && <div className="mt-4">{calendarDownload()}</div>}
      {inLineUp && attendees && whoComes(attendees)}
    </Section>
  )
}
