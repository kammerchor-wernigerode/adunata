import { useEffect, useId, useRef, useState } from 'react'
import { deleteGathering, useOverview } from '@/api/generated/api'
import type { Gathering, OverviewRow } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { WithdrawButtons } from '@/components/WithdrawButtons'
import { useSubmission } from '@/hooks/useSubmission'
import { useWithdrawPeriod } from '@/hooks/useWithdrawPeriod'
import { useTranslate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'

/** Deletes a gathering after a period in which the same button withdraws the deletion. Leaving the page within the period withdraws it too, and a request that outlives the section reports no end of the countdown, so it cannot unlock a later one. Its sentence of consequence counts the members who get the cancellation mail and says that responses are lost, both from the rows of the overview. It renders once those rows are known and follows them, also while a period runs. Without them it keeps the last sentence it knew, so a period keeps its warning and it can still say that the deletion was withdrawn or failed and can start it again. */
export function DeleteGathering({
  gathering,
  onCountdown,
  onDeleted,
}: {
  gathering: Gathering
  onCountdown: (running: boolean) => void
  onDeleted: () => Promise<void>
}) {
  const id = useId()
  const translate = useTranslate()
  const { pending, failed, submit } = useSubmission()
  const rows = dataOf(useOverview(gathering.id).data)?.rows
  const liveConsequence = rows && consequenceOf(rows)
  const [lastConsequence, setLastConsequence] = useState(liveConsequence)
  if (liveConsequence !== undefined && liveConsequence !== lastConsequence) setLastConsequence(liveConsequence)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const period = useWithdrawPeriod(remove, (running) => {
    if (mounted.current) onCountdown(running)
  })
  const { counting, paused, withdrawn, stop } = period
  const consequence = liveConsequence ?? lastConsequence
  if (consequence === undefined) return null

  function consequenceOf(known: OverviewRow[]) {
    const open = !gathering.cancelled && !gathering.ended
    const mails = open ? known.filter((row) => row.notified).length : 0
    const responded = known.some((row) => row.status !== 'pending')
    return [mails > 0 ? translate('gathering-delete-mails', { count: mails }) : '', mails > 0 || responded ? translate('gathering-delete-responses') : '']
      .filter(Boolean)
      .join(' ')
  }

  function remove() {
    return submit(async () => {
      const result = await deleteGathering(gathering.id)
      if (result.status !== 204 && result.status !== 404) return false
      await onDeleted()
      return true
    }).finally(stop)
  }

  return (
    <Section aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="font-heading text-lg">
        {translate('gathering-delete')}
      </h2>
      {consequence && <p className="mt-1 max-w-reading">{consequence}</p>}
      <WithdrawButtons period={period} label={translate('gathering-delete')} undoLabel={translate('member-delete-undo')} disabled={pending} />
      <div role="status" className="mt-2 empty:hidden">
        {counting ? (
          <Alert variant="warning" className="wrap-anywhere">
            <p className="max-w-reading">
              {[translate(paused ? 'gathering-delete-paused' : 'gathering-delete-pending', { title: gathering.title }), consequence].filter(Boolean).join(' ')}
            </p>
          </Alert>
        ) : (
          withdrawn && <p className="wrap-anywhere">{translate('member-delete-withdrawn', { name: gathering.title })}</p>
        )}
      </div>
      <div role="alert" className="mt-2 empty:hidden">
        {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
      </div>
    </Section>
  )
}
