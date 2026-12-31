import { useId } from 'react'
import { remind } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { FailureAlert } from '@/components/FailureAlert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { shownLongEnough } from '@/hooks/actionStore'
import { useDialogSubmission } from '@/hooks/useDialogSubmission'
import { type Message, useTranslate } from '@/l10n/translate'
import { messageOfAnswer } from '@/lib/refusal'

/** Asks for confirmation and then reminds every pending member with an active link. */
export function RemindPending({
  gathering,
  count,
  onReminded,
}: {
  gathering: Gathering
  count: number
  onReminded: (notice: Message) => Promise<void>
}) {
  const translate = useTranslate()
  const { open, setOpen, onOpenChange, triggerId, triggerAction, action, pending, failure, submit } = useDialogSubmission(`gatherings/${gathering.id}/remind`)
  const sendId = useId()

  function send() {
    return submit(async () => {
      const result = await remind(gathering.id)
      if (result.status !== 201) return messageOfAnswer(result, { gone: 'error-gathering-gone' })
      await shownLongEnough()
      setOpen(false)
      await onReminded({ id: 'reminders-sent', args: { count: result.data.count } })
      return true
    }, sendId)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogTrigger asChild>
        <ActionButton id={triggerId} action={triggerAction} runningText="running-send" variant="outline">
          {translate('overview-remind', { count })}
        </ActionButton>
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{translate('overview-remind-title')}</DialogTitle>
          <DialogDescription>{translate('overview-remind-text', { count })}</DialogDescription>
        </DialogHeader>
        <div role="alert" className="empty:hidden">
          {failure && <FailureAlert failure={failure} />}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={pending}>
              {translate('overview-remind-back')}
            </Button>
          </DialogClose>
          <ActionButton id={sendId} action={action} runningText="running-send" onClick={() => void send()}>
            {translate('overview-remind-send')}
          </ActionButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
