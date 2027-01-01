import type { QueryClient } from '@tanstack/react-query'
import { getListGatheringsQueryKey, type listGatheringsResponse } from '@/api/generated/api'
import type { Gathering, GatheringList, ListedGathering, ListedProject } from '@/api/generated/model'
import { changeCached } from '@/lib/changeCached'
import { respanProjects } from './respanProjects'

export function changeListedGathering(queryClient: QueryClient, saved: Gathering) {
  changeCached<listGatheringsResponse>(queryClient, getListGatheringsQueryKey(), (cached) =>
    cached.status === 200 ? { ...cached, data: withSaved(cached.data, saved) } : cached,
  )
}

export function withSaved(list: GatheringList, saved: Gathering): GatheringList {
  const before = [...list.upcoming, ...list.past].find(({ gathering }) => gathering.id === saved.id)
  if (!before) return list
  const replace = (listed: ListedGathering) => (listed === before ? { ...listed, gathering: saved } : listed)
  return respanProjects(
    { upcoming: list.upcoming.map(replace), past: list.past.map(replace), projects: [...list.projects, ...projectsMissingIn(list.projects, saved)] },
    [...before.gathering.projectIds, ...saved.projectIds],
  )
}

function projectsMissingIn(projects: ListedProject[], saved: Gathering): ListedProject[] {
  return saved.projects
    .filter(({ id }) => !projects.some((project) => project.id === id))
    .map(({ id, name }) => ({ id, name, firstDay: null, lastDay: null, gatheringCount: 0, past: false, activeLineUpCount: 0 }))
}
