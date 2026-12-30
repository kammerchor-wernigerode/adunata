import { useState } from 'react'
import { timeOfPress } from '@/lib/pageClock'
import { failedToLoad, statusOf } from '@/lib/source'

type Loading = { status: string; data: unknown; errorUpdatedAt: number }

export function useFailedToLoad() {
  const [openedAt] = useState(timeOfPress)
  return (query: Loading) => statusOf(query.data) !== 200 && (failedToLoad(query) || (query.data === undefined && query.errorUpdatedAt > 0 && query.errorUpdatedAt >= openedAt))
}
