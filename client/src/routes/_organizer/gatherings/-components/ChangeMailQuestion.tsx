import { useId, useRef } from 'react'
import type { MembersToTell } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'

const wrappingLabel = 'h-auto min-h-11 max-w-full py-2 whitespace-normal'

type ChangeMailQuestionProps = {
  open: boolean
  mail: MembersToTell
  onCancel: () => void
  onDecide: (notifyMembers: boolean) => Promise<Outcome>
  onClosed: () => void
}

export function ChangeMailQuestion({ open, mail, onCancel, onDecide, onClosed }: ChangeMailQuestionProps) {
  const translate = useTranslate()
  const { action, pending, failure, submit, reset } = useSubmission()
  const id = useId()
  const primary = useRef<HTMLButtonElement>(null)
  const text = [
    translate('gathering-change-text', { count: mail.count }),
    ...(mail.replaces ? [translate('gathering-change-replaces')] : []),
    translate('gathering-change-link'),
  ].join(' ')

  function close(next: boolean) {
    if (next || pending) return
    reset()
    onCancel()
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        showCloseButton={false}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          primary.current?.focus()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onClosed()
        }}
      >
        <DialogHeader>
          <DialogTitle>{translate('gathering-change-title')}</DialogTitle>
          <DialogDescription>{text}</DialogDescription>
        </DialogHeader>
        <div role="alert" className="empty:hidden">
          {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
        </div>
        <DialogFooter className="sm:flex-col-reverse">
          <DialogClose asChild>
            <Button variant="outline" disabled={pending} className={wrappingLabel}>
              {translate('member-cancel')}
            </Button>
          </DialogClose>
          <ActionButton
            id={`${id}-without`}
            action={action}
            runningText="running-save"
            variant="outline"
            onClick={() => void submit(() => onDecide(false), `${id}-without`)}
          >
            {translate(mail.replaces ? 'gathering-change-without' : 'member-links-without')}
          </ActionButton>
          <ActionButton
            ref={primary}
            id={`${id}-send`}
            action={action}
            runningText="running-save"
            onClick={() => void submit(() => onDecide(true), `${id}-send`)}
          >
            {translate('gathering-change-send')}
          </ActionButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
