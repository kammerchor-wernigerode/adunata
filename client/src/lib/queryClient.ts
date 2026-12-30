import { type Query, QueryClient, type QueryFunction, type QueryFunctionContext, type QueryKey } from '@tanstack/react-query'
import { getLegalLinksQueryKey } from '@/api/generated/api'
import { shownLongEnough } from '@/hooks/actionStore'
import { failedBeforePress } from '@/lib/pageClock'

/** Data stays fresh briefly, so a page does not fetch again what its loader fetched a moment before. Saving invalidates what it changes. Apart from the legal links, whose failure shows nowhere, a failed query stays failed until the next page or a person asks again, so a page never waits for attempts that nobody sees. A device without a connection asks as well and fails at once instead of waiting for the connection. */
export function createQueryClient() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 10_000, retry: false, retryOnMount: failedBeforePress, refetchOnMount: mayReloadOnMount, networkMode: 'always', refetchOnReconnect: true, persister: afterSign } },
  })
  queryClient.setQueryDefaults(getLegalLinksQueryKey(), { retry: 3 })
  return queryClient
}

function mayReloadOnMount({ state }: Pick<Query, 'state'>) {
  return state.status !== 'error' || failedBeforePress({ state })
}

async function afterSign<T, Key extends QueryKey>(load: QueryFunction<T, Key>, context: QueryFunctionContext<Key>): Promise<T> {
  const answer = Promise.resolve(load(context))
  await answer.then(shownLongEnough, shownLongEnough)
  return answer
}
