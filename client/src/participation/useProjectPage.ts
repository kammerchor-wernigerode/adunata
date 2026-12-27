import { useQuery } from '@tanstack/react-query'
import { projectPage } from '@/api/generated/api'
import { authorization } from '@/participation/personalLink'

export function projectQueryKey(secret: string) {
  return ['project', secret] as const
}

/** The project and the gatherings the link with this secret opens, or the 404 of a link that does not work. Any other status fails the query, so a refetch that fails keeps the page it loaded before. */
export function useProjectPage(secret: string) {
  return useQuery({
    queryKey: projectQueryKey(secret),
    queryFn: async () => {
      const result = await projectPage(authorization(secret))
      const status: number = result.status
      if (status !== 200 && status !== 404) throw new Error(`The API answered with status ${status}`)
      return result
    },
    enabled: secret !== '',
    retry: false,
  })
}
