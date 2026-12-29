import { useId, useRef, type ComponentProps } from 'react'
import { ActionButton } from '@/components/ActionButton'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'

const wrappingLabel = 'h-auto min-h-11 max-w-full py-2 whitespace-normal'

type NewLinksQuestionProps = {
  open: boolean
  count: number
  mail: string
  onCancel: () => void
  onDecide: (newLinks: boolean) => Promise<Outcome>
  onCloseAutoFocus: ComponentProps<typeof DialogContent>['onCloseAutoFocus']
}

export function NewLinksQuestion({ open, count, mail, onCancel, onDecide, onCloseAutoFocus }: NewLinksQuestionProps) {
  const translate = useTranslate()
  const { action, pending, failure, submit, reset } = useSubmission()
  const id = useId()
  const primary = useRef<HTMLButtonElement>(null)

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
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">{translate('member-links-title', { mail })}</DialogTitle>
          <DialogDescription>{translate('member-links-text', { count })}</DialogDescription>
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
            {translate('member-links-without')}
          </ActionButton>
          <ActionButton
            ref={primary}
            id={`${id}-send`}
            action={action}
            runningText="running-save"
            onClick={() => void submit(() => onDecide(true), `${id}-send`)}
          >
            {translate('member-links-send')}
          </ActionButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
