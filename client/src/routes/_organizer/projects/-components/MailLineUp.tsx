import { useState } from 'react'
import type { remindLineUp } from '@/api/generated/api'
import type { LineUpMember } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { DialogTrigger } from '@/components/ui/dialog'
import { useDialogSubmission } from '@/hooks/useDialogSubmission'
import { type Message, useTranslate } from '@/l10n/translate'
import { MailDialog, type MailTexts } from './MailDialog'
import { useHandOnFocus } from './useHandOnFocus'

type MailLineUpProps = {
  recipients: LineUpMember[]
  texts: MailTexts & { label: Message }
  send: () => ReturnType<typeof remindLineUp>
  onSent: (notice: Message) => Promise<void>
  onFailed: () => void
  sharedKey?: string
}

export function MailLineUp({ recipients, texts, send, onSent, onFailed, sharedKey }: MailLineUpProps) {
  const translate = useTranslate()
  const dialog = useDialogSubmission(sharedKey)
  const handOnFocus = useHandOnFocus(dialog.triggerId)
  const nobodyLeft = recipients.length === 0
  const [asked, setAsked] = useState({ recipients, texts })
  if (!nobodyLeft && (asked.recipients !== recipients || asked.texts !== texts)) setAsked({ recipients, texts })

  if (nobodyLeft && !dialog.open) return null

  return (
    <MailDialog dialog={dialog} recipients={asked.recipients} nobodyLeft={nobodyLeft} texts={asked.texts} send={send} onSent={onSent} onFailed={onFailed}>
      {!nobodyLeft && (
        <DialogTrigger asChild>
          <ActionButton ref={handOnFocus} id={dialog.triggerId} action={dialog.triggerAction} runningText="running-send" variant="outline">
            {translate(texts.label.id, texts.label.args)}
          </ActionButton>
        </DialogTrigger>
      )}
    </MailDialog>
  )
}
