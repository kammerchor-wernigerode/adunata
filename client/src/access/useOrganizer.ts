import { hashKey, type Query, type QueryFunctionContext } from '@tanstack/react-query'
import { currentSession, getCurrentSessionQueryKey, getCurrentSessionQueryOptions, useCurrentSession } from '@/api/generated/api'
import { answeredData } from '@/lib/source'

async function askSession({ signal }: QueryFunctionContext) {
  const answer = await currentSession({ signal })
  answeredData(answer)
  return answer
}

const sessionQuery = { query: { staleTime: 60_000, queryFn: askSession } }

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
