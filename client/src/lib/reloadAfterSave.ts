import type { QueryClient, QueryKey } from '@tanstack/react-query'

export async function reloadAfterSave<T>(queryClient: QueryClient, queryKey: QueryKey, withSaved: (shown: T) => T) {
  const savedAt = Date.now()
  await queryClient.invalidateQueries({ queryKey })
  const query = queryClient.getQueryCache().find<T>({ queryKey })
  if (query?.state.data === undefined || query.state.dataUpdatedAt >= savedAt) return
  query.setState({ data: withSaved(query.state.data), dataUpdatedAt: savedAt })
  await queryClient.invalidateQueries({ queryKey, refetchType: 'none' })
}
