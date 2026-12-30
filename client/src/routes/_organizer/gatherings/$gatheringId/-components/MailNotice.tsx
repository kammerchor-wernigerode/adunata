import { useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { getOverviewQueryKey, resend, resendCancellation } from '@/api/generated/api'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { Alert } from '@/components/ui/alert'
import { focusRestsOn } from '@/hooks/useFocusAfterSave'
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { messageOfAnswer } from '@/lib/refusal'
import { showQueuedMail } from './queuedMail'
import type { TakenOutHandler } from './rows'

type MailNoticeProps = {
  row: OverviewRow
  gathering: Gathering
  onTakenOut: TakenOutHandler
}

/** The notice with the sign of a warning about a failed mail or a revoked link in a row of the overview, with the action to resend. An open gathering sends the invitation again, a cancelled one only a failed mail as the cancellation, and an ended one offers no action. After a send the row shows the new mail as waiting, without the action, until the overview has loaded again. The action moves below the warning when the row lacks the space. Renders nothing for a row without a notice and for a row that is not notified yet. */
export function MailNotice({ row, gathering, onTakenOut }: MailNoticeProps) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const { action, pending, failure, submit, reset } = useSubmission()
  const resendId = useId()
  const success = useRef<HTMLDivElement>(null)
  const [resent, setResent] = useState<{ row: OverviewRow; text: string }>()
  const mailFailed = row.mail === 'failed'
  const noticed = row.notified && (mailFailed || !row.linkActive)
  const resendable = noticed && !gathering.ended && (mailFailed || !gathering.cancelled)
  const showsSuccess = resent !== undefined && !resendable
  if (resent && resendable && !pending && row !== resent.row) setResent(undefined)

  useEffect(() => {
    if (failure && !resendable) reset()
  })

  useEffect(() => {
    if (showsSuccess && success.current && focusRestsOn(success.current)) success.current.focus()
  }, [showsSuccess])

  if (!noticed && !showsSuccess) return null
  const send = gathering.cancelled ? resendCancellation : resend
  return (
    <div className="flex flex-col gap-2">
      {noticed && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-foreground">
          <span className="inline-flex items-center gap-2">
            <TriangleAlert data-slot="sign" aria-hidden="true" className="size-5 shrink-0 text-warning" />
            {mailFailed ? translate('invitation-mail-failed') : translate('invitation-link-revoked')}
          </span>
          {resendable && (
            <ActionButton
              id={resendId}
              size="sm"
              variant="outline"
              action={action}
              runningText="running-send"
              aria-label={translate('overview-resend-name', { name: `${row.firstName} ${row.lastName}` })}
              onClick={() =>
                submit(async () => {
                  await onTakenOut(undefined)
                  const result = await send(row.invitationId)
                  if (result.status === 404) {
                    await onTakenOut(row)
                    return true
                  }
                  if (result.status !== 204) return messageOfAnswer(result)
                  await showQueuedMail(queryClient, gathering.id, (shown) =>
                    shown.invitationId === row.invitationId ? { ...shown, mail: 'waiting', linkActive: shown.linkActive || !gathering.cancelled } : shown,
                  )
                  setResent({ row, text: gathering.cancelled ? 'invitation-cancellation-resent' : 'invitation-resent' })
                  await queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(gathering.id) })
                  return true
                }, resendId)
              }
            >
              {translate('invitation-resend')}
            </ActionButton>
          )}
        </div>
      )}
      <div role="status" className="empty:-mt-2">
        {showsSuccess && (
          <Alert ref={success} variant="success" tabIndex={-1}>
            {translate(resent.text, { name: row.firstName })}
          </Alert>
        )}
      </div>
      <div role="alert" className="empty:hidden">
        {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
      </div>
    </div>
  )
}
