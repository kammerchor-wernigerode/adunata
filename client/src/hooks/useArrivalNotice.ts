import { useRouter, useRouterState, type HistoryState } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

/** The notice that the navigation to this page carried in its state, kept while the page stays open. A later navigation to the open page replaces it with the notice it carries, and going back or forward to another entry of the open page without a notice drops it. Clears it from the history entry, so that Back to the entry shows no notice again. */
export function useArrivalNotice<Key extends keyof HistoryState>(key: Key): HistoryState[Key] {
  const router = useRouter()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const arrived = useRouterState({ select: (state) => state.location.state })[key]
  const [notice, setNotice] = useState(arrived)
  if (arrived !== undefined && arrived !== notice) setNotice(arrived)

  useEffect(() => {
    if (arrived === undefined) return
    const { href, state } = router.history.location
    router.history.replace(href, { ...state, [key]: undefined })
  }, [arrived, key, router])

  useEffect(
    () =>
      router.history.subscribe(({ location, action }) => {
        if (action.type === 'PUSH' || action.type === 'REPLACE') return
        if (location.pathname === pathname && location.state[key] === undefined) setNotice(undefined)
      }),
    [key, pathname, router],
  )

  return notice
}
