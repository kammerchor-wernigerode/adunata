import { useState } from 'react'
import { timeOfPress } from '@/lib/pageClock'
import { failedToLoad } from '@/lib/source'

type Loading = { status: string; data: unknown; errorUpdatedAt: number }

export function useFailedToLoad() {
  const [openedAt] = useState(timeOfPress)
  return (query: Loading) => failedToLoad(query) || (query.data === undefined && query.errorUpdatedAt > 0 && query.errorUpdatedAt >= openedAt)
}
