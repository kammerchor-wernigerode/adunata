import { QueryClient } from '@tanstack/react-query'

export function clientSharingCache(shared: QueryClient): QueryClient {
  return new QueryClient({ queryCache: shared.getQueryCache(), mutationCache: shared.getMutationCache(), defaultOptions: shared.getDefaultOptions() })
}
