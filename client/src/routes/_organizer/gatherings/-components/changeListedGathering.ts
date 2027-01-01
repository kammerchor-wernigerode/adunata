import type { QueryClient } from '@tanstack/react-query'
import { getListGatheringsQueryKey, type listGatheringsResponse } from '@/api/generated/api'
import type { Gathering, GatheringList, ListedGathering, ListedProject } from '@/api/generated/model'
import { changeCached } from '@/lib/changeCached'
import { dayOf } from '@/lib/dayOrTime'

export function changeListedGathering(queryClient: QueryClient, saved: Gathering) {
  changeCached<listGatheringsResponse>(queryClient, getListGatheringsQueryKey(), (cached) =>
    cached.status === 200 ? { ...cached, data: withSaved(cached.data, saved) } : cached,
  )
}

function withSaved({ upcoming, past, projects }: GatheringList, saved: Gathering): GatheringList {
  const replace = (listed: ListedGathering) => (listed.gathering.id === saved.id ? { ...listed, gathering: saved } : listed)
  return { upcoming: upcoming.map(replace), past: past.map(replace), projects: [...projects, ...projectsMissingIn(projects, saved)] }
}

function projectsMissingIn(projects: ListedProject[], { projects: joined, start, end, ended }: Gathering): ListedProject[] {
  return joined
    .filter(({ id }) => !projects.some((project) => project.id === id))
    .map(({ id, name }) => ({ id, name, firstDay: dayOf(start), lastDay: dayOf(end), gatheringCount: 1, past: ended, activeLineUpCount: 0 }))
}
