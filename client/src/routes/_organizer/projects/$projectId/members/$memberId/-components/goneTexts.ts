import type { Outcome } from '@/hooks/useSubmission'
import type { Message } from '@/l10n/translate'

export const projectGone: Message = { id: 'error-project-gone' }

export function memberGone(name: string): Message {
  return { id: 'error-project-member-gone', args: { name } }
}

export function namesGone(outcome: Outcome): boolean {
  return outcome !== true && [projectGone.id, memberGone('').id].includes(outcome.id)
}
