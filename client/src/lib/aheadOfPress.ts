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
    const shown = asked?.state
    const presses = countedPresses()
    try {
      return await load()
    } finally {
      const startedHere = shown?.fetchStatus === 'idle' && presses === countedPresses()
      if (asked && startedHere && shown.data !== undefined && failedToLoad(asked.state)) asked.setState({ ...shown, isInvalidated: true })
    }
  }

  client.query = (options) => keepingShownData(options.queryKey, () => query(options))
  client.fetchQuery = (options) => keepingShownData(options.queryKey, () => fetchQuery(options))
  return client
}
