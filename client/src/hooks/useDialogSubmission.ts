import { useState } from 'react'
import { useSubmission } from '@/hooks/useSubmission'

export function useDialogSubmission() {
  const [open, setOpen] = useState(false)
  const { pending, failure, submit, reset } = useSubmission()

  function onOpenChange(next: boolean) {
    if (!next && pending) return
    setOpen(next)
    reset()
  }

  return { open, setOpen, onOpenChange, pending, failure, submit }
}
