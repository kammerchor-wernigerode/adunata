import type { QueryClient } from '@tanstack/react-query'
import { getListGatheringsQueryKey, type listGatheringsResponse } from '@/api/generated/api'
import type { ListedGathering } from '@/api/generated/model'

export async function dropFromList(queryClient: QueryClient, gatheringId: number) {
  const queryKey = getListGatheringsQueryKey()
  const remains = ({ gathering }: ListedGathering) => gathering.id !== gatheringId
  await queryClient.cancelQueries({ queryKey })
  queryClient.setQueryData<listGatheringsResponse>(queryKey, (cached) =>
    cached?.status === 200 ? { ...cached, data: { ...cached.data, upcoming: cached.data.upcoming.filter(remains), past: cached.data.past.filter(remains) } } : cached,
  )
}
