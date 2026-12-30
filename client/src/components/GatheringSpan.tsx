import { useGatheringSpan } from '@/hooks/useGatheringTimes'
import type { MarkedDays } from '@/lib/dayOrTime'

export function GatheringSpan({ gathering, instanceTimeZone, className }: { gathering: MarkedDays; instanceTimeZone?: string; className?: string }) {
  return <span className={className}>{useGatheringSpan(gathering, 'at-start', instanceTimeZone)}</span>
}
