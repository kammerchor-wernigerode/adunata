import type { QueryClient } from '@tanstack/react-query'
import type { overviewResponse } from '@/api/generated/api'
import type { Member, OverviewRow } from '@/api/generated/model'
import { changeCached } from '@/lib/changeCached'

export function countNewlyActive(queryClient: QueryClient, before: Member | undefined) {
  const mayBeOf = ({ firstName, lastName }: OverviewRow) => firstName === before?.firstName && lastName === before.lastName
  const overviews = queryClient.getQueryCache().findAll({ predicate: ({ queryKey }) => /^\/api\/gatherings\/\d+\/overview$/.test(String(queryKey[0])) })
  for (const { queryKey } of overviews) {
    changeCached<overviewResponse>(queryClient, queryKey, (cached) =>
      cached.status === 200 && !cached.data.rows.some(mayBeOf) ? { ...cached, data: { ...cached.data, leftToInvite: cached.data.leftToInvite + 1 } } : cached,
    )
  }
}
