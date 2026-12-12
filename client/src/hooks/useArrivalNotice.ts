import { useRouter, useRouterState, type HistoryState } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

/** The notice that the navigation to this page carried in its state, kept while the page stays open. Clears it from the history entry, so that Back to the entry shows no notice again. */
export function useArrivalNotice<Key extends keyof HistoryState>(key: Key): HistoryState[Key] {
  const router = useRouter()
  const arrived = useRouterState({ select: (state) => state.location.state })[key]
  const [notice] = useState(arrived)

  useEffect(() => {
    if (arrived === undefined) return
    const { href, state } = router.history.location
    router.history.replace(href, { ...state, [key]: undefined })
  }, [arrived, key, router])

  return notice
}
