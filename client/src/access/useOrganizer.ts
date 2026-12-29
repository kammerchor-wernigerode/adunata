import { hashKey, type Query } from '@tanstack/react-query'
import { getCurrentSessionQueryKey, getCurrentSessionQueryOptions, useCurrentSession } from '@/api/generated/api'

const sessionQuery = { query: { staleTime: 60_000 } }

export function sessionQueryOptions() {
  return getCurrentSessionQueryOptions(sessionQuery)
}

export function holdsSession(query: Query) {
  return query.queryHash === hashKey(getCurrentSessionQueryKey())
}

/** The signed-in organizer, `null` without a valid session and `undefined` before the first answer. */
export function useOrganizer() {
  const session = useCurrentSession(sessionQuery)
  if (!session.isFetched) return undefined
  return session.data?.status === 200 ? session.data.data : null
}
