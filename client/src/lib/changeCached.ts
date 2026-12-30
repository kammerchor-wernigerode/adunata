import type { QueryClient, QueryKey } from '@tanstack/react-query'

export function changeCached<T>(queryClient: QueryClient, queryKey: QueryKey, change: (cached: T) => T) {
  const query = queryClient.getQueryCache().find<T>({ queryKey })
  if (query?.state.data !== undefined) query.setState({ data: change(query.state.data), dataUpdatedAt: Date.now() })
}
