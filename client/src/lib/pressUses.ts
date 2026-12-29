import { hashKey, type QueryClient } from '@tanstack/react-query'
import { clientSharingCache } from '@/lib/clientSharingCache'

const uses = new Map<string, number>()

export function countUse(pathOrQueryHash: string) {
  uses.set(pathOrQueryHash, countedUses(pathOrQueryHash) + 1)
}

export function countedUses(pathOrQueryHash: string): number {
  return uses.get(pathOrQueryHash) ?? 0
}

export function countingUses(shared: QueryClient): QueryClient {
  const client = clientSharingCache(shared)
  const query = client.query.bind(client)
  const fetchQuery = client.fetchQuery.bind(client)

  client.query = (options) => {
    countUse(hashKey(options.queryKey))
    return query(options)
  }
  client.fetchQuery = (options) => {
    countUse(hashKey(options.queryKey))
    return fetchQuery(options)
  }
  return client
}
