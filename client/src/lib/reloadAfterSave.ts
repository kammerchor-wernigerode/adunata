import type { QueryClient, QueryKey } from '@tanstack/react-query'

export async function reloadAfterSave<T>(queryClient: QueryClient, queryKey: QueryKey, withSaved: (shown: T) => T) {
  const savedAt = Date.now()
  await queryClient.invalidateQueries({ queryKey })
  if ((queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? savedAt) >= savedAt) return
  queryClient.setQueryData<T>(queryKey, (shown) => shown && withSaved(shown), { updatedAt: savedAt })
  await queryClient.invalidateQueries({ queryKey, refetchType: 'none' })
}
