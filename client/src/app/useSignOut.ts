import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useId } from 'react'
import { signOut } from '@/api/generated/api'
import { leaveSession } from '@/app/expiredSession'
import { useSubmission } from '@/hooks/useSubmission'
import { messageOfAnswer } from '@/lib/refusal'

export function useSignOut() {
  const triggerId = useId()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { pending, failure, submit } = useSubmission()

  function leave(onLeaving: () => void) {
    return submit(async () => {
      const result: { status: number; data?: unknown } = await signOut()
      if (result.status !== 204) return messageOfAnswer(result)
      onLeaving()
      await leaveSession(queryClient, router)
      return true
    }, triggerId)
  }

  return { triggerId, pending, failure, leave }
}

export type SignOut = ReturnType<typeof useSignOut>
