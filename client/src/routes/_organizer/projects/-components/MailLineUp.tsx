import type { remindLineUp } from '@/api/generated/api'
import type { LineUpMember } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { DialogTrigger } from '@/components/ui/dialog'
import { useDialogSubmission } from '@/hooks/useDialogSubmission'
import { type Message, useTranslate } from '@/l10n/translate'
import { MailDialog, type MailTexts } from './MailDialog'

type MailLineUpProps = {
  recipients: LineUpMember[]
  texts: MailTexts & { label: Message }
  send: () => ReturnType<typeof remindLineUp>
  onSent: (notice: Message) => Promise<void>
}

export function MailLineUp({ recipients, texts, send, onSent }: MailLineUpProps) {
  const translate = useTranslate()
  const dialog = useDialogSubmission()

  return (
    <MailDialog dialog={dialog} recipients={recipients} texts={texts} send={send} onSent={onSent}>
      <DialogTrigger asChild>
        <ActionButton id={dialog.triggerId} action={dialog.triggerAction} runningText="running-send" variant="outline">
          {translate(texts.label.id, texts.label.args)}
        </ActionButton>
      </DialogTrigger>
    </MailDialog>
  )
}
