import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useId, useState } from 'react'
import {
  answerForMember,
  getGathering,
  getOverviewQueryKey,
  getOverviewQueryOptions,
  getReadSettingsQueryOptions,
  resend,
  revoke,
  useGetGathering,
  useListLineUpAt,
  useOverview,
} from '@/api/generated/api'
import type { Gathering, OverviewRow, ResponseValues } from '@/api/generated/model'
import { destinationSteps, gatheringStep, nameFrom, type Step } from '@/app/steps'
import { NotFound } from '@/app/NotFound'
import { ActionButton } from '@/components/ActionButton'
import { FailureAlert } from '@/components/FailureAlert'
import { LastState } from '@/components/LastState'
import { MailQuestion, type MailToAsk } from '@/components/MailQuestion'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { RecordGone } from '@/components/RecordGone'
import { Section } from '@/components/Section'
import { TwoGroups } from '@/components/TwoGroups'
import { ResponseForm, type SaveResult } from '@/participation/ResponseForm'
import { StatusBadge } from '@/participation/StatusBadge'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { formatDateTime, isKnownTimeZone } from '@/l10n/dates'
import { type Message, useLocale, useTranslate } from '@/l10n/translate'
import { useLast } from '@/hooks/useLast'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { answeredData, availableData, dataUnlessGone, isGone, queriesAbovePage } from '@/lib/source'
import { useGatheringSpan } from '@/hooks/useGatheringTimes'
import { settingsUntilFailure, useInstanceTimeZone } from '@/hooks/useInstanceTimeZone'
import { dayOf, hasTimes } from '@/lib/dayOrTime'
import { reportMissing } from '@/lib/missingRecords'
import { reloadAfterSave } from '@/lib/reloadAfterSave'
import { formTexts, messageOfAnswerBelow } from '@/lib/refusal'
import { loadGathering } from '../../../-components/loadGathering'
import { changeOverviewRows, withInvitationQueued } from '../../../-components/overviewRows'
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
  remountDeps: ({ params }) => params,
  loader: async (load) => {
    const { queryClient } = load.context
    const { gatheringId, invitationId } = load.params
    void queryClient.prefetchQuery(getReadSettingsQueryOptions({ query: settingsUntilFailure }))
    const [, overview] = await Promise.all([loadGathering(load), queryClient.query(getOverviewQueryOptions(Number(gatheringId)))])
    if (overview.status === 404) reportMissing('gathering', load)
    else if (answeredData(overview)?.rows.every((row) => String(row.invitationId) !== invitationId)) reportMissing('invitation', load)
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
  const [asking, setAsking] = useState(false)
  const [retriedAbove, setRetriedAbove] = useState(false)
  const [mail, setMail] = useState<MailToAsk>()
  const { action, pending, failure, submit, reset } = useSubmission()
  const sendId = useId()
  const revokeId = useId()
  const gatheringData = useLast(dataUnlessGone(gathering))
  const overviewData = dataUnlessGone(overview)
  const span = useGatheringSpan(gatheringData, 'at-start')
  const { timeZone, pending: timeZonePending } = useInstanceTimeZone()
  const currentRow = overviewData?.rows.find((candidate) => String(candidate.invitationId) === invitationId)
  const row = useLast(currentRow)
  const inProject = gatheringData !== undefined && gatheringData.projectIds.length > 0 && !gatheringData.cancelled && !gatheringData.ended
  const lineUpAt = useListLineUpAt(Number(gatheringId), { query: { enabled: inProject } })
  const gatheringGone = [gathering, overview, lineUpAt].some(isGone)
  if (!gatheringData) return null
  if (!row) return overviewData ? <NotFound data="invitation" /> : null
  const { invitationId: invitation, firstName } = row
  const { start, end, cancelled, ended } = gatheringData
  const [firstDay, lastDay] = [dayOf(start), dayOf(end)]
  const name = `${row.firstName} ${row.lastName}`
  const overviewKey = getOverviewQueryKey(Number(gatheringId))
  const offersTakeOff = inProject && availableData(lineUpAt)?.some((member) => member.invitationId === invitation && !member.takenOut) === true
  const above = queriesAbovePage(inProject && !offersTakeOff ? [gathering, overview, lineUpAt] : [gathering, overview], offersTakeOff ? [[lineUpAt]] : [], retriedAbove)
  const gatheringAbove = { read: () => getGathering(Number(gatheringId)), gone: 'error-gathering-gone' }
  const refresh = () => queryClient.invalidateQueries({ queryKey: overviewKey })

  function showStored(stored: ResponseValues) {
    const changed: Partial<OverviewRow> = { ...stored, changedBy: 'organizer', changedAt: new Date().toISOString(), remindable: false }
    return reloadAfterSave<typeof overview.data>(queryClient, overviewKey, (shown) =>
      shown?.status === 200
        ? { ...shown, data: { ...shown.data, rows: shown.data.rows.map((other) => (other.invitationId === invitation ? { ...other, ...changed } : other)) } }
        : shown,
    )
  }

  async function act(request: typeof resend | typeof revoke, success: string, change: (shown: OverviewRow) => OverviewRow): Promise<Outcome> {
    setNotice(undefined)
    const result = await request(invitation)
    if (result.status !== 204) return messageOfAnswerBelow(gatheringAbove, result, invitationTexts)
    await changeOverviewRows(queryClient, Number(gatheringId), (shown) => (shown.invitationId === invitation ? change(shown) : shown))
    void refresh()
    setNotice({ id: success, args: { name: firstName } })
    return true
  }

  function askToSend(to: Gathering, replacesLink: boolean) {
    reset()
    setMail({
      openerId: sendId,
      label: translate('invitation-send'),
      title: translate('invitation-send-title', { name }),
      description: translate('invitation-send-text', { name, title: to.title }),
      replacesLink,
      send: () => act(resend, 'invitation-resent', (shown) => withInvitationQueued(shown, to)),
    })
  }

  return (
    <>
      <RecordGone record={gatheringGone ? 'gathering' : 'invitation'} gone={gatheringGone || (overviewData !== undefined && !currentRow && !asking)} />
      <LastState queries={above} areas={['this-gathering-heading']} onRetryChange={setRetriedAbove} />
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
                daysProbable={gatheringData.daysProbable}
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
                  return { status: 'failed', failure: await messageOfAnswerBelow(gatheringAbove, result, { ...formTexts, ...invitationTexts }) }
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
                      onClick={() => askToSend(gatheringData, row.notified && row.linkActive)}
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
                          submit(() => act(revoke, 'invitation-revoked', (shown) => ({ ...shown, linkActive: false, remindable: false })), revokeId)
                        }
                      >
                        {translate('invitation-revoke')}
                      </ActionButton>
                    )}
                  </div>
                  <div role="status" aria-live="polite" className="mt-3 empty:mt-0">
                    {notice && <Alert variant="success">{translate(notice.id, notice.args)}</Alert>}
                  </div>
                  <div role="alert" className="mt-3 empty:mt-0">
                    {failure && <FailureAlert failure={failure} />}
                  </div>
                </Section>
              )}
              <TakeOffGathering gathering={gatheringData} invitationId={row.invitationId} name={name} warnedAbove={above.length > 0} onQuestionChange={setAsking} />
            </>
          }
        />
      </NarrowColumn>
      <MailQuestion mail={mail} onClose={() => setMail(undefined)} />
    </>
  )
}
