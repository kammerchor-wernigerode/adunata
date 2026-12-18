import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { changeLineUp } from '@/api/generated/api'
import type { LineUpEntry } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { WithdrawButtons } from '@/components/WithdrawButtons'
import { useSubmission } from '@/hooks/useSubmission'
import { useWithdrawPeriod } from '@/hooks/useWithdrawPeriod'
import { joinPlaces } from '@/l10n/places'
import { useLocale, useTranslate } from '@/l10n/translate'

/** The section "Line-up" of the page of one member in a project: what taking the member out changes, including the end of an active link to the project, and the button that does it after a period in which the same button withdraws it. Leaving the page within the period withdraws it too. */
export function RemoveFromLineUp({ projectId, entry }: { projectId: number; entry: LineUpEntry }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const name = `${entry.firstName} ${entry.lastName}`
  const { pending, failed, submit, reset } = useSubmission()
  const period = useWithdrawPeriod(remove, (running) => {
    if (running) reset()
  })
  const { counting, paused, withdrawn, stop } = period
  const standing = entry.gatherings.filter((gathering) => !gathering.ended && !gathering.cancelled && !gathering.takenOut)
  const lapsing = standing.filter((gathering) => gathering.keptBy.length === 0 && (gathering.status === 'accepted' || gathering.status === 'tentative')).length
  const kept = standing.filter((gathering) => gathering.keptBy.length > 0)
  const consequence = [
    translate('line-up-member-consequence', { name }),
    ...(lapsing > 0 ? [translate('line-up-member-lapse', { count: lapsing })] : []),
    ...(entry.link?.state === 'active' ? [translate('line-up-member-link')] : []),
    ...kept.map((gathering) => translate('line-up-member-stays', { name, title: gathering.title, others: joinPlaces(gathering.keptBy, locale) })),
  ].join(' ')

  function remove() {
    return submit(async () => {
      const result = await changeLineUp(projectId, { removedMemberIds: [entry.memberId] })
      if (result.status === 404) {
        await navigate({ to: '/gatherings' })
        return true
      }
      if (result.status !== 201) return false
      await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])), refetchType: 'none' })
      await navigate({ to: '/projects/$projectId', params: { projectId: String(projectId) }, state: { lineUpRemoved: name } })
      return true
    }).finally(stop)
  }

  return (
    <Section aria-labelledby="member-line-up-heading">
      <h2 id="member-line-up-heading">{translate('line-up-member-section')}</h2>
      <p className="mt-2 max-w-reading wrap-anywhere">{consequence}</p>
      <WithdrawButtons period={period} label={translate('line-up-member-remove')} undoLabel={translate('line-up-member-remove-undo')} disabled={pending} />
      <div role="status" className="mt-2 max-w-reading empty:hidden">
        {counting ? (
          <Alert variant="warning" className="wrap-anywhere">
            {translate(paused ? 'line-up-member-remove-paused' : 'line-up-member-remove-pending', { name })}
          </Alert>
        ) : (
          withdrawn && <p className="wrap-anywhere">{translate('line-up-member-remove-withdrawn', { name })}</p>
        )}
      </div>
      <div role="alert" className="mt-2 max-w-reading empty:hidden">
        {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
      </div>
    </Section>
  )
}
