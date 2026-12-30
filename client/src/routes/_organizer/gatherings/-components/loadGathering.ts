import type { QueryClient } from '@tanstack/react-query'
import { redirect } from '@tanstack/react-router'
import { getGetGatheringQueryOptions } from '@/api/generated/api'
import { answeredData } from '@/lib/source'

export async function loadGathering(queryClient: QueryClient, gatheringId: string) {
  const gathering = await queryClient.query(getGetGatheringQueryOptions(Number(gatheringId)))
  if (gathering.status === 404) throw redirect({ to: '/gatherings' })
  return answeredData(gathering)
}
