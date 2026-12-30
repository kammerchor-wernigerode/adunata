import { useState } from 'react'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import type { MailToAsk } from '@/components/MailQuestion'

type SentMail = { invitationId: number; notice?: string }

export type RowMails = {
  ask: (mail: MailToAsk) => void
  sent: SentMail[]
  remember: (mail: SentMail) => void
}

export function needsNotice(row: OverviewRow): boolean {
  return row.notified && (row.mail === 'failed' || !row.linkActive)
}

export function offersMail(row: OverviewRow, { cancelled, ended }: Gathering): boolean {
  return needsNotice(row) && !ended && (row.mail === 'failed' || !cancelled)
}

export function useRowMails(gathering: Gathering, shown: OverviewRow[], ask: RowMails['ask']): RowMails {
  const [sent, setSent] = useState<SentMail[]>([])
  const current = sent.filter(({ invitationId, notice }) => shown.some((row) => row.invitationId === invitationId && !(notice && offersMail(row, gathering))))
  if (current.length < sent.length) setSent(current)

  function remember(mail: SentMail) {
    setSent((mails) => [...mails.filter(({ invitationId }) => invitationId !== mail.invitationId), mail])
  }

  return { ask, sent: current, remember }
}
