import { useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { getGathering, getOverviewQueryKey, resend, resendCancellation } from '@/api/generated/api'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import type { Outcome } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { messageOfAnswerBelow } from '@/lib/refusal'
import { resultRendered } from '@/lib/resultRendered'
import { showQueuedMail } from './queuedMail'
import { needsNotice, offersMail, type RowMails } from './useRowMails'

/** The notice with the sign of a warning about a failed mail or a revoked link in a row of the overview, with the action to send the mail again, which asks first. An open gathering sends the invitation again, a cancelled one only a failed mail as the cancellation, and an ended one offers no action. After a send the row shows the new mail as waiting, without the action, until the overview has loaded again. The action moves below the warning when the row lacks the space. Renders nothing for a row without a notice and for a row that is not notified yet. */
export function MailNotice({ row, gathering, mails }: { row: OverviewRow; gathering: Gathering; mails: RowMails }) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const openerId = `send-mail-${row.invitationId}`
  const noticeId = `mail-sent-${row.invitationId}`
  const sent = mails.sent.find(({ invitationId }) => invitationId === row.invitationId)
  const { cancelled } = gathering
  const mail = cancelled ? 'cancellation' : 'invitation'
  const name = `${row.firstName} ${row.lastName}`
  const mailFailed = row.mail === 'failed'
  const noticed = needsNotice(row)
  if (!noticed && !sent) return null

  function loadOverviewAgain() {
    return queryClient.invalidateQueries({ queryKey: getOverviewQueryKey(gathering.id) })
  }

  function awaitsReminder({ status, active }: OverviewRow) {
    return !cancelled && status === 'pending' && (active || gathering.projectIds.length === 0)
  }

  async function send(): Promise<Outcome> {
    const result = await (cancelled ? resendCancellation : resend)(row.invitationId)
    if (result.status === 404) void loadOverviewAgain()
    if (result.status !== 204) return messageOfAnswerBelow({ read: () => getGathering(gathering.id), gone: 'error-gathering-gone' }, result, { gone: 'error-invitation-gone' })
    mails.remember({ invitationId: row.invitationId })
    await showQueuedMail(queryClient, gathering.id, (shown) =>
      shown.invitationId === row.invitationId ? { ...shown, mail: 'waiting', linkActive: shown.linkActive || !cancelled, remindable: awaitsReminder(shown) } : shown,
    )
    await resultRendered()
    mails.remember({ invitationId: row.invitationId, notice: cancelled ? 'invitation-cancellation-resent' : 'invitation-resent' })
    void loadOverviewAgain()
    return true
  }

  function passFocusOn(notice: HTMLDivElement | null) {
    return () => {
      if (!notice?.contains(document.activeElement)) return
      queueMicrotask(() => {
        if (document.activeElement === document.body) (document.getElementById(openerId) ?? document.getElementById(noticeId))?.focus()
      })
    }
  }

  function ask() {
    mails.ask({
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
          {offersMail(row, gathering) && (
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
        {sent?.notice && (
          <Alert ref={passFocusOn} id={noticeId} variant="success" tabIndex={-1}>
            {translate(sent.notice, { name: row.firstName })}
          </Alert>
        )}
      </div>
    </div>
  )
}
