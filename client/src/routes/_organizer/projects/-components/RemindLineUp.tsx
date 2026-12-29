import { useId, useRef } from 'react'
import { remindLineUp } from '@/api/generated/api'
import type { LineUpMember } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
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
import { joinPlaces } from '@/l10n/places'
import { type Message, useLocale, useTranslate } from '@/l10n/translate'
import { messageOfAnswer } from '@/lib/refusal'

const shownNames = 12

export function RemindLineUp({
  projectId,
  recipients,
  onReminded,
}: {
  projectId: number
  recipients: LineUpMember[]
  onReminded: (notice: Message) => Promise<void>
}) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const back = useRef<HTMLButtonElement>(null)
  const sent = useRef(false)
  const { open, setOpen, onOpenChange, triggerId, triggerAction, action, pending, failure, submit } = useDialogSubmission()
  const sendId = useId()
  const names = joinPlaces(
    recipients.map((member) => `${member.firstName} ${member.lastName}`),
    locale,
  )

  function send() {
    return submit(async () => {
      const result = await remindLineUp(projectId, {})
      if (result.status !== 201) return messageOfAnswer(result, { gone: 'error-project-gone' })
      await shownLongEnough()
      sent.current = true
      setOpen(false)
      await onReminded({ id: 'reminders-sent', args: { count: result.data.count } })
      return true
    }, sendId)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) sent.current = false
        onOpenChange(next)
      }}
    >
      <DialogTrigger asChild>
        <ActionButton id={triggerId} action={triggerAction} runningText="running-send" variant="outline">
          {translate('line-up-remind', { count: recipients.length })}
        </ActionButton>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          back.current?.focus()
        }}
        onCloseAutoFocus={(event) => {
          if (sent.current) event.preventDefault()
          sent.current = false
        }}
      >
        <DialogHeader>
          <DialogTitle>{translate('line-up-remind-title')}</DialogTitle>
          <DialogDescription>{translate('line-up-remind-text', { count: recipients.length })}</DialogDescription>
        </DialogHeader>
        {recipients.length > shownNames ? (
          <Collapsible>
            <CollapsibleTrigger asChild>
              <Button variant="outline" className="h-auto min-h-11 py-2 whitespace-normal aria-expanded:bg-card">
                {translate('notify-show-names')}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <p className="wrap-anywhere">{names}</p>
            </CollapsibleContent>
          </Collapsible>
        ) : (
          <p className="wrap-anywhere">{names}</p>
        )}
        <div role="alert" className="empty:hidden">
          {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button ref={back} variant="outline" disabled={pending}>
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
