import { useId } from 'react'
import { remind } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { Alert } from '@/components/ui/alert'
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
  const { open, setOpen, onOpenChange, pending, failure, submit } = useDialogSubmission()
  const sendId = useId()

  function send() {
    return submit(async () => {
      const result = await remind(gathering.id)
      if (result.status !== 201) return messageOfAnswer(result, { gone: 'error-gathering-gone' })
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
        <Button
          variant="outline"
          aria-disabled={pending}
          onClick={(event) => {
            if (pending) event.preventDefault()
          }}
          className="h-auto min-h-11 max-w-full py-2 whitespace-normal aria-disabled:border-input aria-disabled:bg-card aria-disabled:text-muted-foreground forced-colors:aria-disabled:border-[GrayText] forced-colors:aria-disabled:text-[GrayText]"
        >
          {translate('overview-remind', { count })}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{translate('overview-remind-title')}</DialogTitle>
          <DialogDescription>{translate('overview-remind-text', { count })}</DialogDescription>
        </DialogHeader>
        <div role="alert" className="empty:hidden">
          {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={pending}>
              {translate('overview-remind-back')}
            </Button>
          </DialogClose>
          <Button id={sendId} disabled={pending} onClick={() => void send()}>
            {translate('overview-remind-send')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
