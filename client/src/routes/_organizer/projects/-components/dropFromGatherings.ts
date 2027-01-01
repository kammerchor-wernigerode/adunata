import type { QueryClient } from '@tanstack/react-query'
import { getListGatheringsQueryKey, type listGatheringsResponse } from '@/api/generated/api'
import type { GatheringList, ListedGathering } from '@/api/generated/model'
import { changeCached } from '@/lib/changeCached'

export async function dropFromGatherings(queryClient: QueryClient, projectId: number) {
  const queryKey = getListGatheringsQueryKey()
  await queryClient.cancelQueries({ queryKey })
  changeCached<listGatheringsResponse>(queryClient, queryKey, (cached) => (cached.status === 200 ? { ...cached, data: withoutProject(cached.data, projectId) } : cached))
}

function withoutProject({ upcoming, past, projects }: GatheringList, projectId: number): GatheringList {
  const leave = ({ gathering, counts }: ListedGathering): ListedGathering => ({
    gathering: {
      ...gathering,
      projectIds: gathering.projectIds.filter((id) => id !== projectId),
      projects: gathering.projects.filter(({ id }) => id !== projectId),
    },
    counts,
  })
  return { upcoming: upcoming.map(leave), past: past.map(leave), projects: projects.filter(({ id }) => id !== projectId) }
}
