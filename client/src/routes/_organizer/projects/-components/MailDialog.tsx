import { type ReactNode, useEffect, useId, useRef } from 'react'
import type { inviteFromShortlist, inviteToProject, remindLineUp } from '@/api/generated/api'
import type { LineUpMember } from '@/api/generated/model'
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
} from '@/components/ui/dialog'
import { shownLongEnough } from '@/hooks/actionStore'
import type { useDialogSubmission } from '@/hooks/useDialogSubmission'
import { joinPlaces } from '@/l10n/places'
import { type Message, useLocale, useTranslate } from '@/l10n/translate'
import { messageOfAnswer, noAnswer } from '@/lib/refusal'
import { orFallback } from '@/lib/succeeded'
import { focusButtonOrPage } from './focusButtonOrPage'

const shownNames = 12

export type MailTexts = { title: Message; question: Message; consequence?: Message; send: Message; sent: (count: number) => Message }

type MailDialogProps = {
  dialog: ReturnType<typeof useDialogSubmission>
  recipients: Pick<LineUpMember, 'firstName' | 'lastName'>[]
  nobodyLeft?: boolean
  list?: ReactNode
  sendDisabled?: boolean
  texts: MailTexts
  send: () => ReturnType<typeof remindLineUp | typeof inviteFromShortlist | typeof inviteToProject>
  onSent: (notice: Message) => Promise<void>
  onFailed: (status?: number) => void
  children?: ReactNode
}

export function MailDialog({ dialog, recipients, nobodyLeft = false, list, sendDisabled = false, texts, send, onSent, onFailed, children }: MailDialogProps) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const back = useRef<HTMLButtonElement>(null)
  const sent = useRef(false)
  const { open, setOpen, onOpenChange, triggerId, action, pending, failure, submit } = dialog
  const sendId = useId()
  const nobodyLeftAfterFailure = nobodyLeft && failure !== undefined
  const names = joinPlaces(
    recipients.map((member) => `${member.firstName} ${member.lastName}`),
    locale,
  )

  useEffect(() => {
    if (open && nobodyLeftAfterFailure) back.current?.focus()
  }, [open, nobodyLeftAfterFailure])

  function confirm() {
    return submit(async () => {
      const result = await orFallback(send, undefined)
      if (result?.status !== 201) {
        if (result?.status !== 404) onFailed(result?.status)
        return result ? messageOfAnswer(result, { gone: 'error-project-gone' }) : noAnswer
      }
      await shownLongEnough()
      sent.current = true
      setOpen(false)
      await onSent(texts.sent(result.data.count))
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
      {children}
      <DialogContent
        showCloseButton={false}
        className={list ? 'flex flex-col' : undefined}
        {...(nobodyLeftAfterFailure && { 'aria-describedby': undefined })}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          back.current?.focus()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (!sent.current) focusButtonOrPage(triggerId)
          sent.current = false
        }}
      >
        <DialogHeader>
          <DialogTitle>{translate(texts.title.id, texts.title.args)}</DialogTitle>
          {!nobodyLeftAfterFailure && <DialogDescription className="wrap-anywhere">{[texts.question, texts.consequence].flatMap((text) => (text ? translate(text.id, text.args) : [])).join(' ')}</DialogDescription>}
        </DialogHeader>
        {nobodyLeftAfterFailure ? null : list ? (
          list
        ) : recipients.length > shownNames ? (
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
          {!nobodyLeftAfterFailure && (
            <ActionButton id={sendId} action={action} runningText="running-send" disabled={sendDisabled} onClick={() => void confirm()}>
              {translate(texts.send.id, texts.send.args)}
            </ActionButton>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
