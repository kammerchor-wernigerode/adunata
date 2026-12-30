import type { Gathering, GatheringList } from '@/api/generated/model'
import { byFirstDay } from '../../-components/projectGroups'

export type Neighbours = { previous?: Gathering; next?: Gathering }

export function neighboursOf({ upcoming, past }: GatheringList, id: number): Neighbours {
  const listed = [...upcoming, ...past].toSorted(byFirstDay)
  const index = listed.findIndex(({ gathering }) => gathering.id === id)
  if (index === -1) return {}
  return { previous: listed[index - 1]?.gathering, next: listed[index + 1]?.gathering }
}
