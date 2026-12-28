import { useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import { getOverviewQueryKey, resend, resendCancellation } from '@/api/generated/api'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { messageOfAnswer } from '@/lib/refusal'
import { showQueuedMail } from './queuedMail'

/** The notice with the sign of a warning about a failed mail or a revoked link in a row of the overview, with the action to resend. An open gathering sends the invitation again, a cancelled one only a failed mail as the cancellation, and an ended one offers no action. After a send the row shows the new mail as waiting, without the action, until the overview has loaded again. The action moves below the warning when the row lacks the space. Renders nothing for a row without a notice and for a row that is not notified yet. */
export function MailNotice({ row, gathering }: { row: OverviewRow; gathering: Gathering }) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const { pending, failure, submit, reset } = useSubmission()
  const resendId = useId()
  const mailFailed = row.mail === 'failed'
  const noticed = row.notified && (mailFailed || !row.linkActive)
  const resendable = noticed && !gathering.ended && (mailFailed || !gathering.cancelled)
  if (failure && !resendable) reset()
  if (!noticed) return null
  const send = gathering.cancelled ? resendCancellation : resend
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-foreground">
        <span className="inline-flex items-center gap-2">
          <TriangleAlert data-slot="sign" aria-hidden="true" className="size-5 shrink-0 text-warning" />
          {mailFailed ? translate('invitation-mail-failed') : translate('invitation-link-revoked')}
        </span>
        {resendable && (
          <Button
            id={resendId}
            size="sm"
            variant="outline"
            disabled={pending}
            aria-label={translate('overview-resend-name', { name: `${row.firstName} ${row.lastName}` })}
            onClick={() =>
              submit(async () => {
                const result = await send(row.invitationId)
                if (result.status !== 204) return messageOfAnswer(result, { gone: 'error-invitation-gone' })
                await showQueuedMail(queryClient, gathering.id, (shown) =>
                  shown.invitationId === row.invitationId ? { ...shown, mail: 'waiting', linkActive: shown.linkActive || !gathering.cancelled } : shown,
                )
                await queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(gathering.id) })
                return true
              }, resendId)
            }
          >
            {translate('invitation-resend')}
          </Button>
        )}
      </div>
      <div role="alert" className="empty:hidden">
        {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
      </div>
    </div>
  )
}
