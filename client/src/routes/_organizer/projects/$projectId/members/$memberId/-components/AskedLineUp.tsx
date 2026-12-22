import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useId, useState } from 'react'
import { changeLineUp, getGetLineUpEntryQueryKey, getLineUpEntry, stopAsking } from '@/api/generated/api'
import type { LineUpEntry } from '@/api/generated/model'
import { DestructiveQuestion } from '@/components/DestructiveQuestion'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import { useSubmission } from '@/hooks/useSubmission'
import { useTranslate } from '@/l10n/translate'
import { finished } from '@/lib/succeeded'

type AskedLineUpProps = {
  projectId: number
  entry: LineUpEntry
  /** Reads the member again after an action, with the notice of its success or nothing after a failure. */
  onDone: (notice?: string) => Promise<unknown>
  onQuestionChange: (open: boolean) => void
}

export function AskedLineUp({ projectId, entry, onDone, onQuestionChange }: AskedLineUpProps) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const name = `${entry.firstName} ${entry.lastName}`
  const { pending, failed, submit, reset } = useSubmission()
  const [reading, setReading] = useState(false)
  const addId = useId()
  const focusAfterAdd = useFocusAfterSave(pending || reading)
  const stopConsequence = translate('asked-stop-consequence')

  async function add() {
    const outcome: { ran: boolean; done?: boolean; notice?: string } = { ran: false }
    await submit(async () => {
      outcome.ran = true
      const done = (await changeLineUp(projectId, { memberIds: [entry.memberId] })).status === 201 && (await joined())
      outcome.done = done
      if (done) outcome.notice = translate('asked-added', { name })
      return done
    })
    if (!outcome.ran) return
    setReading(true)
    await finished(() => onDone(outcome.notice))
    if (!outcome.done) focusAfterAdd.focus(addId)
    setReading(false)
  }

  /** Whether the member stands in the line-up now, because saving the line-up skips a member who became inactive meanwhile. */
  async function joined() {
    const result = await getLineUpEntry(projectId, entry.memberId)
    return result.status === 200 && !result.data.asked
  }

  async function stop() {
    if ((await stopAsking(projectId, entry.memberId)).status !== 204) {
      await onDone()
      return joinedByNow()
    }
    await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])), refetchType: 'none' })
    await navigate({ to: '/projects/$projectId', params: { projectId: String(projectId) }, state: { askedStopped: name } })
    return true
  }

  function joinedByNow() {
    const read = queryClient.getQueryData<Awaited<ReturnType<typeof getLineUpEntry>>>(getGetLineUpEntryQueryKey(projectId, entry.memberId))
    return read?.status === 200 && !read.data.asked
  }

  return (
    <Section aria-labelledby="member-line-up-heading">
      <h2 id="member-line-up-heading">{translate('line-up-member-section')}</h2>
      {entry.active && (
        <>
          <p className="mt-2 max-w-reading wrap-anywhere">{translate('asked-add-consequence', { firstName: entry.firstName })}</p>
          <Button id={addId} className="mt-3" disabled={pending || reading} onClick={() => void add()}>
            {translate('asked-add')}
          </Button>
        </>
      )}
      <p className="mt-4 mb-3 max-w-reading wrap-anywhere">{stopConsequence}</p>
      <DestructiveQuestion
        label={translate('asked-stop')}
        title={translate('asked-stop-title', { name })}
        description={stopConsequence}
        disabled={pending || reading}
        onConfirm={stop}
        onOpenChange={(open) => {
          reset()
          onQuestionChange(open)
        }}
      />
      <div role="alert" className="mt-2 max-w-reading empty:hidden">
        {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
      </div>
    </Section>
  )
}
