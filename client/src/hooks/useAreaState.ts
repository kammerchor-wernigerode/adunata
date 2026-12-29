import { useEffect, useState } from 'react'
import { usePageHadSkeleton } from '@/hooks/loadingAnnouncement'
import type { Source } from '@/lib/source'

const shortestSkeleton = 500

export function useAreaState(source: Source<unknown>['state'], followsPageSkeleton = false): 'skeleton' | 'failed' | 'loaded' {
  const pageHadSkeleton = usePageHadSkeleton()
  const [failed, setFailed] = useState(source === 'failed')
  const [rested, setRested] = useState(source !== 'loading' || (followsPageSkeleton && pageHadSkeleton))
  if (source === 'failed' && !failed) setFailed(true)
  if (source === 'loaded' && failed) setFailed(false)

  useEffect(() => {
    if (rested) return undefined
    const rest = setTimeout(() => setRested(true), shortestSkeleton)
    return () => clearTimeout(rest)
  }, [rested])

  if (!rested) return 'skeleton'
  if (source === 'loaded') return 'loaded'
  return failed ? 'failed' : 'skeleton'
}
