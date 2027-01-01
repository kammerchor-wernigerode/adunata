import { useState } from 'react'
import { useListGatherings } from '@/api/generated/api'
import { useTranslate } from '@/l10n/translate'
import { availableData } from '@/lib/source'
import { NeighbourLink } from './NeighbourLink'
import { type Neighbours, neighboursOf } from './neighbours'

export function NeighbourLinks({ gatheringId, deleted }: { gatheringId: number; deleted: boolean }) {
  const translate = useTranslate()
  const gatherings = useListGatherings()
  const current = availableData(gatherings)
  const [beforeDeletion, setBeforeDeletion] = useState(current)
  if (!deleted && current !== beforeDeletion) setBeforeDeletion(current)
  const list = deleted ? beforeDeletion : current
  const { previous, next }: Neighbours = list ? neighboursOf(list, gatheringId) : {}
  return (
    <nav data-part="neighbours" aria-label={translate('gathering-neighbours')} className="grid grid-cols-2 gap-4">
      <NeighbourLink direction="previous" target={previous} />
      <NeighbourLink direction="next" target={next} />
    </nav>
  )
}
