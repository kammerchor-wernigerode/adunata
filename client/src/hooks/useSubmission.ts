import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useId } from 'react'
import { getCurrentSessionQueryKey } from '@/api/generated/api'
import { forgetAction, forgetFailure, ownSignShownLongEnough, startAction, useActions } from '@/hooks/actionStore'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import type { Message } from '@/l10n/translate'
import { noAnswer } from '@/lib/refusal'
import { orFallback } from '@/lib/succeeded'

export type Outcome = true | Message

type SubmissionOptions = { fallbackId?: string; sharedKey?: string; checksSession?: boolean }

/** Runs one request at a time for a control and keeps the message of the last failure, so the control can lock itself and name the reason. Unless `checksSession` is false, a failure checks the session again, so an ended session leads to the sign-in page. */
export function useSubmission({ fallbackId, sharedKey, checksSession = true }: SubmissionOptions = {}) {
  const queryClient = useQueryClient()
  const ownKey = useId()
  const key = sharedKey ?? ownKey
  const action = useActions((actions) => actions[key])
  const pending = action?.running ?? false
  const focus = useFocusAfterSave(pending, fallbackId, action?.pressedId)

  useEffect(() => () => forgetAction(ownKey), [ownKey])

  async function submit(run: () => Promise<Outcome>, pressedId?: string, returnsFocus: (failure: Message) => boolean = () => true): Promise<boolean> {
    const end = startAction(key, pressedId)
    if (!end) return false
    const outcome = await orFallback<Outcome>(run, noAnswer)
    await ownSignShownLongEnough(key)
    if (outcome === true) {
      end()
      return true
    }
    if (pressedId !== undefined && returnsFocus(outcome)) focus.returnTo(pressedId)
    end(outcome)
    if (checksSession) void queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey() })
    return false
  }

  return { action, pending, failure: action?.failure, submit, reset: () => forgetFailure(key) }
}
