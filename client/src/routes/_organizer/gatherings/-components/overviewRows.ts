import type { QueryClient } from '@tanstack/react-query'
import { getOverviewQueryKey, type overviewResponse } from '@/api/generated/api'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import { shownLongEnough } from '@/hooks/actionStore'
import { changeCached } from '@/lib/changeCached'

export async function changeOverviewRows(queryClient: QueryClient, gatheringId: number, change: (row: OverviewRow) => OverviewRow) {
  const queryKey = getOverviewQueryKey(gatheringId)
  await shownLongEnough()
  await queryClient.cancelQueries({ queryKey })
  changeCached<overviewResponse>(queryClient, queryKey, (cached) =>
    cached.status === 200 ? { ...cached, data: { ...cached.data, rows: cached.data.rows.map(change) } } : cached,
  )
}

export function withReminder(row: OverviewRow, { projectIds }: Gathering): OverviewRow {
  const { status, notified, linkActive, active } = row
  return { ...row, remindable: status === 'pending' && notified && linkActive && (active || projectIds.length === 0) }
}

export function withInvitationQueued(row: OverviewRow, gathering: Gathering): OverviewRow {
  return withReminder({ ...row, mail: 'waiting', linkActive: true, notified: true, notifiable: false }, gathering)
}
