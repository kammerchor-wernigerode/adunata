import { create } from 'zustand'
import type { Message } from '@/l10n/translate'

export type ActionState = { running: boolean; pressedId?: string; signSince?: number; failure?: Message }

export const signTimes = { delay: 1000, minimum: 500 }

let answersHeldBack = 0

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

  function showSign() {
    if (answersHeldBack > 0) timer = setTimeout(showSign, longestMissingTime())
    else becomes({ ...current, signSince: performance.now() })
  }

  let timer = setTimeout(showSign, signTimes.delay)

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
  answersHeldBack += 1
  await passed(longestMissingTime)
  answersHeldBack -= 1
}

export function ownSignShownLongEnough(key: string) {
  return passed(() => missingTime(useActions.getState()[key]))
}

async function passed(missing: () => number) {
  const wait = missing()
  if (wait <= 0) return
  await new Promise((resolve) => setTimeout(resolve, wait))
  await passed(missing)
}

function longestMissingTime() {
  return Math.max(0, ...Object.values(useActions.getState()).map(missingTime))
}

function missingTime(action: ActionState | undefined) {
  return action?.signSince === undefined ? 0 : action.signSince + signTimes.minimum - performance.now()
}
