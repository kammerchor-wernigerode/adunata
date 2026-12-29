import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useId } from 'react'
import { changeLineUp, getGetLineUpEntryQueryKey, getLineUpEntry, stopAsking } from '@/api/generated/api'
import type { LineUpEntry } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { DestructiveQuestion } from '@/components/DestructiveQuestion'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { shownLongEnough } from '@/hooks/actionStore'
import { type Outcome, useSubmission } from '@/hooks/useSubmission'
import { type Message, useTranslate } from '@/l10n/translate'
import { resultRendered } from '@/lib/resultRendered'
import { finished, orFallback } from '@/lib/succeeded'
import { messageOfAnswer, noAnswer } from '@/lib/refusal'
import { memberGone, namesGone, projectGone } from './goneTexts'

type AskedLineUpProps = {
  projectId: number
  entry: LineUpEntry
  /** Reads the member again after an action, with the notice of its success or nothing after a failure. */
  onDone: (notice?: Message) => Promise<unknown>
  onQuestionChange: (open: boolean) => void
}

export function AskedLineUp({ projectId, entry, onDone, onQuestionChange }: AskedLineUpProps) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const name = `${entry.firstName} ${entry.lastName}`
  const gone = memberGone(name)
  const { action, pending, failure, submit, reset } = useSubmission({ fallbackId: 'member-line-up-heading' })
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
    if (result.status !== 200) return messageOfAnswer(result, { gone })
    return result.data.asked ? { id: 'asked-add-inactive' } : true
  }

  async function stop() {
    const result = await stopAsking(projectId, entry.memberId)
    if (result.status !== 204) {
      const left = await orFallback(async () => (await getLineUpEntry(projectId, entry.memberId)).status === 404, false)
      if (left) return gone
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
    <Section aria-labelledby="member-line-up-heading">
      <h2 id="member-line-up-heading" tabIndex={-1}>{translate('line-up-member-section')}</h2>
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
        onOpenChange={(open) => {
          reset()
          onQuestionChange(open)
        }}
      />
      <div role="alert" className="mt-2 max-w-reading empty:hidden">
        {failure && <Alert variant="error">{translate(failure.id, failure.args)}</Alert>}
      </div>
    </Section>
  )
}
