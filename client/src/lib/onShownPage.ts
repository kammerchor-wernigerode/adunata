import { hashKey, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { clientSharingCache } from '@/lib/clientSharingCache'
import { countJoinOf } from '@/lib/pageClock'

export function onShownPage(shared: QueryClient, pressed: boolean): QueryClient {
  const client = clientSharingCache(shared)
  const query = client.query.bind(client)
  const fetchQuery = client.fetchQuery.bind(client)

  async function orShownData<T>(queryKey: QueryKey, load: () => Promise<T>): Promise<T> {
    if (pressed) countJoinOf(hashKey(queryKey))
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
