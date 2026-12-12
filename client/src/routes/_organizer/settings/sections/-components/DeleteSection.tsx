import { useId } from 'react'
import { deleteSection } from '@/api/generated/api'
import type { Section as EnsembleSection } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { WithdrawButtons } from '@/components/WithdrawButtons'
import { useSubmission } from '@/hooks/useSubmission'
import { useWithdrawPeriod } from '@/hooks/useWithdrawPeriod'
import { useTranslate } from '@/l10n/translate'

/** Deletes a section after a period in which the same button withdraws the deletion. Leaving the page within the period withdraws it too. */
export function DeleteSection({
  section,
  locked,
  onCountdown,
  onDeleted,
}: {
  section: EnsembleSection
  locked: boolean
  onCountdown: (running: boolean) => void
  onDeleted: () => Promise<void>
}) {
  const id = useId()
  const translate = useTranslate()
  const { pending, failed, submit } = useSubmission()
  const period = useWithdrawPeriod(remove, onCountdown)
  const { counting, withdrawn, stop } = period

  function remove() {
    return submit(async () => {
      const result = await deleteSection(section.id)
      if (result.status !== 204 && result.status !== 404) return false
      await onDeleted()
      return true
    }).finally(stop)
  }

  return (
    <Section aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="font-heading text-lg">
        {translate('section-delete')}
      </h2>
      <WithdrawButtons period={period} label={translate('section-delete')} undoLabel={translate('member-delete-undo')} disabled={pending || (locked && !counting)} />
      <div role="status" className="mt-2 empty:hidden">
        {counting ? (
          <Alert variant="warning">{translate('section-delete-pending', { name: section.name })}</Alert>
        ) : (
          withdrawn && <p>{translate('member-delete-withdrawn', { name: section.name })}</p>
        )}
      </div>
      <div role="alert" className="mt-2 empty:hidden">
        {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
      </div>
    </Section>
  )
}
