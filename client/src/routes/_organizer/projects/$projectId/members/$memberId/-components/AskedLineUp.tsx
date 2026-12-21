import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useId, useState } from 'react'
import { changeLineUp, getLineUpEntry, stopAsking } from '@/api/generated/api'
import type { LineUpEntry } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { WithdrawButtons } from '@/components/WithdrawButtons'
import { useFocusAfterSave } from '@/hooks/useFocusAfterSave'
import { useSubmission } from '@/hooks/useSubmission'
import { useWithdrawPeriod } from '@/hooks/useWithdrawPeriod'
import { useTranslate } from '@/l10n/translate'
import { finished } from '@/lib/succeeded'

type AskedLineUpProps = {
  projectId: number
  entry: LineUpEntry
  /** Reads the member again after an action, with the notice of its success or nothing after a failure. */
  onDone: (notice?: string) => Promise<unknown>
}

/** The section "Line-up" of the page of an asked member: "Add to the line-up" for an active member, and "Stop asking" after a period in which the same button withdraws it. Leaving the page within the period withdraws it too. */
export function AskedLineUp({ projectId, entry, onDone }: AskedLineUpProps) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const name = `${entry.firstName} ${entry.lastName}`
  const { pending, failed, submit, reset } = useSubmission()
  const [reading, setReading] = useState(false)
  const addId = useId()
  const focusAfterAdd = useFocusAfterSave(pending || reading)
  const period = useWithdrawPeriod(stop, (running) => {
    if (running) reset()
  })
  const { counting, paused, withdrawn } = period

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

  function stop() {
    return submit(async () => {
      const done = (await stopAsking(projectId, entry.memberId)).status === 204
      if (!done) {
        await onDone()
        return false
      }
      await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])), refetchType: 'none' })
      await navigate({ to: '/projects/$projectId', params: { projectId: String(projectId) }, state: { askedStopped: name } })
      return true
    }).finally(period.stop)
  }

  return (
    <Section aria-labelledby="member-line-up-heading">
      <h2 id="member-line-up-heading">{translate('line-up-member-section')}</h2>
      {entry.active && (
        <>
          <p className="mt-2 max-w-reading wrap-anywhere">{translate('asked-add-consequence', { firstName: entry.firstName })}</p>
          <Button id={addId} className="mt-3" disabled={pending || reading || counting} onClick={() => void add()}>
            {translate('asked-add')}
          </Button>
        </>
      )}
      <p className="mt-4 max-w-reading wrap-anywhere">{translate('asked-stop-consequence')}</p>
      <WithdrawButtons period={period} label={translate('asked-stop')} undoLabel={translate('asked-stop-undo')} disabled={pending || reading} />
      <div role="status" className="mt-2 max-w-reading empty:hidden">
        {counting ? (
          <Alert variant="warning" className="wrap-anywhere">
            {translate(paused ? 'asked-stop-paused' : 'asked-stop-pending', { name })}
          </Alert>
        ) : (
          withdrawn && <p className="wrap-anywhere">{translate('asked-stop-withdrawn', { name })}</p>
        )}
      </div>
      <div role="alert" className="mt-2 max-w-reading empty:hidden">
        {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
      </div>
    </Section>
  )
}
