import { create } from 'zustand'
import type { Message } from '@/l10n/translate'

export type ActionState = { running: boolean; pressedId?: string; signSince?: number; failure?: Message }

export const signTimes = { delay: 1000, minimum: 500 }

export const useActions = create<Record<string, ActionState>>(() => ({}))

export function startAction(key: string, pressedId?: string) {
  if (useActions.getState()[key]?.running) return undefined
  let current: ActionState = { running: true, pressedId }
  useActions.setState({ [key]: current })

  function becomes(next: ActionState) {
    if (useActions.getState()[key] !== current) return
    current = next
    useActions.setState({ [key]: next })
  }

  const timer = setTimeout(() => becomes({ ...current, signSince: performance.now() }), signTimes.delay)

  return (failure?: Message) => {
    clearTimeout(timer)
    if (failure) becomes({ running: false, failure })
    else if (useActions.getState()[key] === current) forgetAction(key)
  }
}

export function forgetAction(key: string) {
  const { [key]: _, ...others } = useActions.getState()
  useActions.setState(others, true)
}

export function forgetFailure(key: string) {
  if (useActions.getState()[key]?.running === false) forgetAction(key)
}

export async function shownLongEnough() {
  const wait = Math.max(0, ...Object.values(useActions.getState()).map(missingTime))
  if (wait === 0) return
  await new Promise((resolve) => setTimeout(resolve, wait))
  await shownLongEnough()
}

function missingTime({ signSince }: ActionState) {
  return signSince === undefined ? 0 : signSince + signTimes.minimum - performance.now()
}
