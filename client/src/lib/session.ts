import type { QueryClient } from '@tanstack/react-query'
import { getCurrentSessionQueryKey } from '@/api/generated/api'
import { statusOf } from '@/lib/source'

export async function sessionHasEnded(queryClient: QueryClient): Promise<boolean> {
  const queryKey = getCurrentSessionQueryKey()
  await queryClient.invalidateQueries({ queryKey })
  return statusOf(queryClient.getQueryData(queryKey)) === 401
}
