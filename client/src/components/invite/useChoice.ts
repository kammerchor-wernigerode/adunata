import { type HistoryState, type RouterHistory, useRouter, useRouterState } from '@tanstack/react-router'
import { useSyncExternalStore } from 'react'
import type { Choice } from './ChoiceStep'
import { storeChoice, storedChoice, subscribeChoices } from './storedChoices'

export const emptyChoice: Choice = { ticked: [], search: '', view: 'all' }

const historyWriteLimit = 50
const historyWritePeriod = 30_000
let historyWrites: number[] = []

function mayWriteToHistory() {
  const now = Date.now()
  historyWrites = historyWrites.filter((time) => Math.abs(now - time) < historyWritePeriod)
  if (historyWrites.length >= historyWriteLimit) return false
  historyWrites.push(now)
  return true
}

function keepInHistoryEntry(history: RouterHistory, entry: string, invite: Choice) {
  try {
    history.flush()
    const state = window.history.state as (HistoryState & { key?: string }) | null
    if (state?.key !== entry) return
    History.prototype.replaceState.call(window.history, { ...state, invite }, '')
  } catch {
    return
  }
}

export function useChoice(leaveCheck: (choice: Choice) => void) {
  const router = useRouter()
  const step = useRouterState({ select: ({ location: { search } }) => ('step' in search && search.step === 'check' ? 'check' : undefined) })
  const { key = '', invite, __TSR_index: position } = useRouterState({ select: (state) => state.location.state })
  const stored = useSyncExternalStore(subscribeChoices, () => storedChoice(key))

  function change(update: (current: Choice) => Choice) {
    const { search, state } = router.parseLocation(router.history.location)
    const entry = state.key ?? ''
    const next = update(storedChoice(entry) ?? state.invite ?? emptyChoice)
    if (search.step === 'check') leaveCheck(next)
    else if (!storeChoice(entry, next) && mayWriteToHistory()) keepInHistoryEntry(router.history, entry, next)
  }

  function keepBeforeCheck() {
    const entry = router.history.location.state.key ?? ''
    const latest = storedChoice(entry)
    if (latest && !storeChoice(entry, latest)) keepInHistoryEntry(router.history, entry, latest)
  }

  return { step, entry: position, choice: stored ?? invite ?? emptyChoice, change, keepBeforeCheck }
}
