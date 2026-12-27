import { useSyncExternalStore } from 'react'
import type { inviteResponse, inviteToProjectResponse } from '@/api/generated/api'
import { useSubmission } from '@/hooks/useSubmission'
import { finished, orFallback } from '@/lib/succeeded'

type Send = { state: 'running' | 'answered' | 'failed'; selections: string[][]; followedEntries: Record<string, boolean> }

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

function covers(send: Send, ticked: string[]) {
  return send.selections.some((selection) => haveSameTicks(selection, ticked))
}

export function useInvitationSend(invitation: string) {
  const { submit } = useSubmission()
  const send = useSyncExternalStore(subscribeSends, () => sends.get(invitation))

  async function start({ ticked, pressedId, request, openNextPage, refreshLists }: Start) {
    if (isPending(sends.get(invitation))) return
    await submit(async () => {
      const running: Send = { state: 'running', selections: [ticked], followedEntries: {} }
      keepSend(invitation, running)
      const response = await orFallback<inviteResponse | inviteToProjectResponse | undefined>(request, undefined)
      if (response?.status !== 201) {
        keepSend(invitation, { ...(sends.get(invitation) ?? running), state: 'failed' })
        return false
      }
      const { count } = response.data
      keepSend(invitation, { ...running, state: 'answered' })
      await finished(() => openNextPage(count))
      refreshLists()
      keepSend(invitation, undefined)
      return true
    }, pressedId)
  }

  function followTicks(entry: string, previous: string[], next: string[]) {
    const latest = sends.get(invitation)
    if (latest?.state === 'failed') keepSend(invitation, undefined)
    if (latest?.state !== 'running') return
    const followed = latest.followedEntries[entry] ?? (previous.length > 0 && covers(latest, previous))
    keepSend(invitation, {
      ...latest,
      selections: followed ? [...latest.selections, next] : latest.selections,
      followedEntries: { ...latest.followedEntries, [entry]: followed },
    })
  }

  return {
    pending: isPending(send),
    answered: send?.state === 'answered',
    failedWith: (ticked: string[]) => send?.state === 'failed' && covers(send, ticked),
    start,
    followTicks,
  }
}
