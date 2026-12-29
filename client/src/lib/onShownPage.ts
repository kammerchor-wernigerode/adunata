import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { clientSharingCache } from '@/lib/clientSharingCache'

export function onShownPage(shared: QueryClient): QueryClient {
  const client = clientSharingCache(shared)
  const query = shared.query.bind(shared)
  const fetchQuery = shared.fetchQuery.bind(shared)

  async function orShownData<T>(queryKey: QueryKey, load: () => Promise<T>): Promise<T> {
    try {
      return await load()
    } catch (error) {
      const shown = client.getQueryData<T>(queryKey)
      if (shown === undefined) throw error
      return shown
    }
  }

  client.query = (options) => orShownData(options.queryKey, () => query(options))
  client.fetchQuery = (options) => orShownData(options.queryKey, () => fetchQuery(options))
  return client
}
