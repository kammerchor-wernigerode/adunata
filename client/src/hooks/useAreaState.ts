import { useEffect, useState } from 'react'
import { usePageHadSkeleton } from '@/hooks/loadingAnnouncement'
import type { Source } from '@/lib/source'

export const shortestSkeleton = 500

type Phase = 'content' | 'resting' | 'rested'

export function useAreaState(source: Source<unknown>['state'], followsPageSkeleton = false): 'skeleton' | 'failed' | 'loaded' {
  const pageHadSkeleton = usePageHadSkeleton()
  const [failed, setFailed] = useState(source === 'failed')
  const [phase, setPhase] = useState<Phase>(() => {
    if (source !== 'loading') return 'content'
    return followsPageSkeleton && pageHadSkeleton ? 'rested' : 'resting'
  })
  const waits = source === 'loading' && !failed
  if (source === 'failed' && !failed) setFailed(true)
  if (source === 'loaded' && failed) setFailed(false)
  if (waits && phase === 'content') setPhase('resting')
  if (!waits && phase === 'rested') setPhase('content')

  useEffect(() => {
    if (phase !== 'resting') return undefined
    const rest = setTimeout(() => setPhase('rested'), shortestSkeleton)
    return () => clearTimeout(rest)
  }, [phase])

  if (waits || phase === 'resting') return 'skeleton'
  return source === 'loaded' ? 'loaded' : 'failed'
}
