import { useId } from 'react'
import { deleteProject } from '@/api/generated/api'
import type { Project } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { WithdrawButtons } from '@/components/WithdrawButtons'
import { useSubmission } from '@/hooks/useSubmission'
import { useWithdrawPeriod } from '@/hooks/useWithdrawPeriod'
import { useTranslate } from '@/l10n/translate'

/** Deletes a project after a period in which the same button withdraws the deletion. Leaving the page within the period withdraws it too. The sentence of consequence names what goes with the project and the gatherings that stay. */
export function DeleteProject({
  project,
  locked,
  onCountdown,
  onDeleted,
}: {
  project: Project
  locked: boolean
  onCountdown: (running: boolean) => void
  onDeleted: () => Promise<void>
}) {
  const id = useId()
  const translate = useTranslate()
  const { pending, failed, submit } = useSubmission()
  const period = useWithdrawPeriod(remove, onCountdown)
  const { counting, paused, withdrawn, stop } = period
  const consequence = [
    translate('project-delete-removes'),
    project.gatheringCount > 0 ? translate('project-delete-consequence', { count: project.gatheringCount }) : '',
  ]
    .filter(Boolean)
    .join(' ')

  function remove() {
    return submit(async () => {
      const result = await deleteProject(project.id)
      if (result.status !== 204 && result.status !== 404) return false
      await onDeleted()
      return true
    }).finally(stop)
  }

  return (
    <Section aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="font-heading text-lg">
        {translate('project-delete')}
      </h2>
      <p className="mt-1">{consequence}</p>
      <WithdrawButtons period={period} label={translate('project-delete')} undoLabel={translate('member-delete-undo')} disabled={pending || (locked && !counting)} />
      <div role="status" className="mt-2 empty:hidden">
        {counting ? (
          <Alert variant="warning" className="wrap-anywhere">{translate(paused ? 'project-delete-paused' : 'project-delete-pending', { name: project.name })}</Alert>
        ) : (
          withdrawn && <p className="wrap-anywhere">{translate('member-delete-withdrawn', { name: project.name })}</p>
        )}
      </div>
      <div role="alert" className="mt-2 empty:hidden">
        {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
      </div>
    </Section>
  )
}
