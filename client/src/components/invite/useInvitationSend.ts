import { useSyncExternalStore } from 'react'
import type { inviteResponse, inviteToProjectResponse } from '@/api/generated/api'
import { useSubmission } from '@/hooks/useSubmission'
import { finished, orFallback } from '@/lib/succeeded'

type Send = { state: 'running' | 'answered' | 'failed'; ticked: string[] }

type Start = {
  ticked: string[]
  pressedId: string
  request: () => Promise<inviteResponse | inviteToProjectResponse>
  openNextPage: (invited: number) => Promise<unknown>
  refreshLists: () => void
}

const sends = new Map<string, Send>()
const listeners = new Set<() => void>()

function keepSend(invitation: string, send: Send | undefined) {
  if (send) sends.set(invitation, send)
  else sends.delete(invitation)
  for (const listener of listeners) listener()
}

function subscribeSends(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function forgetSends() {
  sends.clear()
}

function isPending(send: Send | undefined) {
  return send !== undefined && send.state !== 'failed'
}

function haveSameTicks(first: string[], second: string[]) {
  return first.length === second.length && first.every((id) => second.includes(id))
}

export function useInvitationSend(invitation: string) {
  const { submit } = useSubmission()
  const send = useSyncExternalStore(subscribeSends, () => sends.get(invitation))

  async function start({ ticked, pressedId, request, openNextPage, refreshLists }: Start) {
    if (isPending(sends.get(invitation))) return
    await submit(async () => {
      keepSend(invitation, { state: 'running', ticked })
      const response = await orFallback<inviteResponse | inviteToProjectResponse | undefined>(request, undefined)
      if (response?.status !== 201) {
        keepSend(invitation, { state: 'failed', ticked })
        return false
      }
      const { count } = response.data
      keepSend(invitation, { state: 'answered', ticked })
      await finished(() => openNextPage(count))
      keepSend(invitation, undefined)
      refreshLists()
      return true
    }, pressedId)
  }

  function dropFailure() {
    if (sends.get(invitation)?.state === 'failed') keepSend(invitation, undefined)
  }

  return {
    pending: isPending(send),
    answered: send?.state === 'answered',
    failedWith: (ticked: string[]) => send?.state === 'failed' && haveSameTicks(send.ticked, ticked),
    start,
    dropFailure,
  }
}
