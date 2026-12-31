import { useState, type ComponentProps } from 'react'
import { QuestionDialog } from '@/components/QuestionDialog'
import { Button } from '@/components/ui/button'

type LateDescription = { description?: string }

type DestructiveQuestionProps = Pick<ComponentProps<typeof QuestionDialog>, 'title' | 'description' | 'runningText' | 'onConfirm' | 'onCloseAutoFocus'> & {
  label: string
  accessibleLabel?: string
  disabled?: boolean
  onOpenChange?: (open: boolean) => void
  loadDescription?: () => Promise<LateDescription | undefined>
}

export function DestructiveQuestion({ label, accessibleLabel, title, description, runningText, disabled, onConfirm, onOpenChange, onCloseAutoFocus, loadDescription }: DestructiveQuestionProps) {
  const [open, setOpen] = useState(false)
  const [asked, setAsked] = useState({ title, description })

  function ask() {
    const opened = { title, description }
    setAsked(opened)
    void loadDescription?.().then((late) => {
      if (late) setAsked((current) => (current === opened ? { ...current, description: late.description } : current))
    })
  }

  function keepText() {
    setAsked((current) => ({ ...current }))
  }

  function openOrClose(next: boolean) {
    if (next) ask()
    else keepText()
    setOpen(next)
    onOpenChange?.(next)
  }

  function confirm() {
    keepText()
    return onConfirm()
  }

  return (
    <QuestionDialog
      open={open}
      onOpenChange={openOrClose}
      trigger={
        <Button type="button" variant="outline" disabled={disabled} aria-label={accessibleLabel} className="h-auto min-h-11 max-w-full py-2 whitespace-normal">
          {label}
        </Button>
      }
      title={asked.title}
      description={asked.description}
      confirmLabel={label}
      runningText={runningText}
      onConfirm={confirm}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  )
}
