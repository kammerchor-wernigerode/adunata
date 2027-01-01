import { useEffect, useState } from 'react'
import { shortestSkeleton } from '@/hooks/useAreaState'
import { longestWait, timeOfPress } from '@/lib/pageClock'

type Phase = 'second' | 'late' | 'resting' | 'rested'

export function useLinkWait({ loading, completing }: { loading: boolean; completing: boolean }): { over: boolean; skeleton: boolean } {
  const [over, setOver] = useState(!loading)
  const [phase, setPhase] = useState<Phase>('second')
  const ends = !loading && (phase === 'second' ? !completing : phase !== 'resting')
  if (!over && ends) setOver(true)
  if (!over && loading && phase === 'late') setPhase('resting')

  useEffect(() => {
    if (over || phase !== 'second') return undefined
    const second = setTimeout(() => setPhase('late'), timeOfPress() + longestWait - Date.now())
    return () => clearTimeout(second)
  }, [over, phase])

  useEffect(() => {
    if (phase !== 'resting') return undefined
    const rest = setTimeout(() => setPhase('rested'), shortestSkeleton)
    return () => clearTimeout(rest)
  }, [phase])

  return { over, skeleton: phase === 'resting' || phase === 'rested' }
}
