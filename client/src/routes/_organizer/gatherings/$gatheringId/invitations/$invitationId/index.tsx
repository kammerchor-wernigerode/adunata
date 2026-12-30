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
import type { OverviewRow, ResponseValues } from '@/api/generated/model'
import { destinationSteps, gatheringStep, nameFrom, type Step } from '@/app/steps'
import { NotFound } from '@/app/NotFound'
import { ActionButton } from '@/components/ActionButton'
import { FailureAlert } from '@/components/FailureAlert'
import { LastState } from '@/components/LastState'
import { NarrowColumn } from '@/components/NarrowColumn'
import { PageTitle } from '@/components/PageTitle'
import { RecordGone } from '@/components/RecordGone'
import { Section } from '@/components/Section'
import { TwoGroups } from '@/components/TwoGroups'
import { ResponseForm, type SaveResult } from '@/participation/ResponseForm'
import { StatusBadge } from '@/participation/StatusBadge'
import { Alert } from '@/components/ui/alert'
import { formatDateTime, isKnownTimeZone } from '@/l10n/dates'
import { type Message, useLocale, useTranslate } from '@/l10n/translate'
import { useLast } from '@/hooks/useLast'
import { useSubmission } from '@/hooks/useSubmission'
import { answeredData, availableData, dataUnlessGone, isGone, queriesAbovePage } from '@/lib/source'
import { useGatheringSpan } from '@/hooks/useGatheringTimes'
import { settingsUntilFailure, useInstanceTimeZone } from '@/hooks/useInstanceTimeZone'
import { dayOf, hasTimes } from '@/lib/dayOrTime'
import { reportMissing } from '@/lib/missingRecords'
import { reloadAfterSave } from '@/lib/reloadAfterSave'
import { formTexts, messageOfAnswerBelow } from '@/lib/refusal'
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
  const { action, failure, submit } = useSubmission()
  const resendId = useId()
  const revokeId = useId()
  const gatheringData = useLast(dataUnlessGone(gathering))
  const overviewData = dataUnlessGone(overview)
  const span = useGatheringSpan(gatheringData)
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
    const changed: Partial<OverviewRow> = { ...stored, changedBy: 'organizer', changedAt: new Date().toISOString() }
    return reloadAfterSave<typeof overview.data>(queryClient, overviewKey, (shown) =>
      shown?.status === 200
        ? { ...shown, data: { ...shown.data, rows: shown.data.rows.map((other) => (other.invitationId === invitation ? { ...other, ...changed } : other)) } }
        : shown,
    )
  }

  function act(send: typeof resend | typeof revoke, success: string, pressedId: string) {
    setNotice(undefined)
    return submit(async () => {
      const result = await send(invitation)
      if (result.status !== 204) return messageOfAnswerBelow(gatheringAbove, result, invitationTexts)
      await refresh()
      setNotice({ id: success, args: { name: firstName } })
      return true
    }, pressedId)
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
                    <ActionButton
                      id={resendId}
                      variant="outline"
                      action={action}
                      runningText="running-send"
                      onClick={() =>
                        act(resend, 'invitation-resent', resendId)
                      }
                    >
                      {translate('invitation-resend')}
                    </ActionButton>
                    {row.notified && row.linkActive && (
                      <ActionButton
                        id={revokeId}
                        variant="outline"
                        action={action}
                        runningText="running-save"
                        onClick={() =>
                          act(revoke, 'invitation-revoked', revokeId)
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
                    {failure && <FailureAlert failure={failure} />}
                  </div>
                </Section>
              )}
              <TakeOffGathering key={row.invitationId} gathering={gatheringData} invitationId={row.invitationId} name={name} warnedAbove={above.length > 0} onQuestionChange={setAsking} />
            </>
          }
        />
      </NarrowColumn>
    </>
  )
}
