import { useId } from 'react'
import { deleteProject, useListLineUp } from '@/api/generated/api'
import type { Project } from '@/api/generated/model'
import { LoadFailed } from '@/components/LoadFailed'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useSubmission } from '@/hooks/useSubmission'
import { useWithdrawPeriod } from '@/hooks/useWithdrawPeriod'
import { useTranslate } from '@/l10n/translate'
import { failedToLoad, statusOf } from '@/lib/dataOf'

/** Deletes a project after a period in which the same button withdraws the deletion. Leaving the page within the period withdraws it too. A line-up that fails to load shows its error with a retry, so that the sentence of consequence never leaves it out unnoticed. A line-up gone with its project shows nothing, because the page leaves for the gathering list. */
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
  const { left, counting, withdrawn, toggle, stop } = useWithdrawPeriod(remove, onCountdown)
  const lineUp = useListLineUp(project.id)
  const lineUpFailed = failedToLoad(lineUp) && statusOf(lineUp.data) !== 404
  const consequence = [
    lineUp.data?.status === 200 && lineUp.data.data.length > 0 ? translate('line-up-delete-consequence') : '',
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
      {consequence && <p className="mt-1">{consequence}</p>}
      {lineUpFailed && (
        <div className="mt-2">
          <LoadFailed retry={lineUp.refetch} />
        </div>
      )}
      <Button type="button" variant="outline" disabled={pending || (locked && !counting)} onClick={toggle} className="relative mt-3 h-auto min-h-11 max-w-full overflow-hidden py-2 whitespace-normal">
        {counting ? (
          <>
            {translate('member-delete-undo')} <span aria-hidden="true">({left})</span>
            <span aria-hidden="true" className="absolute bottom-0 left-0 h-0.75 w-full origin-left animate-drain bg-primary motion-reduce:animate-none forced-colors:hidden" />
          </>
        ) : (
          translate('project-delete')
        )}
      </Button>
      <div role="status" className="mt-2 empty:hidden">
        {counting ? (
          <Alert variant="warning">{translate('project-delete-pending', { name: project.name })}</Alert>
        ) : (
          withdrawn && <p>{translate('member-delete-withdrawn', { name: project.name })}</p>
        )}
      </div>
      <div role="alert" className="mt-2 empty:hidden">
        {failed && <Alert variant="error">{translate('error-unexpected')}</Alert>}
      </div>
    </Section>
  )
}
