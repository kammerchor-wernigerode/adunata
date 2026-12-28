import { useEffect, useId, useRef, type ComponentProps, type ReactElement } from 'react'
import { Alert } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { mayRetry } from '@/lib/refusal'

type QuestionDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger?: ReactElement
  title: string
  description?: string
  confirmLabel: string
  onConfirm: () => Promise<Outcome>
  onCloseAutoFocus?: ComponentProps<typeof AlertDialogContent>['onCloseAutoFocus']
}

const wrappingLabel = 'h-auto min-h-11 max-w-full py-2 whitespace-normal'

export function QuestionDialog({ open, onOpenChange, trigger, title, description, confirmLabel, onConfirm, onCloseAutoFocus }: QuestionDialogProps) {
  const translate = useTranslate()
  const { pending, failure, submit, reset } = useSubmission()
  const backId = useId()
  const confirmId = useId()
  const content = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (failure && !mayRetry(failure)) document.getElementById(backId)?.focus()
  }, [failure, backId])

  useEffect(() => {
    if (pending) content.current?.focus()
  }, [pending])

  function openOrClose(next: boolean) {
    if (pending) return
    reset()
    onOpenChange(next)
  }

  async function confirm() {
    if (await submit(onConfirm, confirmId, mayRetry)) onOpenChange(false)
  }

  return (
    <AlertDialog open={open} onOpenChange={openOrClose}>
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent ref={content} onCloseAutoFocus={onCloseAutoFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <div role="alert" className="empty:hidden">
          {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel id={backId} disabled={pending} className={wrappingLabel}>
            {translate('overview-remind-back')}
          </AlertDialogCancel>
          <Button id={confirmId} type="button" variant="destructive" disabled={pending} onClick={() => void confirm()} className={wrappingLabel}>
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
