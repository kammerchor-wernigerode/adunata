import { useQuery } from '@tanstack/react-query'
import { projectPage } from '@/api/generated/api'
import { authorization } from '@/lib/personalLink'

export function projectQueryKey(secret: string) {
  return ['project', secret] as const
}

/** The project and the gatherings the link with this secret opens. */
export function useProjectPage(secret: string) {
  return useQuery({
    queryKey: projectQueryKey(secret),
    queryFn: () => projectPage(authorization(secret)),
    enabled: secret !== '',
    retry: false,
  })
}
