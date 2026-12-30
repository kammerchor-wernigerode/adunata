import type { QueryClient } from '@tanstack/react-query'
import { getListGatheringsQueryKey, type listGatheringsResponse } from '@/api/generated/api'
import { withoutGathering } from './withoutGathering'

export async function dropFromList(queryClient: QueryClient, gatheringId: number) {
  const queryKey = getListGatheringsQueryKey()
  await queryClient.cancelQueries({ queryKey })
  queryClient.setQueryData<listGatheringsResponse>(queryKey, (cached) => (cached?.status === 200 ? { ...cached, data: withoutGathering(cached.data, gatheringId) } : cached))
}
