import type { QueryClient } from '@tanstack/react-query'
import { getReadSettingsQueryOptions } from '@/api/generated/api'

export function settingsLoader({ context: { queryClient } }: { context: { queryClient: QueryClient } }) {
  return queryClient.prefetchQuery(getReadSettingsQueryOptions({ query: { staleTime: 0 } }))
}
