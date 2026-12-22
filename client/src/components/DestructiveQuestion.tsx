import { useEffect, useId, useRef, useState, type ComponentProps } from 'react'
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
import { useDialogSubmission } from '@/hooks/useDialogSubmission'
import { useTranslate } from '@/l10n/translate'

type Refusal = { reason: string }

type DestructiveQuestionProps = {
  label: string
  accessibleLabel?: string
  title: string
  description?: string
  disabled?: boolean
  onConfirm: () => Promise<boolean | Refusal>
  onOpenChange?: (open: boolean) => void
  onCloseAutoFocus?: ComponentProps<typeof AlertDialogContent>['onCloseAutoFocus']
}

const wrappingLabel = 'h-auto min-h-11 max-w-full py-2 whitespace-normal'

export function DestructiveQuestion({ label, accessibleLabel, title, description, disabled, onConfirm, onOpenChange, onCloseAutoFocus }: DestructiveQuestionProps) {
  const translate = useTranslate()
  const dialog = useDialogSubmission()
  const [asked, setAsked] = useState({ title, description })
  const [refusal, setRefusal] = useState<Refusal>()
  const backId = useId()
  const confirmId = useId()
  const content = useRef<HTMLDivElement>(null)
  const failure = refusal?.reason ?? (dialog.failed ? translate('error-unexpected') : undefined)

  useEffect(() => {
    if (refusal) document.getElementById(backId)?.focus()
  }, [refusal, backId])

  useEffect(() => {
    if (dialog.pending) content.current?.focus()
  }, [dialog.pending])

  function openOrClose(open: boolean) {
    if (dialog.pending) return
    if (open) setAsked({ title, description })
    setRefusal(undefined)
    dialog.onOpenChange(open)
    onOpenChange?.(open)
  }

  async function confirm() {
    const outcome: { done: boolean; refusal?: Refusal } = { done: false }
    setRefusal(undefined)
    await dialog.submit(async () => {
      const answer = await onConfirm()
      if (typeof answer === 'object') outcome.refusal = answer
      else outcome.done = answer
      return outcome.done || outcome.refusal !== undefined
    }, confirmId)
    if (outcome.refusal) setRefusal(outcome.refusal)
    if (!outcome.done) return
    dialog.setOpen(false)
    onOpenChange?.(false)
  }

  return (
    <AlertDialog open={dialog.open} onOpenChange={openOrClose}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" disabled={disabled} aria-label={accessibleLabel} className={wrappingLabel}>
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent ref={content} onCloseAutoFocus={onCloseAutoFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{asked.title}</AlertDialogTitle>
          {asked.description && <AlertDialogDescription>{asked.description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <div role="alert" className="empty:hidden">
          {failure && <Alert variant="error">{failure}</Alert>}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel id={backId} disabled={dialog.pending} className={wrappingLabel}>
            {translate('overview-remind-back')}
          </AlertDialogCancel>
          <Button id={confirmId} type="button" variant="destructive" disabled={dialog.pending} onClick={() => void confirm()} className={wrappingLabel}>
            {label}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
