import { useGatheringTimes } from '@/hooks/useGatheringTimes'
import { hasTimes, type StartAndEnd } from '@/lib/dayOrTime'
import { cn } from '@/lib/utils'

export function GatheringTimes({ gathering, instanceTimeZone, className }: { gathering: StartAndEnd; instanceTimeZone?: string; className?: string }) {
  const times = useGatheringTimes(gathering, 'compact', instanceTimeZone)
  return hasTimes(gathering) ? <p className={cn('min-h-lh wrap-anywhere', className)}>{times}</p> : null
}
