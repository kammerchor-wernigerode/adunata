import { useQueryClient } from '@tanstack/react-query'
import { format, parseISO, subDays } from 'date-fns'
import { createFileRoute } from '@tanstack/react-router'
import { answer } from '@/api/generated/api'
import type { ResponseValues } from '@/api/generated/model'
import { DayStrip } from '@/components/DayStrip'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { ResponseForm, type SaveResult } from '@/components/ResponseForm'
import { formatDay } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { carSummary } from '@/lib/car'
import { dataOf } from '@/lib/dataOf'
import { Attendees } from './-components/Attendees'
import { CalendarDownload } from './-components/CalendarDownload'
import { authorization, invitationQueryKey, useInvitationPage, usePersonalLinkSecret } from './-personalLink'

export const Route = createFileRoute('/invitation/')({ staticData: { width: 'reading' }, component: ResponsePage })

/** The page a member reaches through the personal link of an invitation. */
function ResponsePage() {
  const translate = useTranslate()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const secret = usePersonalLinkSecret()
  const page = useInvitationPage(secret)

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
  const lastDayToAnswer = gathering.lastDayToAnswer ? formatDay(gathering.lastDayToAnswer, locale) : undefined
  const lastDayToChange = lastDayToAnswer ?? formatDay(format(subDays(parseISO(gathering.firstDay), 1), 'yyyy-MM-dd'), locale)

  async function save(values: ResponseValues): Promise<SaveResult> {
    const result = await answer(values, authorization(secret))
    if (result.status === 200) {
      await queryClient.invalidateQueries({ queryKey: invitationQueryKey(secret) })
      return { status: 'saved', values: result.data }
    }
    if (result.status === 422) return { status: 'invalid', errors: result.data.errors }
    return { status: 'failed' }
  }

  function yours() {
    return (
      response && (
        <p className="mt-2">
          {translate('response-yours')}: {translate(`response-status-${response.status}`)}
          {typeof response.car === 'boolean' && `, ${carSummary(translate, response)}`}
        </p>
      )
    )
  }

  return (
    <>
      <Section>
        <p className="font-heading font-medium text-muted-foreground italic">
          {gathering.location}, {formatDay(gathering.firstDay, locale, { month: 'long', year: 'numeric' })}
        </p>
        <PageTitle title={gathering.title} />
        <div className="mt-3">
          <DayStrip firstDay={gathering.firstDay} lastDay={gathering.lastDay} cancelled={state === 'cancelled'} />
        </div>
        {gathering.description && <p className="mt-4 whitespace-pre-line">{gathering.description}</p>}
      </Section>
      <Section>
        {state === 'open' && (
          <>
            <ResponseForm
              key={secret}
              question={translate('response-question', { firstName })}
              deadline={lastDayToAnswer && translate('response-last-day', { day: lastDayToAnswer })}
              visibility={translate('response-visibility')}
              changeable={translate('response-changeable', { day: lastDayToChange })}
              firstDay={gathering.firstDay}
              lastDay={gathering.lastDay}
              initial={response}
              saveNotice={
                lastDayToAnswer
                  ? translate('response-saved-deadline', { day: lastDayToAnswer })
                  : translate('response-saved', { day: formatDay(gathering.firstDay, locale) })
              }
              onSave={save}
            />
          </>
        )}
        {state === 'deadlinePassed' && (
          <>
            <p role="status" className="font-semibold">
              {translate('invitation-state-deadlinePassed', { day: lastDayToAnswer ?? '' })}
            </p>
            {yours()}
            <div className="mt-4">
              <ResponseForm
                key={secret}
                question={translate('response-question', { firstName })}
                firstDay={gathering.firstDay}
                lastDay={gathering.lastDay}
                initial={response}
                saveNotice={translate('response-saved-late')}
                declineOnly
                onSave={save}
              />
            </div>
          </>
        )}
        {state !== 'open' && state !== 'deadlinePassed' && (
          <>
            <p role="status" className="font-semibold">
              {translate(`invitation-state-${state}`)}
            </p>
            {yours()}
          </>
        )}
      </Section>
      {calendar && <CalendarDownload secret={secret} />}
      {attendees && <Attendees attendees={attendees} />}
    </>
  )
}
