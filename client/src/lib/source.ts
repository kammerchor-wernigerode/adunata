export function statusOf(data: unknown): number | undefined {
  if (typeof data !== 'object' || data === null || !('status' in data) || typeof data.status !== 'number') return undefined
  return data.status
}

type Answer = { status: number; data: unknown }
type Loaded<R extends Answer> = Extract<R, { status: 200 }>['data']

export type Source<T> = { state: 'loading' } | { state: 'failed'; error: unknown } | { state: 'loaded'; data: T; outOfDate: boolean }

export function sourceOf<R extends Answer>({ data, error }: { data: R | undefined; error: unknown }): Source<Loaded<R>> {
  if (data?.status === 200) return { state: 'loaded', data: data.data, outOfDate: error !== null }
  if (data?.status === 401) return { state: 'loading' }
  if (data) return { state: 'failed', error: unexpectedStatus(data.status) }
  return error ? { state: 'failed', error } : { state: 'loading' }
}

type Reload = { status: string; data: unknown }

export type AreaQuery = { data: Answer | undefined; error: unknown; refetch: (options?: { cancelRefetch?: boolean }) => Promise<Reload> }

export function stateOfAll(queries: AreaQuery[]): Source<unknown>['state'] {
  const states = new Set(queries.map((query) => sourceOf(query).state))
  if (states.has('failed')) return 'failed'
  return states.has('loading') ? 'loading' : 'loaded'
}

export function outOfDate(queries: AreaQuery[]): AreaQuery[] {
  return queries.filter((query) => {
    const source = sourceOf(query)
    return source.state === 'loaded' && source.outOfDate
  })
}

export function queriesAbovePage(page: AreaQuery[], areas: AreaQuery[][]): AreaQuery[] {
  const oldAreas = areas.filter(isAreaOutOfDate)
  return outOfDate(page).length > 0 || oldAreas.length > 1 ? [...page, ...oldAreas.flat()] : []
}

export function isAreaOutOfDate(queries: AreaQuery[]): boolean {
  return stateOfAll(queries) === 'loaded' && outOfDate(queries).length > 0
}

export function loadAgain(queries: AreaQuery[]): Promise<Reload[]> {
  const old = outOfDate(queries)
  return Promise.all(queries.filter((query) => sourceOf(query).state !== 'loaded' || old.includes(query)).map((query) => query.refetch({ cancelRefetch: false })))
}

export function loadedData<R extends Answer>(query: { data: R | undefined; error: unknown }): Loaded<R> | undefined {
  const source = sourceOf(query)
  if (source.state === 'failed') throw source.error
  return source.state === 'loaded' ? source.data : undefined
}

export function isGone(query: { data: unknown }): boolean {
  return statusOf(query.data) === 404
}

export function dataUnlessGone<R extends Answer>(query: { data: R | undefined; error: unknown }): Loaded<R> | undefined {
  return isGone(query) ? undefined : loadedData(query)
}

export function availableData<R extends Answer>(query: { data: R | undefined; error: unknown }): Loaded<R> | undefined {
  const source = sourceOf(query)
  return source.state === 'loaded' ? source.data : undefined
}

export function answeredData<R extends Answer>(answer: R): Loaded<R> | undefined {
  if (answer.status === 401) return undefined
  if (answer.status !== 200) throw unexpectedStatus(answer.status)
  return answer.data
}

function unexpectedStatus(status: number): Error {
  return new Error(`The API answered with status ${status}`)
}

export function hasFailed(state: { status: string; data: unknown }): boolean {
  return state.status === 'error' || (statusOf(state.data) ?? 0) >= 400
}

export function failedToLoad(state: { status: string; data: unknown }): boolean {
  return hasFailed(state) && statusOf(state.data) !== 401
}
