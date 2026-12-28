import { useQueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import type { inviteResponse, inviteToProjectResponse } from '@/api/generated/api'
import { useSubmission } from '@/hooks/useSubmission'
import type { Message } from '@/l10n/translate'
import { messageOfAnswer, noAnswer, signedOut } from '@/lib/refusal'
import { sessionHasEnded } from '@/lib/session'
import { finished, orFallback } from '@/lib/succeeded'

type Send = { state: 'running' | 'answered' | 'failed'; failure?: Message; selections: string[][]; followedEntries: Record<string, boolean> }

type Start = {
  ticked: string[]
  pressedId: string
  request: () => Promise<inviteResponse | inviteToProjectResponse>
  openNextPage: (invited: number) => Promise<unknown>
  refreshLists: () => void
  gone: string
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

function failureOf(response: inviteResponse | inviteToProjectResponse | undefined, gone: string): Message {
  const failure = response ? messageOfAnswer(response, { gone }) : noAnswer
  return failure.id === noAnswer.id ? { id: 'invite-send-failed' } : failure
}

export function useInvitationSend(invitation: string) {
  const queryClient = useQueryClient()
  const { submit } = useSubmission()
  const send = useSyncExternalStore(subscribeSends, () => sends.get(invitation))

  async function start({ ticked, pressedId, request, openNextPage, refreshLists, gone }: Start) {
    if (isPending(sends.get(invitation))) return
    await submit(async () => {
      const running: Send = { state: 'running', selections: [ticked], followedEntries: {} }
      keepSend(invitation, running)
      const response = await orFallback<inviteResponse | inviteToProjectResponse | undefined>(request, undefined)
      if (response?.status !== 201) {
        const failure = failureOf(response, gone)
        keepSend(invitation, { ...(sends.get(invitation) ?? running), state: 'failed', failure })
        return failure
      }
      const { count } = response.data
      keepSend(invitation, { ...running, state: 'answered' })
      await finished(() => openNextPage(count))
      refreshLists()
      keepSend(invitation, undefined)
      return true
    }, pressedId)
    if (sends.get(invitation)?.failure === signedOut && (await sessionHasEnded(queryClient)) && sends.get(invitation)?.failure === signedOut) keepSend(invitation, undefined)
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
    failureWith: (ticked: string[]) => (send && covers(send, ticked) ? send.failure : undefined),
    start,
    followTicks,
  }
}
