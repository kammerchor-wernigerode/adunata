import { useId, useRef, type ComponentProps } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useSubmission } from '@/hooks/useSubmission'
import { type Message, useTranslate } from '@/l10n/translate'

const unexpected: Message = { id: 'error-unexpected' }

const wrappingLabel = 'h-auto min-h-11 max-w-full py-2 whitespace-normal'

type NewLinksQuestionProps = {
  open: boolean
  count: number
  mail: string
  onCancel: () => void
  onDecide: (newLinks: boolean) => Promise<boolean>
  onCloseAutoFocus: ComponentProps<typeof DialogContent>['onCloseAutoFocus']
}

export function NewLinksQuestion({ open, count, mail, onCancel, onDecide, onCloseAutoFocus }: NewLinksQuestionProps) {
  const translate = useTranslate()
  const { pending, failure, submit, reset } = useSubmission()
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
          <Button
            id={`${id}-without`}
            variant="outline"
            disabled={pending}
            className={wrappingLabel}
            onClick={() => void submit(async () => (await onDecide(false)) || unexpected, `${id}-without`)}
          >
            {translate('member-links-without')}
          </Button>
          <Button
            ref={primary}
            id={`${id}-send`}
            disabled={pending}
            className={wrappingLabel}
            onClick={() => void submit(async () => (await onDecide(true)) || unexpected, `${id}-send`)}
          >
            {translate('member-links-send')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
