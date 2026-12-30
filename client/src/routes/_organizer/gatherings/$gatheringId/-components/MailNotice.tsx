import { useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { getOverviewQueryKey, resend, resendCancellation } from '@/api/generated/api'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import type { MailToAsk } from '@/components/MailQuestion'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import type { Outcome } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { messageOfAnswer } from '@/lib/refusal'
import { resultRendered } from '@/lib/resultRendered'
import { showQueuedMail } from './queuedMail'

/** The notice with the sign of a warning about a failed mail or a revoked link in a row of the overview, with the action to send the mail again, which asks first. An open gathering sends the invitation again, a cancelled one only a failed mail as the cancellation, and an ended one offers no action. After a send the row shows the new mail as waiting, without the action, until the overview has loaded again. The action moves below the warning when the row lacks the space. Renders nothing for a row without a notice and for a row that is not notified yet. */
export function MailNotice({ row, gathering, onAsk }: { row: OverviewRow; gathering: Gathering; onAsk: (mail: MailToAsk) => void }) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const openerId = `send-mail-${row.invitationId}`
  const noticeId = `mail-sent-${row.invitationId}`
  const [resent, setResent] = useState<string>()
  const [queued, setQueued] = useState(false)
  const { cancelled } = gathering
  const mail = cancelled ? 'cancellation' : 'invitation'
  const name = `${row.firstName} ${row.lastName}`
  const mailFailed = row.mail === 'failed'
  const noticed = row.notified && (mailFailed || !row.linkActive)
  const resendable = noticed && !gathering.ended && (mailFailed || !cancelled)
  if (resent && resendable) setResent(undefined)
  if (!noticed && !resent && !queued) return null

  async function send(): Promise<Outcome> {
    const result = await (cancelled ? resendCancellation : resend)(row.invitationId)
    if (result.status !== 204) return messageOfAnswer(result, { gone: 'error-invitation-gone' })
    setQueued(true)
    await showQueuedMail(queryClient, gathering.id, (shown) =>
      shown.invitationId === row.invitationId ? { ...shown, mail: 'waiting', linkActive: shown.linkActive || !cancelled } : shown,
    )
    await resultRendered()
    setQueued(false)
    setResent(cancelled ? 'invitation-cancellation-resent' : 'invitation-resent')
    await queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(gathering.id) })
    return true
  }

  function ask() {
    onAsk({
      openerId,
      noticeId,
      label: translate(`${mail}-send`),
      title: translate(`${mail}-send-title`, { name }),
      description: translate(`${mail}-send-text`, { name, title: gathering.title }),
      replacesLink: !cancelled && row.linkActive,
      send,
    })
  }

  return (
    <div className="flex flex-col gap-2">
      {noticed && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-foreground">
          <span className="inline-flex items-center gap-2">
            <TriangleAlert data-slot="sign" aria-hidden="true" className="size-5 shrink-0 text-warning" />
            {mailFailed ? translate('invitation-mail-failed') : translate('invitation-link-revoked')}
          </span>
          {resendable && (
            <Button
              id={openerId}
              size="sm"
              variant="outline"
              aria-label={translate(`${mail}-send-name`, { name })}
              className="h-auto min-h-8 max-w-full py-1 whitespace-normal"
              onClick={ask}
            >
              {translate(`${mail}-send`)}
            </Button>
          )}
        </div>
      )}
      <div role="status" className="empty:-mt-2">
        {resent && (
          <Alert id={noticeId} variant="success" tabIndex={-1}>
            {translate(resent, { name: row.firstName })}
          </Alert>
        )}
      </div>
    </div>
  )
}
