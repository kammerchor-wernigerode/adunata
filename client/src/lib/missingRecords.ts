import type { QueryClient } from '@tanstack/react-query'
import { notFound, type NotFoundError } from '@tanstack/react-router'
import type { Message } from '@/l10n/translate'

export const missingRecords = {
  gathering: { sentence: 'not-found-gathering', gone: 'error-gathering-gone', link: 'nav-to-gatherings', to: '/gatherings' },
  project: { sentence: 'not-found-project', gone: 'error-project-gone', link: 'nav-to-gatherings', to: '/gatherings' },
  member: { sentence: 'not-found-member', gone: 'error-member-gone', link: 'nav-to-members', to: '/members' },
  section: { sentence: 'not-found-section', gone: 'error-section-deleted', link: 'nav-to-sections', to: '/settings/sections' },
  invitation: { sentence: 'not-found-invitation', gone: 'error-invitation-gone', link: 'nav-to-gathering', to: '/gatherings/$gatheringId' },
  projectMember: { sentence: 'not-found-project-member', gone: 'error-project-member-gone', link: 'nav-to-project', to: '/projects/$projectId' },
} as const

export type RecordKind = keyof typeof missingRecords

export type RecordLoad<Params, Context> = { context: Context & { stays: boolean }; params: Params; route: { id: NotFoundError['routeId'] } }

export function isRecordKind(kind: unknown): kind is RecordKind {
  return typeof kind === 'string' && kind in missingRecords
}

export function reportMissing(record: RecordKind, { context, route }: Pick<RecordLoad<unknown, unknown>, 'context' | 'route'>): void {
  if (!context.stays) throw notFound({ routeId: route.id, data: record })
}

export function missingRecordOf(message: Message): RecordKind | undefined {
  return Object.keys(missingRecords).filter(isRecordKind).find((record) => missingRecords[record].gone === message.id)
}

export function markRecordsStale(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(gatherings|projects|members|sections)(\/|$)/.test(String(queryKey[0])), refetchType: 'none' })
}
