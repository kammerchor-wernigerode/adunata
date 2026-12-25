import { useEffect, useId, useRef, useState, type ComponentProps, type ReactElement } from 'react'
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
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'

type Refusal = { reason: string }

type QuestionDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger?: ReactElement
  title: string
  description?: string
  confirmLabel: string
  onConfirm: () => Promise<boolean | Refusal>
  onCloseAutoFocus?: ComponentProps<typeof AlertDialogContent>['onCloseAutoFocus']
}

const wrappingLabel = 'h-auto min-h-11 max-w-full py-2 whitespace-normal'

export function QuestionDialog({ open, onOpenChange, trigger, title, description, confirmLabel, onConfirm, onCloseAutoFocus }: QuestionDialogProps) {
  const translate = useTranslate()
  const { pending, failed, submit, reset } = useSubmission()
  const [refusal, setRefusal] = useState<Refusal>()
  const backId = useId()
  const confirmId = useId()
  const content = useRef<HTMLDivElement>(null)
  const failure = refusal?.reason ?? (failed ? translate('error-unexpected') : undefined)

  useEffect(() => {
    if (refusal) document.getElementById(backId)?.focus()
  }, [refusal, backId])

  useEffect(() => {
    if (pending) content.current?.focus()
  }, [pending])

  function openOrClose(next: boolean) {
    if (pending) return
    setRefusal(undefined)
    reset()
    onOpenChange(next)
  }

  async function confirm() {
    const outcome: { done: boolean; refusal?: Refusal } = { done: false }
    setRefusal(undefined)
    await submit(async () => {
      const answer = await onConfirm()
      if (typeof answer === 'object') outcome.refusal = answer
      else outcome.done = answer
      return outcome.done || outcome.refusal !== undefined
    }, confirmId)
    if (outcome.refusal) setRefusal(outcome.refusal)
    if (outcome.done) onOpenChange(false)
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
          {failure && <Alert variant="error">{failure}</Alert>}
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
