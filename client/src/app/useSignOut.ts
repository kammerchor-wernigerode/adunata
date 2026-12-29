import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useId } from 'react'
import { getCurrentSessionQueryKey, signOut } from '@/api/generated/api'
import { useSubmission } from '@/hooks/useSubmission'
import { messageOfAnswer } from '@/lib/refusal'
import { clearStoredChoices } from '@/participation/invite/storedChoices'

export function useSignOut() {
  const triggerId = useId()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { pending, failure, submit } = useSubmission()

  function leave(onLeaving: () => void) {
    return submit(async () => {
      const result: { status: number; data?: unknown } = await signOut()
      if (result.status !== 204) return messageOfAnswer(result)
      clearStoredChoices()
      onLeaving()
      await navigate({ to: '/sign-in' })
      await queryClient.resetQueries({ queryKey: getCurrentSessionQueryKey() })
      queryClient.removeQueries({ type: 'inactive' })
      return true
    }, triggerId)
  }

  return { triggerId, pending, failure, leave }
}

export type SignOut = ReturnType<typeof useSignOut>
