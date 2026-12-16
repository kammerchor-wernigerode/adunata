import { useId, useState } from 'react'
import { deleteSection, useListMembers } from '@/api/generated/api'
import type { Section as EnsembleSection } from '@/api/generated/model'
import { LoadFailed } from '@/components/LoadFailed'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { WithdrawButtons } from '@/components/WithdrawButtons'
import { useSubmission } from '@/hooks/useSubmission'
import { useWithdrawPeriod } from '@/hooks/useWithdrawPeriod'
import { useTranslate } from '@/l10n/translate'
import { dataOf, failedToLoad } from '@/lib/dataOf'
import { countMembers } from '@/lib/sectionFilter'

/** Names the members of a section and deletes it, warning that unsaved changes of its members are lost, after a period in which the same button withdraws the deletion. Leaving the page within the period withdraws it too. The number of members stays as it was when the period started, and after a successful deletion it stays for good. */
export function DeleteSection({
  section,
  locked,
  unsaved,
  onCountdown,
  onDeleted,
}: {
  section: EnsembleSection
  locked: boolean
  unsaved: boolean
  onCountdown: (running: boolean) => void
  onDeleted: (count: number) => Promise<void>
}) {
  const id = useId()
  const translate = useTranslate()
  const { pending, failed, submit } = useSubmission()
  const members = useListMembers()
  const failedMembers = failedToLoad(members)
  const memberList = failedMembers ? undefined : dataOf(members.data)
  const liveCount = memberList && countMembers(memberList, `${section.id}`)
  const [countAtStart, setCountAtStart] = useState<number>()
  const [deletedCount, setDeletedCount] = useState<number>()
  const frozenCount = deletedCount ?? countAtStart
  const count = frozenCount ?? liveCount
  const period = useWithdrawPeriod(remove, (running) => {
    setCountAtStart(running ? liveCount : undefined)
    onCountdown(running)
  })
  const { counting, paused, withdrawn, stop } = period

  function remove() {
    return submit(async () => {
      if (count === undefined) return false
      const result = await deleteSection(section.id)
      if (result.status !== 204 && result.status !== 404) return false
      setDeletedCount(count)
      await onDeleted(count)
      return true
    }).finally(stop)
  }

  return (
    <Section aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="font-heading text-lg">
        {translate('section-delete')}
      </h2>
      {failedMembers && frozenCount === undefined ? (
        <div className="mt-2">
          <LoadFailed retry={members.refetch} />
        </div>
      ) : (
        count !== undefined && <p className="mt-2 wrap-anywhere">{translate('section-delete-consequence', { name: section.name, count })}</p>
      )}
      <WithdrawButtons
        period={period}
        label={translate('section-delete')}
        undoLabel={translate('member-delete-undo')}
        disabled={pending || deletedCount !== undefined || (!counting && (locked || count === undefined))}
      />
      <div role="status" className="mt-2 empty:hidden">
        {counting ? (
          <Alert variant="warning" className="wrap-anywhere">
            {translate(paused ? 'section-delete-paused' : 'section-delete-pending', { name: section.name })}
            {unsaved && ` ${translate('section-delete-unsaved')}`}
          </Alert>
        ) : (
          withdrawn && <p className="wrap-anywhere">{translate('member-delete-withdrawn', { name: section.name })}</p>
        )}
      </div>
      <div role="alert" className="mt-2 empty:hidden">
        {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
      </div>
    </Section>
  )
}
