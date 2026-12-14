import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { changeLineUpAt, useListLineUpAt } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { WithdrawButtons } from '@/components/WithdrawButtons'
import { useSubmission } from '@/hooks/useSubmission'
import { useWithdrawPeriod } from '@/hooks/useWithdrawPeriod'
import { useTranslate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'

/** The section "This gathering" of the page of one invitation: takes a member of a line-up off this one gathering after a period in which the same button withdraws it. Leaving the page within the period withdraws it too. It shows only while the line-up of a project of the open gathering holds the member. */
export function TakeOffGathering({ gathering, invitationId, name }: { gathering: Gathering; invitationId: number; name: string }) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const open = gathering.projectIds.length > 0 && !gathering.cancelled && !gathering.ended
  const lineUp = dataOf(useListLineUpAt(gathering.id, { query: { enabled: open } }).data)
  const { pending, failed, submit, reset } = useSubmission()
  const period = useWithdrawPeriod(takeOff, (running) => {
    if (running) reset()
  })
  const { counting, paused, withdrawn, stop } = period
  const inLineUp = lineUp?.some((member) => member.invitationId === invitationId && !member.takenOut)
  if (!open || !inLineUp) return null

  function takeOff() {
    return submit(async () => {
      const result = await changeLineUpAt(gathering.id, { takeOff: [invitationId] })
      if (result.status !== 200) return false
      await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])), refetchType: 'none' })
      await navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: String(gathering.id) }, state: result.data.takenOff > 0 ? { takenOff: name } : {} })
      return true
    }).finally(stop)
  }

  return (
    <Section aria-labelledby="this-gathering-heading">
      <h2 id="this-gathering-heading">{translate('taken-out-section')}</h2>
      <p className="mt-2 wrap-anywhere">{translate('taken-out-consequence', { name })}</p>
      <WithdrawButtons
        period={period}
        label={translate('taken-out-take-off')}
        undoLabel={translate('line-up-member-remove-undo')}
        accessibleLabel={translate('taken-out-take-off-name', { name })}
        disabled={pending}
      />
      <div role="status" className="mt-2 empty:hidden">
        {counting ? (
          <Alert variant="warning" className="wrap-anywhere">
            {translate(paused ? 'taken-out-take-off-paused' : 'taken-out-take-off-pending', { name })}
          </Alert>
        ) : (
          withdrawn && <p className="wrap-anywhere">{translate('taken-out-take-off-withdrawn', { name, title: gathering.title })}</p>
        )}
      </div>
      <div role="alert" className="mt-2 empty:hidden">
        {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
      </div>
    </Section>
  )
}
