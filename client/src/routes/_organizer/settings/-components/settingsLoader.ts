import type { QueryClient } from '@tanstack/react-query'
import { getReadSettingsQueryOptions } from '@/api/generated/api'

export const settingsLoader = {
  handler: ({ context: { queryClient } }: { context: { queryClient: QueryClient } }) =>
    queryClient.prefetchQuery(getReadSettingsQueryOptions({ query: { staleTime: 0 } })),
  staleReloadMode: 'blocking',
} as const
