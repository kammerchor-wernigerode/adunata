import { useRef, useState } from 'react'
import { QuestionDialog } from '@/components/QuestionDialog'
import type { Outcome } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'

export type MailToAsk = {
  openerId: string
  noticeId?: string
  label: string
  title: string
  description: string
  replacesLink: boolean
  send: () => Promise<Outcome>
}

export function MailQuestion({ mail, onClose }: { mail: MailToAsk | undefined; onClose: () => void }) {
  const translate = useTranslate()
  const [asked, setAsked] = useState(mail)
  const sent = useRef(false)
  if (mail && mail !== asked) setAsked(mail)
  if (!asked) return null
  const { openerId, noticeId, label, title, description, replacesLink, send } = asked

  async function sendAsked() {
    const outcome = await send()
    sent.current = outcome === true
    return outcome
  }

  function focusAfterClose(event: Event) {
    event.preventDefault()
    const notice = sent.current && noticeId ? document.getElementById(noticeId) : null
    sent.current = false
    if (document.activeElement !== document.body) return
    ;(notice ?? document.getElementById(openerId) ?? document.querySelector<HTMLElement>('main h1'))?.focus()
  }

  return (
    <QuestionDialog
      open={mail !== undefined}
      onOpenChange={onClose}
      title={title}
      description={replacesLink ? `${description} ${translate('mail-replaces-link')}` : description}
      confirmLabel={label}
      confirmVariant="default"
      runningText="running-send"
      onConfirm={sendAsked}
      onCloseAutoFocus={focusAfterClose}
    />
  )
}
