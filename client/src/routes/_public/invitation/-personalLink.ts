import { useQuery } from '@tanstack/react-query'
import { type RegisteredRouter, useRouter } from '@tanstack/react-router'
import { withCheckedAnswer } from '@/api/checkedAnswer'
import { invitationPage, projectPage } from '@/api/generated/api'
import { authorization } from '@/participation/personalLink'
import { projectQueryKey, useProjectPage } from '@/participation/useProjectPage'

export function invitationQueryKey(secret: string) {
  return ['invitation', secret] as const
}

function projectWithPageCode(secret: string, router: RegisteredRouter) {
  return withCheckedAnswer({
    queryKey: projectQueryKey(secret),
    queryFn: async () => {
      const project = await projectPage(authorization(secret))
      if (project.status === 200) await router.loadRouteChunk(router.routesById['/_public/project/'])
      return project
    },
  })
}

export function useProjectOfLink(secret: string) {
  return useProjectPage(secret, projectWithPageCode(secret, useRouter()))
}

export function useInvitationPage(secret: string) {
  const router = useRouter()

  return useQuery(
    withCheckedAnswer({
      queryKey: invitationQueryKey(secret),
      queryFn: async ({ client }) => {
        const invitation = await invitationPage(authorization(secret))
        if (invitation.status === 404) await client.query(projectWithPageCode(secret, router)).catch((error: unknown) => {
          if (client.getQueryData(invitationQueryKey(secret)) === undefined) throw error
        })
        return invitation
      },
      enabled: secret !== '',
    }),
  )
}
