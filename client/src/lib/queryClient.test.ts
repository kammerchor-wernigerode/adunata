import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startAction, useActions } from '@/hooks/actionStore'
import { createQueryClient } from './queryClient'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  useActions.setState({}, true)
  vi.useRealTimers()
})

function loadFor(milliseconds: number) {
  const queryClient = createQueryClient()
  void queryClient.prefetchQuery({ queryKey: ['list'], queryFn: () => new Promise((resolve) => setTimeout(() => resolve('loaded'), milliseconds)) })
  return () => queryClient.getQueryData(['list'])
}

describe('answer of a query', () => {
  it('reaches the cache only once the sign of a running action has shown for 500 ms', async () => {
    startAction('retry')
    const cached = loadFor(1100)
    await vi.advanceTimersByTimeAsync(1499)
    expect(cached()).toBeUndefined()
    await vi.advanceTimersByTimeAsync(1)
    expect(cached()).toBe('loaded')
  })

  it('reaches the cache at once when no action runs', async () => {
    const cached = loadFor(1100)
    await vi.advanceTimersByTimeAsync(1100)
    expect(cached()).toBe('loaded')
  })
})
