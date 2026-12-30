import { useEffect, useId } from 'react'
import { forgetAction, forgetFailure, ownSignShownLongEnough, startAction, useActions } from '@/hooks/actionStore'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import type { Message } from '@/l10n/translate'
import { noAnswer, signedOut } from '@/lib/refusal'
import { orFallback } from '@/lib/succeeded'

export type Outcome = true | Message

type SubmissionOptions = { fallbackId?: string; sharedKey?: string }

/** Runs one request at a time for a control and keeps the message of the last failure, so the control can lock itself and name the reason. An ended session is no failure to name, because the sign-in page opens. */
export function useSubmission({ fallbackId, sharedKey }: SubmissionOptions = {}) {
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
    if (outcome === true || outcome === signedOut) {
      end()
      return outcome === true
    }
    if (pressedId !== undefined && returnsFocus(outcome)) focus.returnTo(pressedId)
    end(outcome)
    return false
  }

  return { action, pending, failure: action?.failure, submit, reset: () => forgetFailure(key) }
}
