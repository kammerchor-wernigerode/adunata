import { useEffect, useId, type ComponentProps, type ReactElement } from 'react'
import { ActionButton } from '@/components/ActionButton'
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
  confirmVariant?: ComponentProps<typeof ActionButton>['variant']
  runningText: string
  onConfirm: () => Promise<Outcome>
  onCloseAutoFocus?: ComponentProps<typeof AlertDialogContent>['onCloseAutoFocus']
}

const wrappingLabel = 'h-auto min-h-11 max-w-full py-2 whitespace-normal'

export function QuestionDialog({ open, onOpenChange, trigger, title, description, confirmLabel, confirmVariant = 'destructive', runningText, onConfirm, onCloseAutoFocus }: QuestionDialogProps) {
  const translate = useTranslate()
  const { action, pending, failure, submit, reset } = useSubmission()
  const backId = useId()
  const confirmId = useId()

  useEffect(() => {
    if (failure && !mayRetry(failure)) document.getElementById(backId)?.focus()
  }, [failure, backId])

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
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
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
          <ActionButton id={confirmId} action={action} runningText={runningText} type="button" variant={confirmVariant} onClick={() => void confirm()}>
            {confirmLabel}
          </ActionButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
