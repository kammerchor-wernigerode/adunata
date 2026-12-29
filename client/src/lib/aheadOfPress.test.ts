import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { beforeEach, describe, expect, it } from 'vitest'
import { aheadOfPress } from './aheadOfPress'
import { countingUses, countUse } from './pressUses'

const path = '/members'
const queryKey = ['/api/members']
const loaded = { status: 200, data: 'members' }
const fails = () => Promise.reject(new Error('no answer'))
const failsAfterPress = () => {
  countUse(path)
  return fails()
}
const endsAfterPress = async () => {
  countUse(path)
  return { status: 401 }
}

let queryClient: QueryClient

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

describe('request ahead of a press', () => {
  it('shows no failure where good data show and leaves them stale for the press', async () => {
    queryClient.setQueryData(queryKey, loaded)
    await expect(aheadOfPress(queryClient, path).query({ queryKey, queryFn: fails })).rejects.toThrow('no answer')
    expect(queryClient.getQueryState(queryKey)).toMatchObject({ status: 'success', data: loaded, error: null, isInvalidated: true })
  })

  it('keeps good data when their record is gone', async () => {
    queryClient.setQueryData(queryKey, loaded)
    await aheadOfPress(queryClient, path).query({ queryKey, queryFn: async () => ({ status: 404 }) })
    expect(queryClient.getQueryData(queryKey)).toBe(loaded)
  })

  it('keeps a value that was saved while it ran', async () => {
    const saved = { status: 200, data: 'saved' }
    queryClient.setQueryData(queryKey, loaded)
    const savesThenFails = () => {
      queryClient.setQueryData(queryKey, saved)
      return fails()
    }
    await aheadOfPress(queryClient, path).prefetchQuery({ queryKey, queryFn: savesThenFails })
    expect(queryClient.getQueryState(queryKey)).toMatchObject({ status: 'success', fetchStatus: 'idle', data: saved, error: null })
  })

  it('leaves the failure of a reload by the open page that replaced it', async () => {
    queryClient.setQueryData(queryKey, loaded)
    const ahead = aheadOfPress(queryClient, path).prefetchQuery({ queryKey, queryFn: () => new Promise(() => undefined) })
    await queryClient.getQueryCache().find({ queryKey })!.fetch({ queryKey, queryFn: fails }, { cancelRefetch: true }).catch(() => undefined)
    await ahead
    expect(queryClient.getQueryState(queryKey)?.status).toBe('error')
  })

  it('leaves a failure that stood before', async () => {
    queryClient.setQueryData(queryKey, loaded)
    await queryClient.prefetchQuery({ queryKey, queryFn: fails })
    await aheadOfPress(queryClient, path).prefetchQuery({ queryKey, queryFn: fails })
    expect(queryClient.getQueryState(queryKey)?.status).toBe('error')
  })

  it('shows its failure once the press uses it', async () => {
    queryClient.setQueryData(queryKey, loaded)
    await aheadOfPress(queryClient, path).prefetchQuery({ queryKey, queryFn: failsAfterPress })
    expect(queryClient.getQueryState(queryKey)?.status).toBe('error')
  })

  it.each([
    ['keeps good data when a press opens another page', () => countUse('/gatherings'), 'success'],
    ['keeps good data when a press asks for other data', () => void countingUses(queryClient).prefetchQuery({ queryKey: ['/api/gatherings'], queryFn: fails }), 'success'],
    ['shows its failure when a press on another page asks for its data', () => void countingUses(queryClient).prefetchQuery({ queryKey, queryFn: fails }), 'error'],
    ['shows its failure when a page that opens shows its data', () => void new QueryObserver(queryClient, { queryKey, queryFn: fails, staleTime: Infinity }).subscribe(() => undefined), 'error'],
  ])('%s', async (_, press, status) => {
    queryClient.setQueryData(queryKey, loaded)
    const failsAfter = () => {
      press()
      return fails()
    }
    await aheadOfPress(queryClient, path).prefetchQuery({ queryKey, queryFn: failsAfter })
    expect(queryClient.getQueryState(queryKey)?.status).toBe(status)
  })

  it('hands an ended session on when its loader asks only after the press took the loader over', async () => {
    const ahead = aheadOfPress(queryClient, path)
    countUse(path)
    await ahead.prefetchQuery({ queryKey, queryFn: async () => ({ status: 401 }) })
    expect(queryClient.getQueryData(queryKey)).toEqual({ status: 401 })
  })

  it('takes no ended session over before the press', async () => {
    queryClient.setQueryData(queryKey, loaded)
    await aheadOfPress(queryClient, path).prefetchQuery({ queryKey, queryFn: async () => ({ status: 401 }) })
    expect(queryClient.getQueryState(queryKey)).toMatchObject({ status: 'success', data: loaded, isInvalidated: true })
  })

  it('hands an ended session on once the press uses it', async () => {
    queryClient.setQueryData(queryKey, loaded)
    await aheadOfPress(queryClient, path).prefetchQuery({ queryKey, queryFn: endsAfterPress })
    expect(queryClient.getQueryData(queryKey)).toEqual({ status: 401 })
  })

  it.each([
    ['fresh data', { stands: true, outdated: false, pressed: false }],
    ['data that were out of date before', { stands: true, outdated: true, pressed: false }],
    ['no data', { stands: false, outdated: false, pressed: false }],
    ['fresh data after a press', { stands: true, outdated: false, pressed: true }],
    ['data that were out of date before a press', { stands: true, outdated: true, pressed: true }],
  ])('leaves %s out of date when a save outdates them while it runs', async (_, { stands, outdated, pressed }) => {
    if (stands) queryClient.setQueryData(queryKey, loaded)
    if (outdated) await queryClient.invalidateQueries({ queryKey })
    const savesThenAnswers = async () => {
      if (pressed) countUse(path)
      await queryClient.invalidateQueries({ queryKey })
      return { status: 200, data: 'read before the save' }
    }
    await aheadOfPress(queryClient, path).prefetchQuery({ queryKey, queryFn: savesThenAnswers })
    expect(queryClient.getQueryState(queryKey)).toMatchObject({ fetchStatus: 'idle', isInvalidated: true })
  })

  it('lets a press join its request for data that were out of date', async () => {
    const reloaded = { status: 200, data: 'reloaded' }
    queryClient.setQueryData(queryKey, loaded)
    await queryClient.invalidateQueries({ queryKey })
    let answer!: (value: typeof reloaded) => void
    const ahead = aheadOfPress(queryClient, path).prefetchQuery({ queryKey, queryFn: () => new Promise<typeof reloaded>((resolve) => (answer = resolve)) })
    const pressed = queryClient.query({ queryKey, queryFn: fails, staleTime: 10_000 })
    answer(reloaded)
    await ahead
    expect(await pressed).toEqual(reloaded)
  })
})
