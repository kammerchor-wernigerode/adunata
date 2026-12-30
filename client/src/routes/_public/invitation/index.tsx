import { useQueryClient } from '@tanstack/react-query'
import { format, parseISO, subDays } from 'date-fns'
import { createFileRoute, Navigate } from '@tanstack/react-router'
import { useState } from 'react'
import { answer } from '@/api/generated/api'
import type { ResponseValues } from '@/api/generated/model'
import { DayStrip } from '@/components/DayStrip'
import { GatheringTimes } from '@/components/GatheringTimes'
import { InvalidLink } from '@/participation/InvalidLink'
import { LastState } from '@/components/LastState'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { ResponseForm, type SaveResult } from '@/participation/ResponseForm'
import { useProjectPage } from '@/participation/useProjectPage'
import { formatDay } from '@/l10n/dates'
import { joinPlaces, placesWithMonth } from '@/l10n/places'
import { useLocale, useTranslate } from '@/l10n/translate'
import { loadedData } from '@/lib/source'
import { ownAnswer } from '@/participation/ownAnswer'
import { authorization } from '@/participation/personalLink'
import { sameResponse } from '@/participation/sameResponse'
import { dayOf, hasTimes } from '@/lib/dayOrTime'
import { cn } from '@/lib/utils'
import { messageOfAnswer } from '@/lib/refusal'
import { reloadAfterSave } from '@/lib/reloadAfterSave'
import { linkTexts } from '@/participation/responseTexts'
import { Attendees } from './-components/Attendees'
import { CalendarSection } from './-components/CalendarSection'
import { ResponseSummary } from './-components/ResponseSummary'
import { invitationQueryKey, useInvitationPage, usePersonalLinkSecret } from './-personalLink'

export const Route = createFileRoute('/_public/invitation/')({ component: ResponsePage })

/** What the section of the response shows for one personal link: the form, or the stored response after a save made through it. The values always come from the server. The receipt of the save shows only while the server still reports what was saved. `form` comes from changing a stored response and moves the focus to the question, `answering` keeps the form while the member answers, so a refetch never replaces a draft. Without a choice for the current link the page shows the stored response or, without one, the form. */
type View = 'form' | 'answering' | { saved: ResponseValues }

/** The page a member reaches through the personal link of an invitation. A link the gathering does not know may be the old link of a gathering that joined a project, which then opens the page of the project. */
function ResponsePage() {
  const translate = useTranslate()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const secret = usePersonalLinkSecret()
  const page = useInvitationPage(secret)
  const moved = useProjectPage(page.data?.status === 404 ? secret : '')
  const [chosen, setChosen] = useState<{ secret: string; view: View } | null>(null)
  if (chosen !== null && chosen.secret !== secret) setChosen(null)
  const view = chosen?.secret === secret ? chosen.view : null

  if (moved.data?.status === 200) return <Navigate to="/project" hash={secret} replace />
  if (moved.isError && !moved.data) throw moved.error
  if (page.data?.status === 404 && moved.isPending) return null
  if (secret === '' || page.data?.status === 404) return <InvalidLink text={translate('invitation-invalid')} />
  const data = loadedData(page)
  if (!data) return null
  const { gathering, state, firstName, response, attendees, calendar, instanceTimeZone } = data
  const [firstDay, lastDay] = [dayOf(gathering.start), dayOf(gathering.end)]
  const times = hasTimes(gathering) ? { start: gathering.start, end: gathering.end, instanceTimeZone } : undefined
  const lastDayToAnswer = gathering.lastDayToAnswer ? formatDay(gathering.lastDayToAnswer, locale) : undefined
  const changeable = translate('response-changeable', { day: lastDayToAnswer ?? formatDay(format(subDays(parseISO(firstDay), 1), 'yyyy-MM-dd'), locale) })

  function showStored(stored: ResponseValues) {
    return reloadAfterSave<typeof page.data>(queryClient, invitationQueryKey(secret), (shown) => (shown?.status === 200 ? { ...shown, data: { ...shown.data, response: stored } } : shown))
  }

  async function save(values: ResponseValues): Promise<SaveResult> {
    const result = await answer(values, authorization(secret))
    if (result.status === 200) {
      await showStored(result.data)
      return { status: 'saved', values: result.data }
    }
    if (result.status === 422) return { status: 'invalid', errors: result.data.errors }
    return { status: 'failed', failure: messageOfAnswer(result, linkTexts) }
  }

  const choose = (next: View) => setChosen({ secret, view: next })
  const saved = (values: ResponseValues) => choose({ saved: values })
  const change = () => choose('form')
  const editing = view === 'form' || view === 'answering'
  const receipt = typeof view === 'object' && view !== null && Boolean(response && sameResponse(view.saved, response))

  function open() {
    if (response && !editing) {
      return <ResponseSummary values={response} firstDay={firstDay} lastDay={lastDay} saved={receipt} changeable={changeable} onChange={change} />
    }
    return (
      <Section>
        <ResponseForm
          key={secret}
          question={translate('response-question', { firstName })}
          intro={lastDayToAnswer && <p>{translate('response-last-day', { day: lastDayToAnswer })}</p>}
          visibility={translate('response-visibility')}
          changeable={changeable}
          firstDay={firstDay}
          lastDay={lastDay}
          daysProbable={gathering.daysProbable}
          times={times}
          initial={response}
          focusQuestion={view === 'form'}
          outOfDate={page.isError}
          onSave={save}
          onSaved={saved}
          onAnswer={editing ? undefined : () => choose('answering')}
        />
      </Section>
    )
  }

  function deadlinePassed() {
    if (receipt && response?.status === 'declined') return <ResponseSummary values={response} firstDay={firstDay} lastDay={lastDay} saved />
    const closedDay = translate('response-deadline-passed', { day: lastDayToAnswer ?? '' })
    if (response?.status === 'declined' && !editing) {
      return (
        <Section>
          <h2>{translate('response-deadline-passed-title')}</h2>
          <p className="mt-2">{closedDay}</p>
          <p className="mt-2">{translate('response-yours', { answer: ownAnswer(translate, response) })}</p>
        </Section>
      )
    }
    return (
      <Section>
        <ResponseForm
          key={secret}
          question={translate('response-deadline-passed-title')}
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
          outOfDate={page.isError}
          onSave={save}
          onSaved={saved}
          onAnswer={editing ? undefined : () => choose('answering')}
        />
      </Section>
    )
  }

  function closed(kind: 'cancelled' | 'taken-out' | 'begun' | 'ended') {
    return (
      <Section>
        <h2>{translate(`invitation-closed-${kind}-title`)}</h2>
        <p className="mt-2">{translate(`invitation-closed-${kind}`)}</p>
        {response && (kind === 'begun' || kind === 'ended') && <p className="mt-2">{translate('response-yours', { answer: ownAnswer(translate, response) })}</p>}
      </Section>
    )
  }

  return (
    <>
      <LastState key={`last-state-${secret}`} queries={[page]} />
      <Section>
        <p className="font-heading font-medium text-muted-foreground italic">
          {placesWithMonth(gathering, firstDay, locale, translate, translate('place-to-follow'))}
        </p>
        <PageTitle
          title={gathering.title}
          tabTitle={state === 'cancelled' ? translate('invitation-cancelled-tab', { title: gathering.title }) : gathering.title}
        />
        <div className="mt-3">
          <DayStrip firstDay={firstDay} lastDay={lastDay} cancelled={state === 'cancelled'} />
        </div>
        <GatheringTimes gathering={gathering} instanceTimeZone={instanceTimeZone} className={cn('mt-2', state === 'cancelled' && 'text-muted-foreground')} />
        {gathering.projectNames.length > 0 && (
          <p className="mt-2 text-sm wrap-anywhere text-muted-foreground">{translate('gathering-part-of', { count: gathering.projectNames.length, names: joinPlaces(gathering.projectNames, locale) })}</p>
        )}
        {gathering.description && <p className="mt-4 whitespace-pre-line">{gathering.description}</p>}
      </Section>
      {state === 'open' && open()}
      {state === 'deadlinePassed' && deadlinePassed()}
      {(state === 'cancelled' || state === 'begun' || state === 'ended') && closed(state)}
      {state === 'takenOut' && closed('taken-out')}
      {calendar && <CalendarSection key={secret} secret={secret} />}
      {attendees && <Attendees attendees={attendees} />}
    </>
  )
}
