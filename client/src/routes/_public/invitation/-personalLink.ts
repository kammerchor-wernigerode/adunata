import { type QueryClient, useQuery } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { withCheckedAnswer } from '@/api/checkedAnswer'
import { invitationPage } from '@/api/generated/api'
import { authorization } from '@/participation/personalLink'
import { projectQueryOptions } from '@/participation/useProjectPage'

export function invitationQueryKey(secret: string) {
  return ['invitation', secret] as const
}

export function useInvitationPage(secret: string) {
  const router = useRouter()

  async function loadProject(client: QueryClient) {
    const project = await client.query(projectQueryOptions(secret))
    if (project.status === 200) await router.loadRouteChunk(router.routesById['/_public/project/'])
  }

  return useQuery(
    withCheckedAnswer({
      queryKey: invitationQueryKey(secret),
      queryFn: async ({ client }) => {
        const invitation = await invitationPage(authorization(secret))
        if (invitation.status === 404) await loadProject(client).catch((error: unknown) => {
          if (client.getQueryData(invitationQueryKey(secret)) === undefined) throw error
        })
        return invitation
      },
      enabled: secret !== '',
    }),
  )
}
