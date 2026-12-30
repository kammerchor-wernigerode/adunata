import { useId } from 'react'
import { deleteProject } from '@/api/generated/api'
import type { Project } from '@/api/generated/model'
import { DestructiveQuestion } from '@/components/DestructiveQuestion'
import { Section } from '@/components/Section'
import { shownLongEnough } from '@/hooks/actionStore'
import { useTranslate } from '@/l10n/translate'
import { messageOfAnswer } from '@/lib/refusal'

type DeleteProjectProps = {
  project: Project
  locked: boolean
  onDeleted: () => Promise<void>
  onQuestionChange?: (open: boolean) => void
}

export function DeleteProject({ project, locked, onDeleted, onQuestionChange }: DeleteProjectProps) {
  const id = useId()
  const translate = useTranslate()
  const consequence = [
    translate('project-delete-removes'),
    project.gatheringCount > 0 ? translate('project-delete-consequence', { count: project.gatheringCount }) : '',
  ]
    .filter(Boolean)
    .join(' ')

  async function remove() {
    const result = await deleteProject(project.id)
    if (result.status !== 204 && result.status !== 404) return messageOfAnswer(result)
    await shownLongEnough()
    await onDeleted()
    return true
  }

  return (
    <Section aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="font-heading text-lg">
        {translate('project-delete')}
      </h2>
      <p className="mt-1 mb-3 max-w-reading">{consequence}</p>
      <DestructiveQuestion
        label={translate('project-delete')}
        title={translate('project-delete-title', { name: project.name })}
        description={consequence}
        disabled={locked}
        runningText="running-delete"
        onConfirm={remove}
        onOpenChange={onQuestionChange}
      />
    </Section>
  )
}
