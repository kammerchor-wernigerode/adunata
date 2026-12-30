import { useEffect, useId, useRef, useState } from 'react'
import { listInvitations, listLineUp } from '@/api/generated/api'
import { shownLongEnough } from '@/hooks/actionStore'
import { useSubmission } from '@/hooks/useSubmission'
import type { Message } from '@/l10n/translate'
import { orFallback } from '@/lib/succeeded'
import { preselectionId } from './Preselection'
import { choiceClearings } from './storedChoices'

type PreselectionUse = {
  onApply: (memberIds: number[]) => Message[]
  moves?: number
}

export function usePreselection({ onApply, moves = 0 }: PreselectionUse) {
  const loading = useSubmission({ sharedKey: `${useId()}/${moves}` })
  const [applied, setApplied] = useState<Message[]>([])
  const [appliedRoom, setAppliedRoom] = useState<Message[]>([])
  const [failed, setFailed] = useState(false)
  const mounted = useRef(true)
  const latestMoves = useRef(moves)
  const latestOnApply = useRef(onApply)

  useEffect(() => {
    latestMoves.current = moves
    latestOnApply.current = onApply
  })

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  function clearNotices() {
    setApplied([])
    setFailed(false)
  }

  function clearNoticesAndRoom() {
    clearNotices()
    setAppliedRoom([])
  }

  function apply(memberIds: number[]) {
    const sentences = latestOnApply.current(memberIds)
    setFailed(false)
    setApplied(sentences)
    setAppliedRoom(sentences)
  }

  async function applyLoaded<Answer extends { status: number }>(request: () => Promise<Answer>, memberIdsOf: (answer: Answer) => number[] | undefined) {
    const movesAtStart = latestMoves.current
    const clearingsAtStart = choiceClearings()
    const { ended, loaded } = await orFallback(
      async () => {
        const answer = await request()
        return { ended: answer.status === 401, loaded: memberIdsOf(answer) }
      },
      { ended: false, loaded: undefined },
    )
    await shownLongEnough()
    if (!mounted.current || latestMoves.current !== movesAtStart || ended) return
    if (!loaded) {
      setApplied([])
      setFailed(true)
      return
    }
    if (choiceClearings() === clearingsAtStart) apply(loaded)
  }

  function load(applyIt: () => Promise<void>) {
    return loading.submit(async () => {
      await applyIt()
      return true
    }, preselectionId)
  }

  function applyGathering(id: number) {
    return load(() => applyLoaded(() => listInvitations(id), (answer) => (answer.status === 200 ? answer.data.map((invitation) => invitation.memberId) : undefined)))
  }

  function applyProject(id: number) {
    return load(() =>
      applyLoaded(() => listLineUp(id), (answer) => (answer.status === 200 ? answer.data.filter((member) => member.active).map((member) => member.memberId) : undefined)),
    )
  }

  return { action: loading.action, applied, appliedRoom, failed, apply, applyGathering, applyProject, clearNotices, clearNoticesAndRoom }
}
