import { QueryClient, type QueryKey } from '@tanstack/react-query'
import { countedPresses } from '@/lib/pageClock'
import { failedToLoad } from '@/lib/source'

export function aheadOfPress(shared: QueryClient): QueryClient {
  const queryCache = shared.getQueryCache()
  const client = new QueryClient({ queryCache, mutationCache: shared.getMutationCache(), defaultOptions: shared.getDefaultOptions() })
  const query = client.query.bind(client)
  const fetchQuery = client.fetchQuery.bind(client)

  async function keepingShownData<T>(queryKey: QueryKey, load: () => Promise<T>): Promise<T> {
    const asked = queryCache.find({ queryKey })
    const presses = countedPresses()
    let shown = asked?.state
    const wasIdle = shown?.fetchStatus === 'idle'
    let fetches = 0
    const unsubscribe = queryCache.subscribe((event) => {
      if (event.type !== 'updated' || event.query !== asked) return
      if (event.action.type === 'fetch') fetches += 1
      if (event.action.type === 'success' && event.action.manual) shown = asked.state
    })
    try {
      return await load()
    } finally {
      unsubscribe()
      const loadedOnlyHere = wasIdle && fetches === 1 && presses === countedPresses()
      if (asked && loadedOnlyHere && shown?.data !== undefined && failedToLoad(asked.state)) asked.setState({ ...shown, fetchStatus: 'idle', isInvalidated: true })
    }
  }

  client.query = (options) => keepingShownData(options.queryKey, () => query(options))
  client.fetchQuery = (options) => keepingShownData(options.queryKey, () => fetchQuery(options))
  return client
}
