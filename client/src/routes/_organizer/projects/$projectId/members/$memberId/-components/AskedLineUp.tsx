import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useId } from 'react'
import { changeLineUp, getGetLineUpEntryQueryKey, getLineUpEntry, stopAsking } from '@/api/generated/api'
import type { LineUpEntry } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { DestructiveQuestion } from '@/components/DestructiveQuestion'
import { shownLongEnough } from '@/hooks/actionStore'
import type { Outcome, useSubmission } from '@/hooks/useSubmission'
import { type Message, useTranslate } from '@/l10n/translate'
import { resultRendered } from '@/lib/resultRendered'
import { finished, orFallback } from '@/lib/succeeded'
import { messageOfAnswer, messageOfAnswerBelow, noAnswer } from '@/lib/refusal'
import { memberGone, namesGone, projectAbove, projectGone } from './goneTexts'

type AskedLineUpProps = {
  projectId: number
  entry: LineUpEntry
  submission: ReturnType<typeof useSubmission>
  /** Reads the member again after an action, with the notice of its success or nothing after a failure. */
  onDone: (notice?: Message) => Promise<unknown>
  onQuestionChange: (open: boolean) => void
}

export function AskedLineUp({ projectId, entry, submission, onDone, onQuestionChange }: AskedLineUpProps) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const name = `${entry.firstName} ${entry.lastName}`
  const gone = memberGone(name)
  const { action, pending, submit } = submission
  const addId = useId()
  const stopConsequence = translate('asked-stop-consequence')

  function add() {
    return submit(async () => {
      const joined = await orFallback(join, noAnswer)
      if (!namesGone(joined)) await finished(() => onDone(joined === true ? { id: 'asked-added', args: { name } } : undefined))
      await resultRendered()
      return joined
    }, addId)
  }

  async function join(): Promise<Outcome> {
    const result = await changeLineUp(projectId, { memberIds: [entry.memberId] })
    return result.status === 201 ? joinedNow() : messageOfAnswer(result, { gone: projectGone })
  }

  /** Whether the member stands in the line-up now, because saving the line-up skips a member who became inactive meanwhile. */
  async function joinedNow(): Promise<Outcome> {
    const result = await getLineUpEntry(projectId, entry.memberId)
    if (result.status !== 200) return messageOfAnswerBelow(projectAbove(projectId), result, { gone })
    return result.data.asked ? { id: 'asked-add-inactive' } : true
  }

  async function stop() {
    const result = await stopAsking(projectId, entry.memberId)
    if (result.status !== 204) {
      const read = await orFallback(() => getLineUpEntry(projectId, entry.memberId), undefined)
      if (read?.status === 404) return messageOfAnswerBelow(projectAbove(projectId), read, { gone })
      await onDone()
      await resultRendered()
      return joinedByNow() || messageOfAnswer(result, { gone })
    }
    await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])), refetchType: 'none' })
    await shownLongEnough()
    await navigate({ to: '/projects/$projectId', params: { projectId: String(projectId) }, state: { askedStopped: name } })
    return true
  }

  function joinedByNow() {
    const read = queryClient.getQueryData<Awaited<ReturnType<typeof getLineUpEntry>>>(getGetLineUpEntryQueryKey(projectId, entry.memberId))
    return read?.status === 200 && !read.data.asked
  }

  return (
    <>
      {entry.active && (
        <>
          <p className="mt-2 max-w-reading wrap-anywhere">{translate('asked-add-consequence', { firstName: entry.firstName })}</p>
          <ActionButton id={addId} action={action} runningText="running-save" className="mt-3" onClick={() => void add()}>
            {translate('asked-add')}
          </ActionButton>
        </>
      )}
      <p className="mt-4 mb-3 max-w-reading wrap-anywhere">{stopConsequence}</p>
      <DestructiveQuestion
        label={translate('asked-stop')}
        title={translate('asked-stop-title', { name })}
        description={stopConsequence}
        disabled={pending}
        runningText="running-save"
        onConfirm={stop}
        onOpenChange={onQuestionChange}
      />
    </>
  )
}
