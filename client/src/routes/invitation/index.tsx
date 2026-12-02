import { useQueryClient } from '@tanstack/react-query'
import { format, parseISO, subDays } from 'date-fns'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { answer } from '@/api/generated/api'
import type { ResponseValues } from '@/api/generated/model'
import { DayStrip } from '@/components/DayStrip'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { ResponseForm, type SaveResult } from '@/components/ResponseForm'
import { formatDay } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'
import { Attendees } from './-components/Attendees'
import { CalendarDownload } from './-components/CalendarDownload'
import { ownAnswer } from './-components/ownAnswer'
import { ResponseSummary } from './-components/ResponseSummary'
import { authorization, invitationQueryKey, useInvitationPage, usePersonalLinkSecret } from './-personalLink'

export const Route = createFileRoute('/invitation/')({ staticData: { width: 'reading' }, component: ResponsePage })

/** What the section of the response shows for one personal link: the form, or the response the member has just saved through it. Without a choice for the current link the page shows the stored response or, without one, the form. */
type View = { kind: 'form' } | { kind: 'saved'; values: ResponseValues }

/** The page a member reaches through the personal link of an invitation. */
function ResponsePage() {
  const translate = useTranslate()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const secret = usePersonalLinkSecret()
  const page = useInvitationPage(secret)
  const [views, setViews] = useState<Record<string, View>>({})
  const view = views[secret] ?? null

  if (secret === '' || page.data?.status === 404) {
    return (
      <Section>
        <PageTitle title={translate('invitation-invalid-title')} />
        <p className="mt-2">{translate('invitation-invalid')}</p>
      </Section>
    )
  }
  if (page.isError) throw page.error
  const data = dataOf(page.data)
  if (!data) return null
  const { gathering, state, firstName, response, attendees, calendar } = data
  const { firstDay, lastDay } = gathering
  const lastDayToAnswer = gathering.lastDayToAnswer ? formatDay(gathering.lastDayToAnswer, locale) : undefined
  const changeable = translate('response-changeable', { day: lastDayToAnswer ?? formatDay(format(subDays(parseISO(firstDay), 1), 'yyyy-MM-dd'), locale) })

  async function save(values: ResponseValues): Promise<SaveResult> {
    const result = await answer(values, authorization(secret))
    if (result.status === 200) {
      await queryClient.invalidateQueries({ queryKey: invitationQueryKey(secret) })
      return { status: 'saved', values: result.data }
    }
    if (result.status === 422) return { status: 'invalid', errors: result.data.errors }
    return { status: 'failed' }
  }

  const choose = (next: View) => setViews((previous) => ({ ...previous, [secret]: next }))
  const saved = (values: ResponseValues) => choose({ kind: 'saved', values })
  const change = () => choose({ kind: 'form' })

  function open() {
    if (view?.kind === 'saved') {
      return <ResponseSummary values={view.values} firstDay={firstDay} lastDay={lastDay} saved changeable={changeable} onChange={change} />
    }
    if (response && view === null) {
      return <ResponseSummary values={response} firstDay={firstDay} lastDay={lastDay} saved={false} changeable={changeable} onChange={change} />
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
          initial={response}
          focusQuestion={view?.kind === 'form'}
          onSave={save}
          onSaved={saved}
        />
      </Section>
    )
  }

  function deadlinePassed() {
    if (view?.kind === 'saved' && view.values.status === 'declined' && response?.status === 'declined') return <ResponseSummary values={view.values} firstDay={firstDay} lastDay={lastDay} saved />
    const closedDay = translate('response-deadline-passed', { day: lastDayToAnswer ?? '' })
    if (response?.status === 'declined') {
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
          initial={response}
          declineOnly
          onSave={save}
          onSaved={saved}
        />
      </Section>
    )
  }

  function closed(kind: 'cancelled' | 'begun' | 'ended') {
    return (
      <Section>
        <h2>{translate(`invitation-closed-${kind}-title`)}</h2>
        <p className="mt-2">{translate(`invitation-closed-${kind}`)}</p>
        {response && kind !== 'cancelled' && <p className="mt-2">{translate('response-yours', { answer: ownAnswer(translate, response) })}</p>}
      </Section>
    )
  }

  return (
    <>
      <Section>
        <p className="font-heading font-medium text-muted-foreground italic">
          {gathering.location}, {formatDay(firstDay, locale, { month: 'long', year: 'numeric' })}
        </p>
        <PageTitle
          title={gathering.title}
          tabTitle={state === 'cancelled' ? translate('invitation-cancelled-tab', { title: gathering.title }) : gathering.title}
        />
        <div className="mt-3">
          <DayStrip firstDay={firstDay} lastDay={lastDay} cancelled={state === 'cancelled'} />
        </div>
        {gathering.description && <p className="mt-4 whitespace-pre-line">{gathering.description}</p>}
      </Section>
      {state === 'open' && open()}
      {state === 'deadlinePassed' && deadlinePassed()}
      {(state === 'cancelled' || state === 'begun' || state === 'ended') && closed(state)}
      {calendar && <CalendarDownload secret={secret} />}
      {attendees && <Attendees attendees={attendees} />}
    </>
  )
}
