import { useId, useState } from 'react'
import { useSubmission } from '@/hooks/useSubmission'

export function useDialogSubmission(sharedKey?: string) {
  const [open, setOpen] = useState(false)
  const triggerId = useId()
  const { action, pending, failure, submit, reset } = useSubmission({ sharedKey })

  function onOpenChange(next: boolean) {
    if (!next && pending) return
    setOpen(next)
    reset()
  }

  const triggerAction = open || !action ? undefined : { ...action, pressedId: triggerId }

  return { open, setOpen, onOpenChange, triggerId, triggerAction, action, pending, failure, submit }
}
