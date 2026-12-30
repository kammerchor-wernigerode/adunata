import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { reloadAfterSave } from './reloadAfterSave'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const key = ['response']

function shownResponse(reload: () => Promise<string>) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  queryClient.setQueryData(key, 'before')
  onTestFinished(new QueryObserver(queryClient, { queryKey: key, queryFn: reload }).subscribe(() => {}))
  vi.advanceTimersByTime(1)
  return queryClient
}

const failAfter = (milliseconds: number) => () => new Promise<string>((_, reject) => setTimeout(() => reject(new Error('no answer')), milliseconds))

describe('reload after a save', () => {
  it('ends with the later of two saves when no reload succeeds', async () => {
    const queryClient = shownResponse(failAfter(100))
    const first = reloadAfterSave<string>(queryClient, key, () => 'first')
    await vi.advanceTimersByTimeAsync(50)
    const second = reloadAfterSave<string>(queryClient, key, () => 'second')
    await vi.advanceTimersByTimeAsync(200)
    await Promise.all([first, second])
    expect(queryClient.getQueryData(key)).toBe('second')
  })

  it('leaves the answer of a reload that succeeds', async () => {
    const queryClient = shownResponse(() => Promise.resolve('from the server'))
    await reloadAfterSave<string>(queryClient, key, () => 'saved')
    expect(queryClient.getQueryData(key)).toBe('from the server')
  })

  it('keeps the error of the reload, so that the page can tell that the rest is old', async () => {
    const queryClient = shownResponse(() => Promise.reject(new Error('no answer')))
    await reloadAfterSave<string>(queryClient, key, () => 'saved')
    expect(queryClient.getQueryState(key)).toMatchObject({ data: 'saved', status: 'error', isInvalidated: true })
  })
})
