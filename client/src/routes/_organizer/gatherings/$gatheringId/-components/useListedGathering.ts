import { useListGatherings } from '@/api/generated/api'
import type { ListedGathering } from '@/api/generated/model'
import { availableData } from '@/lib/source'

export function useListedGathering(id: number): ListedGathering | undefined {
  const gatherings = useListGatherings()
  const list = availableData(gatherings)
  return list && [...list.upcoming, ...list.past].find(({ gathering }) => gathering.id === id)
}
