import { getProject } from '@/api/generated/api'
import type { Outcome } from '@/hooks/useSubmission'
import type { Message } from '@/l10n/translate'
import type { RecordAbove } from '@/lib/refusal'

export const projectGone: Message = { id: 'error-project-gone' }

export function memberGone(name: string): Message {
  return { id: 'error-project-member-gone', args: { name } }
}

export function projectAbove(projectId: number): RecordAbove {
  return { read: () => getProject(projectId), gone: projectGone }
}

export function namesGone(outcome: Outcome): boolean {
  return outcome !== true && [projectGone.id, memberGone('').id].includes(outcome.id)
}
