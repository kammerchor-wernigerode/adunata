import { QueryClient, type DefaultOptions, type QueryFunction, type QueryFunctionContext, type QueryKey } from '@tanstack/react-query'
import { shownLongEnough } from '@/hooks/actionStore'

/** Data stays fresh briefly, so a page does not fetch again what its loader fetched a moment before. Saving invalidates what it changes. */
export function createQueryClient(queries: DefaultOptions['queries'] = {}) {
  return new QueryClient({ defaultOptions: { queries: { staleTime: 10_000, networkMode: 'online', persister: afterSign, ...queries } } })
}

async function afterSign<T, Key extends QueryKey>(load: QueryFunction<T, Key>, context: QueryFunctionContext<Key>): Promise<T> {
  const answer = Promise.resolve(load(context))
  await answer.then(shownLongEnough, shownLongEnough)
  return answer
}
