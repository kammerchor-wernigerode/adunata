import { useGatheringSpan } from '@/hooks/useGatheringTimes'
import type { StartAndEnd } from '@/lib/dayOrTime'

export function GatheringSpan({ gathering, instanceTimeZone, className }: { gathering: StartAndEnd; instanceTimeZone?: string; className?: string }) {
  return <span className={className}>{useGatheringSpan(gathering, instanceTimeZone)}</span>
}
