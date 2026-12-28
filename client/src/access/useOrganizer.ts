import { hashKey, type Query } from '@tanstack/react-query'
import { currentSession, getCurrentSessionQueryKey, getCurrentSessionQueryOptions, useCurrentSession } from '@/api/generated/api'
import { dataOf, statusOf } from '@/lib/dataOf'

const sessionQuery = { query: { queryFn: loadSession, retry: false, staleTime: 60_000 } }

async function loadSession() {
  const session = await currentSession()
  dataOf(session)
  return session
}

export function sessionQueryOptions() {
  return getCurrentSessionQueryOptions(sessionQuery)
}

export function holdsValidSession(query: Query) {
  return query.queryHash === hashKey(getCurrentSessionQueryKey()) && statusOf(query.state.data) === 200
}

/** The signed-in organizer, `null` without a valid session and `undefined` before the first answer. */
export function useOrganizer() {
  const session = useCurrentSession(sessionQuery)
  if (!session.isFetched) return undefined
  return session.data?.status === 200 ? session.data.data : null
}
