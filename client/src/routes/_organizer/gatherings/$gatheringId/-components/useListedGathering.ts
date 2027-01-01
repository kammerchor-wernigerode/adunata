import { useListGatherings } from '@/api/generated/api'
import type { ListedGathering } from '@/api/generated/model'
import { availableData } from '@/lib/source'

export function useListedGathering(id: number, { onlyCached = false } = {}): ListedGathering | undefined {
  const gatherings = useListGatherings({ query: { enabled: !onlyCached } })
  const list = availableData(gatherings)
  return list && [...list.upcoming, ...list.past].find(({ gathering }) => gathering.id === id)
}
