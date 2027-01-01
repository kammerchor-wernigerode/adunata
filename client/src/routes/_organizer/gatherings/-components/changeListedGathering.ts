import type { QueryClient } from '@tanstack/react-query'
import { getListGatheringsQueryKey, type listGatheringsResponse } from '@/api/generated/api'
import type { Gathering, ListedGathering } from '@/api/generated/model'
import { changeCached } from '@/lib/changeCached'

export function changeListedGathering(queryClient: QueryClient, saved: Gathering) {
  const replace = (listed: ListedGathering) => (listed.gathering.id === saved.id ? { ...listed, gathering: saved } : listed)
  changeCached<listGatheringsResponse>(queryClient, getListGatheringsQueryKey(), (cached) =>
    cached.status === 200 ? { ...cached, data: { ...cached.data, upcoming: cached.data.upcoming.map(replace), past: cached.data.past.map(replace) } } : cached,
  )
}
