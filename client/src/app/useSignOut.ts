import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useId } from 'react'
import { getCurrentSessionQueryKey, signOut } from '@/api/generated/api'
import { useSubmission } from '@/hooks/useSubmission'

export function useSignOut() {
  const triggerId = useId()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { pending, failed, submit } = useSubmission()

  function leave(onLeaving: () => void) {
    return submit(async () => {
      const result: { status: number } = await signOut()
      if (result.status !== 204) return false
      onLeaving()
      await navigate({ to: '/sign-in' })
      await queryClient.resetQueries({ queryKey: getCurrentSessionQueryKey() })
      queryClient.removeQueries({ type: 'inactive' })
      return true
    }, triggerId)
  }

  return { triggerId, pending, failed, leave }
}

export type SignOut = ReturnType<typeof useSignOut>
