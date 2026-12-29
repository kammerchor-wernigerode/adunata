import { QueryClient } from '@tanstack/react-query'
import { beforeEach, describe, expect, it } from 'vitest'
import { aheadOfPress } from './aheadOfPress'
import { startPageClock } from './pageClock'

const queryKey = ['/api/members']
const loaded = { status: 200, data: 'members' }
const fails = () => Promise.reject(new Error('no answer'))
const failsAfterPress = () => {
  startPageClock()
  return fails()
}

let queryClient: QueryClient

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

describe('request ahead of a press', () => {
  it('shows no failure where good data show and leaves them stale for the press', async () => {
    queryClient.setQueryData(queryKey, loaded)
    await expect(aheadOfPress(queryClient).query({ queryKey, queryFn: fails })).rejects.toThrow('no answer')
    expect(queryClient.getQueryState(queryKey)).toMatchObject({ status: 'success', data: loaded, error: null, isInvalidated: true })
  })

  it('keeps good data when their record is gone', async () => {
    queryClient.setQueryData(queryKey, loaded)
    await aheadOfPress(queryClient).query({ queryKey, queryFn: async () => ({ status: 404 }) })
    expect(queryClient.getQueryData(queryKey)).toBe(loaded)
  })

  it('keeps a value that was saved while it ran', async () => {
    const saved = { status: 200, data: 'saved' }
    queryClient.setQueryData(queryKey, loaded)
    const savesThenFails = () => {
      queryClient.setQueryData(queryKey, saved)
      return fails()
    }
    await aheadOfPress(queryClient).prefetchQuery({ queryKey, queryFn: savesThenFails })
    expect(queryClient.getQueryState(queryKey)).toMatchObject({ status: 'success', fetchStatus: 'idle', data: saved, error: null })
  })

  it('leaves the failure of a reload by the open page that replaced it', async () => {
    queryClient.setQueryData(queryKey, loaded)
    const ahead = aheadOfPress(queryClient).prefetchQuery({ queryKey, queryFn: () => new Promise(() => undefined) })
    await queryClient.getQueryCache().find({ queryKey })!.fetch({ queryKey, queryFn: fails }, { cancelRefetch: true }).catch(() => undefined)
    await ahead
    expect(queryClient.getQueryState(queryKey)?.status).toBe('error')
  })

  it('leaves a failure that stood before', async () => {
    queryClient.setQueryData(queryKey, loaded)
    await queryClient.prefetchQuery({ queryKey, queryFn: fails })
    await aheadOfPress(queryClient).prefetchQuery({ queryKey, queryFn: fails })
    expect(queryClient.getQueryState(queryKey)?.status).toBe('error')
  })

  it('shows its failure once the press uses it', async () => {
    queryClient.setQueryData(queryKey, loaded)
    await aheadOfPress(queryClient).prefetchQuery({ queryKey, queryFn: failsAfterPress })
    expect(queryClient.getQueryState(queryKey)?.status).toBe('error')
  })
})
