import { useQueryClient } from '@tanstack/react-query'
import { create } from 'zustand'
import type { inviteResponse, inviteToProjectResponse } from '@/api/generated/api'
import { shownLongEnough, useActions } from '@/hooks/actionStore'
import { useSubmission } from '@/hooks/useSubmission'
import type { Message } from '@/l10n/translate'
import { messageOfAnswer, noAnswer, signedOut } from '@/lib/refusal'
import { sessionHasEnded } from '@/lib/session'
import { finished, orFallback } from '@/lib/succeeded'

type Send = { answered: boolean; selections: string[][]; followedEntries: Record<string, boolean> }

type Start = {
  ticked: string[]
  request: () => Promise<inviteResponse | inviteToProjectResponse>
  openNextPage: (invited: number) => Promise<unknown>
  refreshLists: () => void
  gone: string
}

export const sendId = 'invite-send'

export const useSends = create<Record<string, Send>>(() => ({}))

function keepSend(invitation: string, send: Send) {
  useSends.setState({ [invitation]: send })
}

function forgetSend(invitation: string) {
  const { [invitation]: _, ...others } = useSends.getState()
  useSends.setState(others, true)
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
  const { action, pending, failure, submit, reset } = useSubmission({ sharedKey: invitation })
  const send = useSends((sends) => sends[invitation])
  const failedSignedOut = () => useActions.getState()[invitation]?.failure === signedOut

  function forgetFailedSend() {
    reset()
    forgetSend(invitation)
  }

  async function start({ ticked, request, openNextPage, refreshLists, gone }: Start) {
    await submit(async () => {
      const running: Send = { answered: false, selections: [ticked], followedEntries: {} }
      keepSend(invitation, running)
      const response = await orFallback<inviteResponse | inviteToProjectResponse | undefined>(request, undefined)
      if (response?.status !== 201) return failureOf(response, gone)
      await shownLongEnough()
      keepSend(invitation, { ...running, answered: true })
      await finished(() => openNextPage(response.data.count))
      refreshLists()
      forgetSend(invitation)
      return true
    }, sendId)
    if (failedSignedOut() && (await sessionHasEnded(queryClient)) && failedSignedOut()) forgetFailedSend()
  }

  function followTicks(entry: string, previous: string[], next: string[]) {
    if (useActions.getState()[invitation]?.failure) forgetFailedSend()
    const latest = useSends.getState()[invitation]
    if (!latest || latest.answered) return
    const followed = latest.followedEntries[entry] ?? (previous.length > 0 && covers(latest, previous))
    keepSend(invitation, {
      ...latest,
      selections: followed ? [...latest.selections, next] : latest.selections,
      followedEntries: { ...latest.followedEntries, [entry]: followed },
    })
  }

  return {
    action,
    pending,
    answered: send?.answered === true,
    failureWith: (ticked: string[]) => (send && covers(send, ticked) ? failure : undefined),
    start,
    followTicks,
  }
}
