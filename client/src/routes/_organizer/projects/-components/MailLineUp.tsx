import { useEffect, useId, useRef, useState } from 'react'
import type { remindLineUp } from '@/api/generated/api'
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
  DialogTrigger,
} from '@/components/ui/dialog'
import { shownLongEnough } from '@/hooks/actionStore'
import { useDialogSubmission } from '@/hooks/useDialogSubmission'
import { joinPlaces } from '@/l10n/places'
import { type Message, useLocale, useTranslate } from '@/l10n/translate'
import { messageOfAnswer, noAnswer } from '@/lib/refusal'
import { orFallback } from '@/lib/succeeded'

const shownNames = 12

type MailTexts = { label: Message; title: Message; question: Message; consequence?: Message; send: Message; sent: (count: number) => Message }

type MailLineUpProps = {
  recipients: LineUpMember[]
  texts: MailTexts
  send: () => ReturnType<typeof remindLineUp>
  onSent: (notice: Message) => Promise<void>
  onFailed: () => Promise<void>
}

function focusMainHeading(options?: FocusOptions) {
  document.querySelector<HTMLElement>('main h1')?.focus(options)
}

function handFocusOnWhenRemoved(button: HTMLButtonElement) {
  return () => {
    if (document.activeElement === button) focusMainHeading({ preventScroll: true })
  }
}

export function MailLineUp({ recipients, texts, send, onSent, onFailed }: MailLineUpProps) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const back = useRef<HTMLButtonElement>(null)
  const sent = useRef(false)
  const { open, setOpen, onOpenChange, triggerId, triggerAction, action, pending, failure, submit } = useDialogSubmission()
  const sendId = useId()
  const nobodyLeft = recipients.length === 0
  const nobodyLeftAfterFailure = nobodyLeft && failure !== undefined
  const [asked, setAsked] = useState({ recipients, texts })
  if (!nobodyLeft && (asked.recipients !== recipients || asked.texts !== texts)) setAsked({ recipients, texts })
  const names = joinPlaces(
    asked.recipients.map((member) => `${member.firstName} ${member.lastName}`),
    locale,
  )

  useEffect(() => {
    if (open && nobodyLeftAfterFailure) back.current?.focus()
  }, [open, nobodyLeftAfterFailure])

  if (nobodyLeft && !open) return null

  function confirm() {
    return submit(async () => {
      const result = await orFallback(send, undefined)
      if (result?.status !== 201) {
        if (result?.status !== 404) void onFailed()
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
      {!nobodyLeft && (
        <DialogTrigger asChild>
          <ActionButton ref={handFocusOnWhenRemoved} id={triggerId} action={triggerAction} runningText="running-send" variant="outline">
            {translate(texts.label.id, texts.label.args)}
          </ActionButton>
        </DialogTrigger>
      )}
      <DialogContent
        showCloseButton={false}
        {...(nobodyLeftAfterFailure && { 'aria-describedby': undefined })}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          back.current?.focus()
        }}
        onCloseAutoFocus={(event) => {
          const triggerGone = document.getElementById(triggerId) === null
          if (sent.current || triggerGone) event.preventDefault()
          if (!sent.current && triggerGone && document.activeElement === document.body) focusMainHeading()
          sent.current = false
        }}
      >
        <DialogHeader>
          <DialogTitle>{translate(texts.title.id, texts.title.args)}</DialogTitle>
          {!nobodyLeftAfterFailure && <DialogDescription className="wrap-anywhere">{[asked.texts.question, asked.texts.consequence].flatMap((text) => (text ? translate(text.id, text.args) : [])).join(' ')}</DialogDescription>}
        </DialogHeader>
        {nobodyLeftAfterFailure ? null : asked.recipients.length > shownNames ? (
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
            <ActionButton id={sendId} action={action} runningText="running-send" onClick={() => void confirm()}>
              {translate(texts.send.id, texts.send.args)}
            </ActionButton>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
