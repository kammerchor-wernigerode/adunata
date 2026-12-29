import { useState, type ComponentProps } from 'react'
import { QuestionDialog } from '@/components/QuestionDialog'
import { Button } from '@/components/ui/button'

type DestructiveQuestionProps = Pick<ComponentProps<typeof QuestionDialog>, 'title' | 'description' | 'runningText' | 'onConfirm' | 'onCloseAutoFocus'> & {
  label: string
  accessibleLabel?: string
  disabled?: boolean
  onOpenChange?: (open: boolean) => void
}

export function DestructiveQuestion({ label, accessibleLabel, title, description, runningText, disabled, onConfirm, onOpenChange, onCloseAutoFocus }: DestructiveQuestionProps) {
  const [open, setOpen] = useState(false)
  const [asked, setAsked] = useState({ title, description })

  function openOrClose(next: boolean) {
    if (next) setAsked({ title, description })
    setOpen(next)
    onOpenChange?.(next)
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
      onConfirm={onConfirm}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  )
}
