import { useQuery } from '@tanstack/react-query'
import { withCheckedAnswer } from '@/api/checkedAnswer'
import { projectPage } from '@/api/generated/api'
import { authorization } from '@/participation/personalLink'

export function projectQueryKey(secret: string) {
  return ['project', secret] as const
}

/** The project and the gatherings the link with this secret opens, or the 404 of a link that does not work. */
export function useProjectPage(secret: string) {
  return useQuery(
    withCheckedAnswer({
      queryKey: projectQueryKey(secret),
      queryFn: () => projectPage(authorization(secret)),
      enabled: secret !== '',
    }),
  )
}
