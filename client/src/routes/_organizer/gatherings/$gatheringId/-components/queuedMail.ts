import type { QueryClient } from '@tanstack/react-query'
import { getOverviewQueryKey, type overviewResponse } from '@/api/generated/api'
import type { OverviewRow } from '@/api/generated/model'

export async function showQueuedMail(queryClient: QueryClient, gatheringId: number, afterQueuing: (row: OverviewRow) => OverviewRow) {
  const queryKey = getOverviewQueryKey(gatheringId)
  await queryClient.cancelQueries({ queryKey })
  queryClient.setQueryData<overviewResponse>(queryKey, (cached) =>
    cached?.status === 200 ? { ...cached, data: { ...cached.data, rows: cached.data.rows.map(afterQueuing) } } : cached,
  )
}
