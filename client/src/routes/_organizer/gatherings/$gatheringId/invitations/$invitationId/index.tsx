import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Navigate, redirect } from '@tanstack/react-router'
import { useId, useState } from 'react'
import {
  answerForMember,
  getOverviewQueryKey,
  getOverviewQueryOptions,
  getReadSettingsQueryOptions,
  resend,
  revoke,
  useGetGathering,
  useOverview,
} from '@/api/generated/api'
import type { OverviewRow, ResponseValues } from '@/api/generated/model'
import { destinationSteps, gatheringStep, nameFrom, type Step } from '@/app/steps'
import { ActionButton } from '@/components/ActionButton'
import { MailQuestion, type MailToAsk } from '@/components/MailQuestion'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { TwoGroups } from '@/components/TwoGroups'
import { ResponseForm, type SaveResult } from '@/participation/ResponseForm'
import { StatusBadge } from '@/participation/StatusBadge'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { formatDateTime, isKnownTimeZone } from '@/l10n/dates'
import { type Message, useLocale, useTranslate } from '@/l10n/translate'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { answeredData, loadedData } from '@/lib/source'
import { useGatheringSpan } from '@/hooks/useGatheringTimes'
import { settingsUntilFailure, useInstanceTimeZone } from '@/hooks/useInstanceTimeZone'
import { dayOf, hasTimes } from '@/lib/dayOrTime'
import { reloadAfterSave } from '@/lib/reloadAfterSave'
import { formTexts, messageOfAnswer } from '@/lib/refusal'
import { sessionHasEnded } from '@/lib/session'
import { loadGathering } from '../../../-components/loadGathering'
import { TakeOffGathering } from './-components/TakeOffGathering'

const invitationTexts = { gone: 'error-invitation-gone' }

const invitationStep: Step = {
  to: '/gatherings/$gatheringId/invitations/$invitationId',
  text: 'invitation-page-title',
  name: ({ gatheringId, invitationId }) =>
    nameFrom(getOverviewQueryOptions(Number(gatheringId)), ({ rows }) => {
      const row = rows.find((candidate) => String(candidate.invitationId) === invitationId)
      return row && `${row.firstName} ${row.lastName}`
    }),
}

export const Route = createFileRoute('/_organizer/gatherings/$gatheringId/invitations/$invitationId/')({
  staticData: { steps: [destinationSteps.gatherings, gatheringStep, invitationStep] },
  loader: async ({ context: { queryClient }, params: { gatheringId, invitationId } }) => {
    void queryClient.prefetchQuery(getReadSettingsQueryOptions({ query: settingsUntilFailure }))
    const [, overview] = await Promise.all([loadGathering(queryClient, gatheringId), queryClient.query(getOverviewQueryOptions(Number(gatheringId)))])
    const rows = answeredData(overview)?.rows
    if (rows && !rows.some((row) => String(row.invitationId) === invitationId)) throw redirect({ to: '/gatherings/$gatheringId', params: { gatheringId } })
  },
  component: InvitationPage,
})

/** One invitation as organizers manage it: the response on the member's behalf, the personal link and, for a member of a line-up, taking the member off this gathering. */
function InvitationPage() {
  const translate = useTranslate()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const { gatheringId, invitationId } = Route.useParams()
  const gathering = useGetGathering(Number(gatheringId))
  const overview = useOverview(Number(gatheringId))
  const [notice, setNotice] = useState<Message>()
  const [mail, setMail] = useState<MailToAsk>()
  const { action, pending, failure, submit, reset } = useSubmission()
  const sendId = useId()
  const revokeId = useId()
  const gatheringData = loadedData(gathering)
  const overviewData = loadedData(overview)
  const span = useGatheringSpan(gatheringData)
  const { timeZone, pending: timeZonePending } = useInstanceTimeZone()
  if (!gatheringData || !overviewData) return null
  const row = overviewData.rows.find((candidate) => String(candidate.invitationId) === invitationId)
  if (!row) return <Navigate to="/gatherings/$gatheringId" params={{ gatheringId }} />
  const { invitationId: invitation, firstName } = row
  const { start, end, cancelled, ended } = gatheringData
  const [firstDay, lastDay] = [dayOf(start), dayOf(end)]
  const name = `${row.firstName} ${row.lastName}`
  const overviewKey = getOverviewQueryKey(Number(gatheringId))
  const refresh = () => queryClient.invalidateQueries({ queryKey: overviewKey })

  function showStored(stored: ResponseValues) {
    const changed: Partial<OverviewRow> = { ...stored, changedBy: 'organizer', changedAt: new Date().toISOString() }
    return reloadAfterSave<typeof overview.data>(queryClient, overviewKey, (shown) =>
      shown?.status === 200
        ? { ...shown, data: { ...shown.data, rows: shown.data.rows.map((other) => (other.invitationId === invitation ? { ...other, ...changed } : other)) } }
        : shown,
    )
  }

  async function act(request: typeof resend | typeof revoke, success: string): Promise<Outcome> {
    setNotice(undefined)
    const result = await request(invitation)
    if (result.status !== 204) return messageOfAnswer(result, invitationTexts)
    await refresh()
    setNotice({ id: success, args: { name: firstName } })
    return true
  }

  function askToSend(title: string, replacesLink: boolean) {
    reset()
    setMail({
      openerId: sendId,
      label: translate('invitation-send'),
      title: translate('invitation-send-title', { name }),
      description: translate('invitation-send-text', { name, title }),
      replacesLink,
      send: () => act(resend, 'invitation-resent'),
    })
  }

  return (
    <>
      <PageTitle title={translate('invitation-page-title', { name })} subtitle={span} />
      <NarrowColumn>
        <p className="-mt-2 flex max-w-reading flex-wrap items-center gap-2">
          <StatusBadge status={row.status} />
          {row.changedBy && row.changedAt && timeZone && isKnownTimeZone(timeZone) && (
            <span className="text-sm text-muted-foreground">
              {translate(`invitation-changed-by-${row.changedBy}`, { at: formatDateTime(row.changedAt, locale, timeZone) })}
            </span>
          )}
        </p>
        <TwoGroups
          pair="cards"
          left={
            <Section>
              <ResponseForm
                question={translate('response-question-for', { name })}
                firstDay={firstDay}
                lastDay={lastDay}
                times={hasTimes(gatheringData) ? { start: gatheringData.start, end: gatheringData.end, instanceTimeZone: timeZone, timeZonePending } : undefined}
                initial={row.status === 'pending' ? null : { ...row, status: row.status }}
                saveNotice={translate('response-saved-for', { name })}
                onSave={async (values): Promise<SaveResult> => {
                  const result = await answerForMember(row.invitationId, values)
                  if (result.status === 200) {
                    await showStored(result.data)
                    return { status: 'saved', values: result.data }
                  }
                  if (result.status === 422) return { status: 'invalid', errors: result.data.errors }
                  if (result.status === 401) void sessionHasEnded(queryClient)
                  return { status: 'failed', failure: messageOfAnswer(result, { ...formTexts, ...invitationTexts }) }
                }}
              />
            </Section>
          }
          right={
            <>
              {!cancelled && !ended && (
                <Section aria-labelledby="link-heading">
                  <h2 id="link-heading" className="mb-2">
                    {translate('invitation-link-title')}
                  </h2>
                  <p className="mb-3 text-sm text-muted-foreground">
                    {row.notified ? translate(row.linkActive ? 'invitation-link-active' : 'invitation-link-revoked') : translate('notify-not-notified')}
                    {row.notified && row.mail ? `, ${translate(`invitation-mail-${row.mail}`)}` : ''}
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      id={sendId}
                      variant="outline"
                      disabled={pending}
                      className="h-auto min-h-11 max-w-full py-2 whitespace-normal"
                      onClick={() => askToSend(gatheringData.title, row.notified && row.linkActive)}
                    >
                      {translate('invitation-send')}
                    </Button>
                    {row.notified && row.linkActive && (
                      <ActionButton
                        id={revokeId}
                        variant="outline"
                        action={action}
                        runningText="running-save"
                        onClick={() =>
                          submit(() => act(revoke, 'invitation-revoked'), revokeId)
                        }
                      >
                        {translate('invitation-revoke')}
                      </ActionButton>
                    )}
                  </div>
                  <div role="status" className="mt-3 empty:mt-0">
                    {notice && <Alert variant="success">{translate(notice.id, notice.args)}</Alert>}
                  </div>
                  <div role="alert" className="mt-3 empty:mt-0">
                    {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
                  </div>
                </Section>
              )}
              <TakeOffGathering key={row.invitationId} gathering={gatheringData} invitationId={row.invitationId} name={name} />
            </>
          }
        />
      </NarrowColumn>
      <MailQuestion mail={mail} onClose={() => setMail(undefined)} />
    </>
  )
}
