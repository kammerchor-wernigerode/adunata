import { useListGatherings } from '@/api/generated/api'
import { useTranslate } from '@/l10n/translate'
import { availableData } from '@/lib/source'
import { NeighbourLink } from './NeighbourLink'
import { type Neighbours, neighboursOf } from './neighbours'

export function NeighbourLinks({ gatheringId }: { gatheringId: number }) {
  const translate = useTranslate()
  const gatherings = useListGatherings()
  const list = availableData(gatherings)
  const { previous, next }: Neighbours = list ? neighboursOf(list, gatheringId) : {}
  return (
    <nav aria-label={translate('gathering-neighbours')} className="grid grid-cols-2 gap-4">
      <NeighbourLink direction="previous" target={previous} />
      <NeighbourLink direction="next" target={next} />
    </nav>
  )
}
