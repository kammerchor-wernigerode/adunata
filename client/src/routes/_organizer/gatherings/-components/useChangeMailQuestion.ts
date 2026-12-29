import { useRef, useState } from 'react'
import { changeGathering, type changeGatheringResponse } from '@/api/generated/api'
import type { GatheringInput, MembersToTell } from '@/api/generated/model'
import { shownLongEnough } from '@/hooks/actionStore'
import type { Outcome } from '@/hooks/useSubmission'
import { messageOfAnswer } from '@/lib/refusal'
import { gatheringTexts } from './gatheringTexts'

type Question = {
  gatheringId: number
  values: GatheringInput
  mail: MembersToTell
  originId: string
  proceed: (answer: changeGatheringResponse) => Promise<unknown>
}

export function useChangeMailQuestion() {
  const [question, setQuestion] = useState<Question>()
  const [open, setOpen] = useState(false)
  const latest = useRef<Question>(undefined)
  const closed = useRef(Promise.resolve())
  const announceClosed = useRef(() => {})

  function ask(asked: Question) {
    closed.current = new Promise((resolve) => {
      announceClosed.current = resolve
    })
    show(asked)
    setOpen(true)
  }

  function show(shown: Question) {
    latest.current = shown
    setQuestion(shown)
  }

  async function decide(asked: Question, notifyMembers: boolean): Promise<Outcome> {
    const { gatheringId, values, mail, proceed } = asked
    const result = await changeGathering(gatheringId, { ...values, notifyMembers, replacesWaitingMail: mail.replaces })
    await shownLongEnough()
    if (result.status === 409) {
      show({ ...asked, mail: result.data })
      return { id: 'gathering-change-mail-left' }
    }
    if (result.status !== 200 && result.status !== 401 && result.status !== 422) return messageOfAnswer(result, gatheringTexts)
    if (result.status === 422) {
      setOpen(false)
      await closed.current
    }
    await proceed(result)
    if (latest.current === asked) setOpen(false)
    return true
  }

  const dialog = question && {
    open,
    mail: question.mail,
    onCancel: () => setOpen(false),
    onDecide: (notifyMembers: boolean) => decide(question, notifyMembers),
    onClosed: () => {
      document.getElementById(question.originId)?.focus()
      announceClosed.current()
    },
  }
  return { ask, dialog }
}
