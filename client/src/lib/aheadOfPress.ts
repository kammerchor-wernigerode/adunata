import { hashKey, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { RequestError } from '@/api/requestError'
import { clientSharingCache } from '@/lib/clientSharingCache'
import { failedToLoad, statusOf } from '@/lib/source'

type Asked = { queryKey: QueryKey; queryFn?: unknown }

let presses = 0

export function countPress() {
  presses += 1
}

export function aheadOfPress(shared: QueryClient): QueryClient {
  const pressesBefore = presses
  const queryCache = shared.getQueryCache()
  const client = clientSharingCache(shared)
  const query = client.query.bind(client)
  const fetchQuery = client.fetchQuery.bind(client)

  async function keepingShownData<Options extends Asked, T>(options: Options, load: (quiet: Options) => Promise<T>): Promise<T> {
    const queryHash = hashKey(options.queryKey)
    let shown = queryCache.get(queryHash)?.state
    const wasIdle = shown === undefined || shown.fetchStatus === 'idle'
    let fetches = 0
    let finished = false
    let outdated = false
    const startedHere = () => wasIdle && fetches === 1
    const beforePress = () => !finished && startedHere() && presses === pressesBefore

    const unsubscribe = queryCache.subscribe((event) => {
      if (event.type !== 'updated' || event.query.queryHash !== queryHash) return
      const { action, query: asked } = event
      if (action.type === 'fetch') {
        fetches += 1
        if (startedHere() && asked.state.isInvalidated) asked.setState({ isInvalidated: false, dataUpdatedAt: 0 })
      }
      if (action.type === 'success' && action.manual) shown = asked.state
      if (action.type === 'success' && !action.manual && outdated && startedHere()) asked.setState({ isInvalidated: true })
      if (action.type === 'invalidate' && startedHere()) {
        outdated = true
        if (!beforePress()) return
        void asked.cancel({ revert: true })
        asked.setState({ isInvalidated: true })
      }
    })
    try {
      return await load(withoutSignIn(options, beforePress))
    } finally {
      const asked = queryCache.get(queryHash)
      if (asked && beforePress() && shown?.data !== undefined && failedToLoad(asked.state)) asked.setState({ ...shown, fetchStatus: 'idle', isInvalidated: true })
      finished = true
      unsubscribe()
    }
  }

  client.query = (options) => keepingShownData(options, query)
  client.fetchQuery = (options) => keepingShownData(options, fetchQuery)
  return client
}

function withoutSignIn<Options extends Asked>(options: Options, beforePress: () => boolean): Options {
  const { queryFn } = options
  if (!isRequest(queryFn)) return options
  return Object.assign({}, options, {
    queryFn: async (context: unknown) => {
      const answer: unknown = await queryFn(context)
      if (statusOf(answer) === 401 && beforePress()) throw new RequestError('The session ended before the press')
      return answer
    },
  })
}

function isRequest(queryFn: unknown): queryFn is (context: unknown) => Promise<unknown> {
  return typeof queryFn === 'function'
}
