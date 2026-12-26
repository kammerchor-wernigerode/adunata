import { deepEqual, type HistoryState, type RouterHistory, useMatch, useRouter, useRouterState } from '@tanstack/react-router'
import { useState, useSyncExternalStore } from 'react'
import type { Choice } from './ChoiceStep'
import { storeChoice, storedChoice, subscribeChoices } from './storedChoices'

export const emptyChoice: Choice = { ticked: [], search: '', view: 'all' }

const historyWriteLimit = 50
const historyWritePeriod = 30_000
let historyWrites: number[] = []

function recentHistoryWrites() {
  const now = Date.now()
  return historyWrites.filter((time) => Math.abs(now - time) < historyWritePeriod)
}

export function forgetHistoryWrites() {
  historyWrites = []
}

function keepInHistoryEntry(history: RouterHistory, entry: string, invite: Choice): boolean {
  try {
    history.flush()
    const state = window.history.state as (HistoryState & { key?: string }) | null
    if (state?.key !== entry) return false
    History.prototype.replaceState.call(window.history, { ...state, invite }, '')
    return true
  } catch {
    return false
  }
}

function keepWithinLimit(history: RouterHistory, entry: string, invite: Choice) {
  const recent = recentHistoryWrites()
  if (recent.length < historyWriteLimit && keepInHistoryEntry(history, entry, invite)) historyWrites = [...recent, Date.now()]
}

function useIsCurrentPage(): boolean {
  const router = useRouter()
  const page = useMatch({ strict: false })
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [, params, route] = router.getMatchedRoutes(pathname)
  return route?.id === page.routeId && deepEqual(params, page.params)
}

type ChoiceOptions = { leaveCheck: (choice: Choice) => void; onTicksChange: (entry: string, previous: string[], next: string[]) => void; holdStep: boolean }

export function useChoice({ leaveCheck, onTicksChange, holdStep }: ChoiceOptions) {
  const router = useRouter()
  const isCurrentPage = useIsCurrentPage()
  const step = useRouterState({ select: ({ location: { search } }) => ('step' in search && search.step === 'check' ? 'check' : undefined) })
  const { key = '', invite, __TSR_index: position } = useRouterState({ select: (state) => state.location.state })
  const stored = useSyncExternalStore(subscribeChoices, () => storedChoice(key))
  const leaving = !isCurrentPage || holdStep
  const current = { step: isCurrentPage ? step : undefined, choice: (isCurrentPage ? (stored ?? invite) : undefined) ?? emptyChoice }
  const [shown, setShown] = useState(current)
  if (!leaving && (shown.step !== current.step || shown.choice !== current.choice)) setShown(current)

  function change(update: (current: Choice) => Choice) {
    const { search, state } = router.parseLocation(router.history.location)
    const entry = state.key ?? ''
    const previous = storedChoice(entry) ?? state.invite ?? emptyChoice
    const next = update(previous)
    if (!deepEqual(previous.ticked, next.ticked)) onTicksChange(entry, previous.ticked, next.ticked)
    if (search.step === 'check') leaveCheck(next)
    else if (!storeChoice(entry, next)) keepWithinLimit(router.history, entry, next)
  }

  function keepBeforeCheck() {
    const entry = router.history.location.state.key ?? ''
    const latest = storedChoice(entry)
    if (latest && !storeChoice(entry, latest)) keepInHistoryEntry(router.history, entry, latest)
  }

  return {
    isCurrentPage,
    leaving,
    step: leaving ? shown.step : current.step,
    position,
    choice: leaving ? shown.choice : current.choice,
    change,
    keepBeforeCheck,
  }
}
