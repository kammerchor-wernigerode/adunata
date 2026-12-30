import { useListInvitations, useListLineUpAt, useListMembers, useListSections } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import type { AreaQuery } from '@/lib/source'

export function useInvitationQueries(gatheringId: number, gathering: Gathering | undefined, deleted: boolean) {
  const inProject = gathering !== undefined && gathering.projectIds.length > 0
  const open = gathering !== undefined && !gathering.cancelled && !gathering.ended
  const invitations = useListInvitations(gatheringId, { query: { enabled: open && !deleted } })
  const members = useListMembers({ query: { enabled: open && !inProject } })
  const lineUpAt = useListLineUpAt(gatheringId, { query: { enabled: open && inProject && !deleted } })
  const sections = useListSections({ query: { enabled: open && inProject } })
  const needed: AreaQuery[] = inProject ? [invitations, lineUpAt, sections] : [invitations, members]
  return { invitations, members, lineUpAt, sections, needed: open ? needed : [] }
}
