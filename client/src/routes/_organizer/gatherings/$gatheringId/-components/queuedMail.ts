import type { QueryClient } from '@tanstack/react-query'
import { getOverviewQueryKey, type overviewResponse } from '@/api/generated/api'
import type { OverviewRow } from '@/api/generated/model'
import { shownLongEnough } from '@/hooks/actionStore'
import { changeCached } from '@/lib/changeCached'

export async function showQueuedMail(queryClient: QueryClient, gatheringId: number, afterQueuing: (row: OverviewRow) => OverviewRow) {
  const queryKey = getOverviewQueryKey(gatheringId)
  await shownLongEnough()
  await queryClient.cancelQueries({ queryKey })
  changeCached<overviewResponse>(queryClient, queryKey, (cached) =>
    cached.status === 200 ? { ...cached, data: { ...cached.data, rows: cached.data.rows.map(afterQueuing) } } : cached,
  )
}
