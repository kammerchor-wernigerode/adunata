import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { getCurrentSessionQueryKey } from '@/api/generated/api'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import type { Message } from '@/l10n/translate'
import { noAnswer } from '@/lib/refusal'
import { orFallback } from '@/lib/succeeded'

export type Outcome = true | Message

/** Runs one request at a time for a control and keeps the message of the last failure, so the control can disable itself and name the reason. A failure checks the session again, so an ended session leads to the sign-in page. */
export function useSubmission(fallbackId?: string) {
  const queryClient = useQueryClient()
  const running = useRef(false)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<Message>()
  const focus = useFocusAfterSave(pending, fallbackId)

  async function submit(action: () => Promise<Outcome>, pressedId?: string, returnsFocus: (failure: Message) => boolean = () => true): Promise<boolean> {
    if (running.current) return false
    running.current = true
    setPending(true)
    setFailure(undefined)
    const outcome = await orFallback<Outcome>(action, noAnswer)
    running.current = false
    if (outcome !== true && pressedId !== undefined && returnsFocus(outcome)) focus.returnTo(pressedId)
    setPending(false)
    if (outcome === true) return true
    setFailure(outcome)
    void queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey() })
    return false
  }

  return { pending, failure, submit, reset: () => setFailure(undefined) }
}
