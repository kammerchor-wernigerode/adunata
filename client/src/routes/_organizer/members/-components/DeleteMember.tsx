import { deleteMember } from '@/api/generated/api'
import type { Member } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useSubmission } from '@/hooks/useSubmission'
import { useWithdrawPeriod } from '@/hooks/useWithdrawPeriod'
import { useTranslate } from '@/l10n/translate'
import { memberErrorMessage } from './memberErrorMessage'

/** Deletes a member after a period in which the same button withdraws the deletion. Leaving the page within the period withdraws it too. */
export function DeleteMember({
  member,
  locked,
  onCountdown,
  onDeleted,
  onRefused,
}: {
  member: Member
  locked: boolean
  onCountdown: (running: boolean) => void
  onDeleted: () => Promise<void>
  onRefused: (message: string) => void
}) {
  const translate = useTranslate()
  const name = `${member.firstName} ${member.lastName}`
  const { pending, failed, submit } = useSubmission()
  const { left, counting, withdrawn, toggle, stop } = useWithdrawPeriod(remove, onCountdown)

  function remove() {
    return submit(async () => {
      const result = await deleteMember(member.id)
      if (result.status === 204) {
        await onDeleted()
        return true
      }
      const [reason] = result.status === 422 ? result.data.errors : []
      onRefused(reason ? memberErrorMessage(translate, reason) : translate('error-unexpected'))
      return true
    }).finally(stop)
  }

  return (
    <Section aria-labelledby="delete-member-heading">
      <h2 id="delete-member-heading" className="font-heading text-lg">
        {translate('member-delete')}
      </h2>
      <p className="mt-2">{translate('member-delete-consequence', { name })}</p>
      <Button type="button" variant="outline" disabled={pending || (locked && !counting)} onClick={toggle} className="relative mt-3 h-auto min-h-11 max-w-full overflow-hidden py-2 whitespace-normal">
        {counting ? (
          <>
            {translate('member-delete-undo')} <span aria-hidden="true">({left})</span>
            <span aria-hidden="true" className="absolute bottom-0 left-0 h-0.75 w-full origin-left animate-drain bg-primary motion-reduce:animate-none forced-colors:hidden" />
          </>
        ) : (
          translate('member-delete')
        )}
      </Button>
      <div role="status" className="mt-2 empty:hidden">
        {counting ? (
          <Alert variant="warning">{translate('member-delete-pending', { name })}</Alert>
        ) : (
          withdrawn && <p>{translate('member-delete-withdrawn', { name })}</p>
        )}
      </div>
      <div role="alert" className="mt-2 empty:hidden">
        {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
      </div>
    </Section>
  )
}
