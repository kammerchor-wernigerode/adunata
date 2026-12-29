import { useQuery } from '@tanstack/react-query'
import { withCheckedAnswer } from '@/api/checkedAnswer'
import { invitationPage } from '@/api/generated/api'
import { useFragmentSecret } from '@/hooks/useFragmentSecret'
import { authorization } from '@/participation/personalLink'

/** The secret of the personal link. It leaves the client only in the `Authorization` header. */
export function usePersonalLinkSecret(): string {
  return useFragmentSecret()[0]
}

export function invitationQueryKey(secret: string) {
  return ['invitation', secret] as const
}

export function useInvitationPage(secret: string) {
  return useQuery(
    withCheckedAnswer({
      queryKey: invitationQueryKey(secret),
      queryFn: () => invitationPage(authorization(secret)),
      enabled: secret !== '',
    }),
  )
}
