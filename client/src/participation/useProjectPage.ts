import { useQuery } from '@tanstack/react-query'
import { withCheckedAnswer } from '@/api/checkedAnswer'
import { projectPage } from '@/api/generated/api'
import { failedBeforePress } from '@/lib/pageClock'
import { authorization } from '@/participation/personalLink'

export function projectQueryKey(secret: string) {
  return ['project', secret] as const
}

export function projectQueryOptions(secret: string) {
  return withCheckedAnswer({
    queryKey: projectQueryKey(secret),
    queryFn: () => projectPage(authorization(secret)),
  })
}

/** The project and the gatherings the link with this secret opens, or the 404 of a link that does not work. */
export function useProjectPage(secret: string, options = projectQueryOptions(secret)) {
  return useQuery({ ...options, enabled: ({ state }) => secret !== '' && (state.data !== undefined || state.status !== 'error' || failedBeforePress({ state })) })
}
