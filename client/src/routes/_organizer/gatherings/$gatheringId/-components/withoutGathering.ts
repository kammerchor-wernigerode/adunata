import type { GatheringList, ListedGathering } from '@/api/generated/model'
import { respanProjects } from '../../-components/respanProjects'

export function withoutGathering(list: GatheringList, id: number): GatheringList {
  const remains = ({ gathering }: ListedGathering) => gathering.id !== id
  const removed = [...list.upcoming, ...list.past].find((listed) => !remains(listed))
  return respanProjects({ ...list, upcoming: list.upcoming.filter(remains), past: list.past.filter(remains) }, removed?.gathering.projectIds ?? [])
}
