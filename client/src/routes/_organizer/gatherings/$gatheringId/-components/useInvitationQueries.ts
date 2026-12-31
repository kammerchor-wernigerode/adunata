import { useListLineUpAt, useListSections, useOverview } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import type { AreaQuery } from '@/lib/source'

export function useInvitationQueries(gatheringId: number, gathering: Gathering | undefined, deleted: boolean) {
  const inProject = gathering !== undefined && gathering.projectIds.length > 0
  const open = gathering !== undefined && !gathering.cancelled && !gathering.ended
  const overview = useOverview(gatheringId, { query: { enabled: !deleted } })
  const lineUpAt = useListLineUpAt(gatheringId, { query: { enabled: open && inProject && !deleted } })
  const sections = useListSections({ query: { enabled: open && inProject } })
  const besidesOverview: AreaQuery[] = open && inProject ? [lineUpAt, sections] : []
  return { overview, lineUpAt, sections, besidesOverview }
}
