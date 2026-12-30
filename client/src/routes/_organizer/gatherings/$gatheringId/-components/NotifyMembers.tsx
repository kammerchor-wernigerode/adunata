import { useId, useRef } from 'react'
import { notify } from '@/api/generated/api'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { FailureAlert } from '@/components/FailureAlert'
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

/** Names up to this number stand in the dialog as text. More stand behind "Show names". */
const shownNames = 12

/** Asks for confirmation and then sends the invitation mail to every active member at the gathering who is not notified yet. The focus starts on "Back", so that Enter sends nothing. While the send and the reload of the overview run, the button opens nothing but stays focusable, so the dialog can return the focus to it. */
export function NotifyMembers({
  gathering,
  rows,
  onNotified,
}: {
  gathering: Gathering
  rows: OverviewRow[]
  onNotified: (notice: Message) => Promise<void>
}) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const back = useRef<HTMLButtonElement>(null)
  const { open, setOpen, onOpenChange, triggerId, triggerAction, action, pending, failure, submit } = useDialogSubmission()
  const sendId = useId()
  const names = joinPlaces(
    rows.map((row) => `${row.firstName} ${row.lastName}`),
    locale,
  )

  function send() {
    return submit(async () => {
      const result = await notify(gathering.id)
      if (result.status !== 201) return messageOfAnswer(result, { gone: 'error-gathering-gone' })
      await shownLongEnough()
      setOpen(false)
      await onNotified({ id: 'notify-sent', args: { count: result.data.count } })
      return true
    }, sendId)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogTrigger asChild>
        <ActionButton id={triggerId} action={triggerAction} runningText="running-send">
          {translate('notify-members', { count: rows.length })}
        </ActionButton>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          back.current?.focus()
        }}
        onCloseAutoFocus={(event) => {
          if (document.activeElement !== document.body) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle>{translate('notify-title')}</DialogTitle>
          <DialogDescription>{translate('notify-text', { count: rows.length, title: gathering.title })}</DialogDescription>
        </DialogHeader>
        {rows.length > shownNames ? (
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
          {failure && <FailureAlert failure={failure} />}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button ref={back} variant="outline" disabled={pending}>
              {translate('overview-remind-back')}
            </Button>
          </DialogClose>
          <ActionButton id={sendId} action={action} runningText="running-send" onClick={() => void send()}>
            {translate('notify-send')}
          </ActionButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
